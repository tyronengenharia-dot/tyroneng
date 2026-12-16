'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, Eye, Save, Trash2, Wand2 } from 'lucide-react'
import { toast } from 'sonner'
import { Campo, Secao, campo, estavel } from '@/components/obras-do-site/comum'
import { EditorFoto } from '@/components/obras-do-site/EditorFoto'
import { CapaObra, GrupoFotos } from '@/components/obras-do-site/Fotos'
import { Btn, LoadingSpinner, Modal } from '@/components/ui'
import { EMPRESA } from '@/content/empresa'
import {
  GRUPOS,
  LIMITES,
  MAX_FOTOS_GRUPO,
  TIPOS_OBRA_SITE,
  dadosDe,
  faltaParaPublicar,
  fotoPequena,
  normalizarAditivos,
  normalizarArea,
  normalizarPrazo,
  prepararParaSalvar,
  problemaDoSlug,
  problemasParaSalvar,
  slugDe,
  type DadosObraSite,
  type FotoSite,
  type Grupo,
  type ObraSite,
  type TipoObraSite,
} from '@/lib/siteObras'
import { cn } from '@/lib/utils'
import { apagarObraSite, enviarFotoSite, lerObraSite, salvarObraSite } from '@/services/siteObrasService'

// Editor de uma obra do site (6.01). Tudo fica num rascunho na tela até "Salvar".
// Salvar não muda o site no ar: a publicação é na lista de obras.
// As fotos sobem na hora (reduzidas e sem localização); a que for enviada e não
// salva vira "foto solta" e sai na limpeza do espaço.

/** Campo de texto de uma linha ou de várias, com rótulo, dica e contador. */
function Texto({
  rotulo,
  dica,
  obrigatorio,
  max,
  valor,
  onChange,
  onBlur,
  linhas,
  placeholder,
  sufixo,
  className,
}: {
  rotulo: string
  dica?: React.ReactNode
  obrigatorio?: boolean
  max: number
  valor: string
  onChange: (v: string) => void
  onBlur?: () => void
  linhas?: number
  placeholder?: string
  sufixo?: string
  className?: string
}) {
  return (
    <Campo
      rotulo={rotulo}
      dica={dica}
      obrigatorio={obrigatorio}
      contador={linhas ? { atual: valor.length, max } : undefined}
      className={className}
    >
      {linhas ? (
        <textarea
          className={cn(campo, 'resize-y leading-relaxed')}
          rows={linhas}
          value={valor}
          maxLength={max}
          placeholder={placeholder}
          onChange={e => onChange(e.target.value)}
          onBlur={onBlur}
        />
      ) : (
        <span className="relative block">
          <input
            className={cn(campo, sufixo && 'pr-12')}
            value={valor}
            maxLength={max}
            placeholder={placeholder}
            onChange={e => onChange(e.target.value)}
            onBlur={onBlur}
          />
          {sufixo && (
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-white/35">{sufixo}</span>
          )}
        </span>
      )}
    </Campo>
  )
}

type FotoAberta = { tipo: 'capa' } | { tipo: 'galeria'; grupo: Grupo; i: number }

