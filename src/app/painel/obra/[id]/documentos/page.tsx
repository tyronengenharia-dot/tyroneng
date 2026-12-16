import type { Metadata } from 'next'
import { ArrowUpRight, FileSignature, FileText, FolderOpen, ShieldCheck } from 'lucide-react'
import { lerObra, type DocumentoPainel } from '@/lib/painel/dados'
import { caminhoDoLink, extensao, tamanhoLegivel } from '@/lib/obraDocumentos'
import { dataCurta, TIPO_DOCUMENTO } from '@/lib/painel/formato'
import { Cabecalho, Pagina, Vazio } from '@/components/painel/ui'

export const metadata: Metadata = { title: 'Documentos' }

type Props = { params: Promise<{ id: string }> }

/** "PDF · 812 KB" para arquivo enviado pelo sistema; nada para link de fora. */
function detalheArquivo(doc: DocumentoPainel) {
  if (!caminhoDoLink(doc.url)) return ''
  const ext = extensao(doc.url).toUpperCase()
  return [ext, doc.tamanho_kb ? tamanhoLegivel(doc.tamanho_kb * 1024) : ''].filter(Boolean).join(' · ')
}

const ORDEM = ['contrato', 'art', 'projeto', 'planilha', 'foto', 'outro']
const ICONE: Record<string, typeof FileText> = { contrato: FileSignature, art: ShieldCheck, projeto: FolderOpen }

export default async function Documentos({ params }: Props) {
  const { id } = await params
  const r = await lerObra(id)
  if (!r.ok) return null
  const docs = r.dados.documentos

  const grupos = ORDEM.map(t => ({ tipo: t, itens: docs.filter(d => (d.tipo ?? 'outro') === t) }))
    .concat([{ tipo: '?', itens: docs.filter(d => !ORDEM.includes(d.tipo ?? 'outro')) }])
    .filter(g => g.itens.length)

  return (
    <Pagina>
      <Cabecalho rotulo="Documentos" titulo={<>Tudo assinado, <span className="italic">num lugar só.</span></>}>
        Contrato, ART, projetos e demais documentos da obra, liberados pela equipe. Abrem numa nova aba.
      </Cabecalho>

      {!docs.length && <Vazio titulo="Nenhum documento liberado ainda." texto="Os documentos aparecem aqui conforme a equipe os publica: contrato, ART, projetos, boletins e, na entrega, garantias e manual." />}

      <div className="space-y-12">
        {grupos.map(g => (
          <section key={g.tipo} aria-label={TIPO_DOCUMENTO[g.tipo] ?? 'Outros'}>
            <h2 className="sobrelinha mb-4 text-aco">{TIPO_DOCUMENTO[g.tipo] ?? 'Outros'}</h2>
            <ul className="grid gap-3 md:grid-cols-2">
              {g.itens.map(doc => {
                const Icone = ICONE[doc.tipo ?? ''] ?? FileText
                return (
                  <li key={doc.id}>
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex h-full items-start gap-4 bg-branco p-5 ring-1 ring-concreto/70 transition-shadow hover:ring-grafite/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grafite"
                    >
                      <span aria-hidden="true" className="flex size-11 flex-none items-center justify-center bg-papel">
                        <Icone className="size-5" strokeWidth={1.4} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[16px] leading-snug">{doc.nome}</span>
                        {doc.descricao && <span className="mt-1 block text-sm leading-snug text-cinza">{doc.descricao}</span>}
                        <span className="mt-2 block font-mono text-[11px] uppercase tracking-[0.08em] text-cinza">
                          {[dataCurta(doc.data?.slice(0, 10)), detalheArquivo(doc)].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                      <ArrowUpRight aria-hidden="true" className="size-5 flex-none text-cinza transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-grafite" strokeWidth={1.4} />
                      <span className="sr-only">(abre em nova aba)</span>
                    </a>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
      <div className="h-8" />
    </Pagina>
  )
}