export default function EditorObraDoSite() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [salvo, setSalvo] = useState<ObraSite | null>(null)
  const [obra, setObra] = useState<DadosObraSite | null>(null)
  const [estado, setEstado] = useState<'carregando' | 'ok' | 'nao-achou' | 'sem-migracao' | 'erro'>('carregando')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [tentou, setTentou] = useState(false)
  const [envio, setEnvio] = useState<{ feitos: number; total: number } | null>(null)
  const [aberta, setAberta] = useState<FotoAberta | null>(null)
  const [apagar, setApagar] = useState(false)
  const [apagando, setApagando] = useState(false)

  useEffect(() => {
    let ativo = true
    ;(async () => {
      const r = await lerObraSite(id)
      if (!ativo) return
      if (!r.ok) {
        setEstado(r.semMigracao ? 'sem-migracao' : 'erro')
        setErro(r.erro)
        return
      }
      if (!r.dados) {
        setEstado('nao-achou')
        return
      }
      setSalvo(r.dados)
      setObra(dadosDe(r.dados))
      setEstado('ok')
    })()
    return () => {
      ativo = false
    }
  }, [id])

  const sujo = !!salvo && !!obra && estavel(obra) !== estavel(dadosDe(salvo))
  const ocupado = sujo || envio !== null

  // Fechar a aba ou recarregar com alteração não salva pede confirmação
  useEffect(() => {
    if (!ocupado) return
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [ocupado])

  if (estado === 'carregando') return <LoadingSpinner />
  if (estado !== 'ok' || !salvo || !obra) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-6 py-10">
        <Link href="/admin/site/obras" className="inline-flex items-center gap-1 text-xs text-white/40 hover:text-white/70">
          <ArrowLeft size={13} /> Obras do site
        </Link>
        <p className="text-sm text-white/70">
          {estado === 'nao-achou' && 'Obra não encontrada. Pode ter sido apagada.'}
          {estado === 'sem-migracao' && 'Falta aplicar supabase/migrations/0069_site_obras.sql no SQL Editor do Supabase.'}
          {estado === 'erro' && `Não foi possível abrir a obra. ${erro}`}
        </p>
      </div>
    )
  }

  const o = obra
  const mudar = (p: Partial<DadosObraSite>) => setObra(atual => (atual ? { ...atual, ...p } : atual))
  const mudarGrupo = (g: Grupo, f: (fotos: FotoSite[]) => FotoSite[]) =>
    setObra(atual => (atual ? { ...atual, galeria: { ...atual.galeria, [g]: f(atual.galeria[g]) } } : atual))

  const preparada = prepararParaSalvar(o)
  const problemas = problemasParaSalvar(preparada)
  const falta = faltaParaPublicar(preparada)
  const problemaSlug = problemaDoSlug(preparada.slug)
  const slugMudouNoAr = salvo.publicada && preparada.slug !== salvo.slug

  async function salvar(): Promise<boolean> {
    setTentou(true)
    if (problemas.length) {
      toast.error(problemas[0])
      return false
    }
    setSalvando(true)
    const falha = await salvarObraSite(id, preparada)
    if (falha) {
      setSalvando(false)
      toast.error(falha)
      return false
    }
    const r = await lerObraSite(id)
    setSalvando(false)
    setTentou(false)
    if (r.ok && r.dados) {
      const novo = r.dados
      setSalvo(novo)
      // Volta ao que ficou no banco, a não ser que algo tenha sido digitado durante o salvamento
      setObra(atual => (atual === o ? dadosDe(novo) : atual))
    }
    return true
  }

  async function salvarComAviso() {
    const afetaOSite = salvo!.publicada || o.publicada
    if (!(await salvar())) return
    if (afetaOSite) {
      toast.success('Salvo. O site no ar muda quando você publicar.', {
        action: { label: 'Ir publicar', onClick: () => router.push('/admin/site/obras') },
      })
    } else {
      toast.success('Salvo como rascunho: fora do site.')
    }
  }

  // A prévia mostra o que está salvo: com alteração pendente, salva antes de abrir.
  // A aba é aberta já no clique (depois de salvar, o navegador bloquearia).
  async function verPrevia() {
    const url = `/obras/previa/${id}`
    const aba = window.open(sujo ? 'about:blank' : url, '_blank')
    const bloqueada = () => toast.info('O navegador bloqueou a aba nova. Libere as janelas deste site ou clique em Prévia de novo.')
    if (!sujo) {
      if (!aba) bloqueada()
      return
    }
    if (await salvar()) {
      if (aba) aba.location.href = url
      else bloqueada()
    } else {
      aba?.close()
    }
  }

  function descartar() {
    if (!window.confirm('Descartar as alterações desde o último salvamento?')) return
    setObra(dadosDe(salvo!))
    setTentou(false)
  }

  function mudarPublicacao(publicar: boolean) {
    if (publicar && falta.length) {
      toast.error(`Para publicar falta: ${falta.join(', ')}.`)
      return
    }
    mudar({ publicada: publicar })
  }

  async function enviar(destino: 'capa' | Grupo, arquivos: File[]) {
    if (envio) return
    const grupo = destino === 'capa' ? null : GRUPOS.find(g => g.id === destino)!
    const vagas = grupo ? MAX_FOTOS_GRUPO - o.galeria[grupo.id].length : 1
    const lista = arquivos.slice(0, Math.max(0, vagas))
    if (arquivos.length > lista.length) {
      toast.warning(
        grupo
          ? `${grupo.rotulo}: cabem só mais ${Math.max(0, vagas)} fotos (máximo de ${MAX_FOTOS_GRUPO}).`
          : 'A capa é uma foto só: foi usada a primeira.',
      )
    }
    if (!lista.length) return
    let pequenas = 0
    setEnvio({ feitos: 0, total: lista.length })
    for (const [n, arquivo] of lista.entries()) {
      try {
        // Descrição inicial; dá para melhorar clicando na foto
        const alt = grupo ? `${grupo.rotulo}: ${o.nome}` : o.capa?.alt || o.nome
        const foto = await enviarFotoSite(id, arquivo, alt)
        if (fotoPequena(foto)) pequenas++
        if (grupo) mudarGrupo(grupo.id, fotos => [...fotos, foto])
        else mudar({ capa: foto })
      } catch (e) {
        toast.error(e instanceof Error ? e.message : `${arquivo.name}: falha no envio`)
      }
      setEnvio({ feitos: n + 1, total: lista.length })
    }
    setEnvio(null)
    if (pequenas) {
      toast.warning(
        pequenas === 1
          ? '1 foto tem menos de 2000 px no lado maior e pode ficar sem nitidez no site.'
          : `${pequenas} fotos têm menos de 2000 px no lado maior e podem ficar sem nitidez no site.`,
      )
    }
  }

  function moverFoto(g: Grupo, i: number, delta: -1 | 1) {
    mudarGrupo(g, fotos => {
      const j = i + delta
      if (j < 0 || j >= fotos.length) return fotos
      const nova = [...fotos]
      ;[nova[i], nova[j]] = [nova[j], nova[i]]
      return nova
    })
  }

  function moverParaGrupo(de: Grupo, i: number, para: Grupo) {
    if (o.galeria[para].length >= MAX_FOTOS_GRUPO) {
      toast.error(`O grupo de destino já tem ${MAX_FOTOS_GRUPO} fotos.`)
      return
    }
    const foto = o.galeria[de][i]
    if (!foto) return
    setObra(atual =>
      atual
        ? {
            ...atual,
            galeria: {
              ...atual.galeria,
              [de]: atual.galeria[de].filter((_, j) => j !== i),
              [para]: [...atual.galeria[para], foto],
            },
          }
        : atual,
    )
    setAberta(null)
    toast.success(`Foto movida para ${GRUPOS.find(g => g.id === para)!.rotulo}`)
  }

  async function confirmarApagar() {
    setApagando(true)
    const falha = await apagarObraSite(id)
    setApagando(false)
    if (falha) {
      toast.error(falha)
      return
    }
    toast.success('Obra apagada')
    router.push('/admin/site/obras')
  }

  function sairSeSalvo(e: React.MouseEvent) {
    if (ocupado && !window.confirm('Sair sem salvar? As alterações desta obra se perdem.')) e.preventDefault()
  }

  // Foto aberta no ajuste (enquadramento e descrição)
  let editor: React.ReactNode = null
  if (aberta?.tipo === 'capa' && o.capa) {
    editor = (
      <EditorFoto
        foto={o.capa}
        tipo="capa"
        onChange={f => mudar({ capa: f })}
        onClose={() => setAberta(null)}
        onRemover={() => {
          mudar({ capa: null })
          setAberta(null)
        }}
      />
    )
  } else if (aberta?.tipo === 'galeria' && o.galeria[aberta.grupo][aberta.i]) {
    const { grupo, i } = aberta
    const foto = o.galeria[grupo][i]
    editor = (
      <EditorFoto
        foto={foto}
        tipo="galeria"
        grupo={grupo}
        onChange={f => mudarGrupo(grupo, fotos => fotos.map((x, j) => (j === i ? f : x)))}
        onClose={() => setAberta(null)}
        onRemover={() => {
          mudarGrupo(grupo, fotos => fotos.filter((_, j) => j !== i))
          setAberta(null)
        }}
        onUsarComoCapa={
          o.capa?.src === foto.src
            ? undefined
            : () => {
                mudar({ capa: { ...foto } })
                toast.success('Capa trocada. Confira o enquadramento da capa.')
              }
        }
        onMover={para => moverParaGrupo(grupo, i, para)}
      />
    )
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-6 py-6">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Link
            href="/admin/site/obras"
            onClick={sairSeSalvo}
            className="mb-2 inline-flex items-center gap-1 text-xs text-white/40 hover:text-white/70"
          >
            <ArrowLeft size={13} /> Obras do site
          </Link>
          <h1 className="truncate text-2xl font-bold text-white">{o.nome.trim() || 'Obra sem nome'}</h1>
          <p className="text-sm text-gray-400">
            <span className={salvo.publicada ? 'text-green-300' : undefined}>{salvo.publicada ? 'Publicada' : 'Rascunho'}</span>
            {salvo.publicada && (
              <>
                {' · '}
                <a
                  href={`${EMPRESA.url}/obras/${salvo.slug}`}
                  target="_blank"
                  rel="noopener"
                  className="font-mono text-xs text-white/40 underline-offset-4 hover:underline"
                >
                  /obras/{salvo.slug}
                </a>
              </>
            )}
            {sujo && <span className="ml-2 text-amber-300/80">· alterações não salvas</span>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Btn variant="danger" onClick={() => setApagar(true)}>
            <Trash2 size={13} /> Apagar
          </Btn>
          <Btn onClick={verPrevia} disabled={salvando || envio !== null} title="Abre a página como vai ficar, numa aba nova">
            <Eye size={13} /> {sujo ? 'Salvar e ver prévia' : 'Prévia'}
          </Btn>
          <Btn variant="primary" size="md" onClick={salvarComAviso} disabled={salvando || envio !== null || !sujo}>
            <Save size={15} /> {salvando ? 'Salvando...' : 'Salvar'}
          </Btn>
        </div>
      </div>

      {/* Publicação */}
      <Secao
        titulo="Publicação"
        sub="Rascunho nunca aparece no site. Salvar não muda o site no ar: depois de salvar, publique na lista de obras."
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            <div role="radiogroup" aria-label="Situação da obra" className="inline-flex rounded-xl border border-white/10 p-1">
              {[false, true].map(v => (
                <button
                  key={String(v)}
                  type="button"
                  role="radio"
                  aria-checked={o.publicada === v}
                  onClick={() => mudarPublicacao(v)}
                  className={cn(
                    'rounded-lg px-4 py-1.5 text-sm font-medium transition-colors',
                    o.publicada === v
                      ? v
                        ? 'bg-green-500/20 text-green-200'
                        : 'bg-white/10 text-white'
                      : 'text-white/45 hover:text-white/80',
                  )}
                >
                  {v ? 'Publicada' : 'Rascunho'}
                </button>
              ))}
            </div>
            <p className={cn('text-xs', falta.length ? 'text-amber-200/75' : 'text-green-300/80')}>
              {falta.length ? `Para publicar falta: ${falta.join(', ')}.` : 'Tudo preenchido: pode publicar.'}
            </p>
          </div>
          <Texto
            rotulo="Autorização do cliente"
            obrigatorio
            linhas={2}
            max={LIMITES.autorizacao}
            valor={o.autorizacao}
            onChange={v => mudar({ autorizacao: v })}
            placeholder="Ex.: Leonardo (sócio), por WhatsApp em 12/12/2026: autorizou o nome e as fotos. Print guardado."
            dica="Interno, não aparece no site. Quem autorizou, como e quando. Sem isso a obra não vai ao ar."
          />
        </div>
      </Secao>

      {/* Identificação */}
      <Secao titulo="Identificação">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Texto
            className="sm:col-span-2 lg:col-span-3"
            rotulo="Nome no site"
            obrigatorio
            max={LIMITES.nome}
            valor={o.nome}
            onChange={v => mudar({ nome: v })}
            placeholder="Ex.: Magari Cucina"
          />
          <div className="sm:col-span-2 lg:col-span-3">
            <Campo
              rotulo="Endereço da página"
              obrigatorio
              dica={
                problemaSlug ? (
                  <span className="text-red-300">{problemaSlug}</span>
                ) : slugMudouNoAr ? (
                  <span className="text-amber-200/80">
                    Ao publicar, o endereço antigo (/obras/{salvo.slug}) deixa de funcionar. Links já enviados vão dar em
                    página não encontrada.
                  </span>
                ) : (
                  `${EMPRESA.url.replace('https://', '')}/obras/${preparada.slug}`
                )
              }
            >
              <span className="flex gap-2">
                <span className="flex min-w-0 flex-1 items-stretch overflow-hidden rounded-xl border border-white/10 bg-white/5 focus-within:border-white/30">
                  <span className="flex items-center border-r border-white/10 px-3 font-mono text-xs text-white/35">/obras/</span>
                  <input
                    className="min-w-0 flex-1 bg-transparent px-3 py-2 font-mono text-sm text-white focus:outline-none"
                    value={o.slug}
                    maxLength={80}
                    onChange={e => mudar({ slug: e.target.value.toLowerCase().replace(/\s+/g, '-') })}
                  />
                </span>
                <Btn
                  type="button"
                  onClick={() => mudar({ slug: slugDe(o.nome) })}
                  disabled={slugDe(o.nome) === preparada.slug}
                  title="Gerar o endereço a partir do nome"
                >
                  <Wand2 size={13} /> Do nome
                </Btn>
              </span>
            </Campo>
          </div>
          <Campo rotulo="Tipo" obrigatorio dica="Filtro da página de obras e as páginas de serviço onde a obra aparece.">
            <select
              className={cn(campo, 'cursor-pointer')}
              value={o.tipo}
              onChange={e => mudar({ tipo: e.target.value as TipoObraSite })}
            >
              {TIPOS_OBRA_SITE.map(t => (
                <option key={t} value={t} className="bg-[#111]">
                  {t}
                </option>
              ))}
            </select>
          </Campo>
          <Texto
            rotulo="Categoria"
            obrigatorio
            max={LIMITES.categoria}
            valor={o.categoria}
            onChange={v => mudar({ categoria: v })}
            placeholder="Ex.: Restaurante, Casa, Apartamento"
          />
          <Texto
            rotulo="Ano de entrega"
            obrigatorio
            max={LIMITES.ano + 8} // folga para colar "ano 2026": o corte para 4 dígitos é depois de tirar as letras
            valor={o.ano}
            onChange={v => mudar({ ano: v.replace(/\D/g, '').slice(0, LIMITES.ano) })}
            placeholder="Ex.: 2026"
          />
          <Texto
            rotulo="Cidade"
            obrigatorio
            max={LIMITES.cidade}
            valor={o.cidade}
            onChange={v => mudar({ cidade: v })}
            placeholder="Ex.: Niterói"
          />
          <Texto
            rotulo="Bairro"
            obrigatorio
            max={LIMITES.bairro}
            valor={o.bairro}
            onChange={v => mudar({ bairro: v })}
            placeholder="Ex.: Icaraí"
            dica="Só o bairro: nunca a rua ou o número de uma casa."
          />
        </div>
      </Secao>

      {/* Texto */}
      <Secao titulo="Texto da página">
        <div className="space-y-4">
          <Texto
            rotulo="Resumo"
            obrigatorio
            linhas={2}
            max={LIMITES.resumo}
            valor={o.resumo}
            onChange={v => mudar({ resumo: v })}
            dica="Uma ou duas frases. Aparece no cartão da obra, no topo da página e no Google."
          />
          <Texto
            rotulo="O que a Tyron fez"
            obrigatorio
            linhas={3}
            max={LIMITES.escopo}
            valor={o.escopo}
            onChange={v => mudar({ escopo: v })}
            dica="O escopo da obra: o que foi construído, refeito ou instalado."
          />
          <Texto
            rotulo="Desafio"
            obrigatorio
            linhas={5}
            max={LIMITES.desafio}
            valor={o.desafio}
            onChange={v => mudar({ desafio: v })}
            dica="O problema que a obra precisava resolver."
          />
          <Texto
            rotulo="Solução"
            obrigatorio
            linhas={5}
            max={LIMITES.solucao}
            valor={o.solucao}
            onChange={v => mudar({ solucao: v })}
            dica="Como a Tyron resolveu, com os resultados (prazo, aditivos)."
          />
        </div>
      </Secao>

      {/* Números */}
      <Secao titulo="Números" sub="Nada em R$: o site nunca mostra valores de obra.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Texto
            rotulo="Prazo previsto"
            obrigatorio
            max={LIMITES.prazo_previsto}
            valor={o.prazo_previsto}
            onChange={v => mudar({ prazo_previsto: v })}
            onBlur={() => mudar({ prazo_previsto: normalizarPrazo(o.prazo_previsto) })}
            placeholder="Ex.: 214 dias"
          />
          <Texto
            rotulo="Prazo realizado"
            obrigatorio
            max={LIMITES.prazo_realizado}
            valor={o.prazo_realizado}
            onChange={v => mudar({ prazo_realizado: v })}
            onBlur={() => mudar({ prazo_realizado: normalizarPrazo(o.prazo_realizado) })}
            placeholder="Ex.: 220 dias"
          />
          <Texto
            rotulo="Aditivos"
            obrigatorio
            max={LIMITES.aditivos_pct}
            valor={o.aditivos_pct}
            onChange={v => mudar({ aditivos_pct: v })}
            onBlur={() => mudar({ aditivos_pct: normalizarAditivos(o.aditivos_pct) })}
            placeholder="Ex.: 0%"
            dica="Em % do valor contratado."
          />
          <Texto
            rotulo="Área"
            obrigatorio
            max={LIMITES.area_m2}
            valor={o.area_m2}
            onChange={v => mudar({ area_m2: v })}
            onBlur={() => mudar({ area_m2: normalizarArea(o.area_m2) })}
            placeholder="Ex.: 306,93"
            sufixo="m²"
          />
        </div>
      </Secao>

      {/* Fotos */}
      <Secao
        titulo="Fotos"
        sub="Cada foto é reduzida e perde a localização (GPS) antes de sair do seu computador. Clique numa foto para ajustar o enquadramento e a descrição."
        acoes={
          envio && (
            <span role="status" className="rounded-full bg-white/10 px-3 py-1 text-xs text-white/70">
              Enviando {Math.min(envio.feitos + 1, envio.total)} de {envio.total}...
            </span>
          )
        }
      >
        <div className="space-y-6">
          <div>
            <p className="mb-3 text-sm font-medium text-white/85">
              Capa <span className="text-amber-300/80">*</span>{' '}
              <span className="text-xs font-normal text-white/35">
                · abre a página da obra e o cartão; a primeira obra publicada a usa na home
              </span>
            </p>
            <CapaObra
              capa={o.capa}
              enviando={envio !== null}
              onEnviar={a => enviar('capa', a)}
              onAbrir={() => setAberta({ tipo: 'capa' })}
            />
          </div>
          {GRUPOS.map(g => (
            <div key={g.id} className="border-t border-white/[0.06] pt-5">
              <GrupoFotos
                grupo={g}
                fotos={o.galeria[g.id]}
                enviando={envio !== null}
                onEnviar={a => enviar(g.id, a)}
                onAbrir={i => setAberta({ tipo: 'galeria', grupo: g.id, i })}
                onMover={(i, d) => moverFoto(g.id, i, d)}
              />
            </div>
          ))}
        </div>
      </Secao>

      {/* Créditos e depoimento */}
      <Secao
        titulo="Créditos e depoimento"
        sub="Opcionais. Os depoimentos das 2 primeiras obras publicadas da lista também aparecem na home."
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Texto
            rotulo="Projeto de arquitetura"
            max={LIMITES.projeto_arquitetura}
            valor={o.projeto_arquitetura}
            onChange={v => mudar({ projeto_arquitetura: v })}
            placeholder="Ex.: Balsa Arquitetura"
          />
          <Texto
            rotulo="Crédito das fotos"
            max={LIMITES.credito_fotos}
            valor={o.credito_fotos}
            onChange={v => mudar({ credito_fotos: v })}
            placeholder="Ex.: Ana Souza"
            dica='Aparece como "Fotos: ..." abaixo da galeria.'
          />
          <Texto
            className="sm:col-span-2"
            rotulo="Depoimento do cliente"
            linhas={4}
            max={LIMITES.depoimento_texto}
            valor={o.depoimento_texto}
            onChange={v => mudar({ depoimento_texto: v })}
            dica="Palavras do cliente, sem aspas. Só com autorização de quem fala."
          />
          <Texto
            rotulo="Quem falou"
            obrigatorio={!!o.depoimento_texto.trim()}
            max={LIMITES.depoimento_autor}
            valor={o.depoimento_autor}
            onChange={v => mudar({ depoimento_autor: v })}
            placeholder="Ex.: Leonardo"
          />
          <Texto
            rotulo="Quem é"
            obrigatorio={!!o.depoimento_texto.trim()}
            max={LIMITES.depoimento_local}
            valor={o.depoimento_local}
            onChange={v => mudar({ depoimento_local: v })}
            placeholder="Ex.: sócio do Magari Cucina, Icaraí"
          />
        </div>
      </Secao>

      {/* Barra de salvar, sempre à vista enquanto houver alteração */}
      {sujo && (
        <div className="sticky bottom-4 z-30 rounded-2xl border border-amber-400/20 bg-[#17140b]/95 px-5 py-3 shadow-2xl backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-amber-100/90">Alterações não salvas</p>
            <div className="flex gap-2">
              <Btn onClick={descartar} disabled={salvando}>
                Descartar
              </Btn>
              <Btn variant="primary" size="md" onClick={salvarComAviso} disabled={salvando || envio !== null}>
                <Save size={15} /> {salvando ? 'Salvando...' : 'Salvar'}
              </Btn>
            </div>
          </div>
          {tentou && problemas.length > 0 && (
            <div role="alert" className="mt-3 border-t border-white/10 pt-3 text-xs text-red-200">
              <p className="font-medium">Para salvar, corrija:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {problemas.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {editor}

      {apagar && (
        <Modal
          title={`Apagar "${salvo.nome}"?`}
          subtitle="Não dá para desfazer"
          onClose={() => !apagando && setApagar(false)}
          footer={
            <>
              <Btn onClick={() => setApagar(false)} disabled={apagando}>
                Cancelar
              </Btn>
              <Btn variant="danger" size="md" onClick={confirmarApagar} disabled={apagando}>
                {apagando ? 'Apagando...' : 'Apagar a obra'}
              </Btn>
            </>
          }
        >
          <p className="text-sm text-white/70">
            {salvo.publicada && 'A obra sai do site na próxima publicação. '}
            As fotos dela viram fotos soltas, que podem ser apagadas depois em &quot;Espaço das fotos&quot;, na lista de obras.
          </p>
        </Modal>
      )}
    </div>
  )
}
