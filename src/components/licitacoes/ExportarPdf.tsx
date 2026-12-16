'use client'
// 2.100 · Botão "PDF" de Oportunidades: pede os dados à rota de exportação (mesmo filtro e ordem da tela)
// e desenha o relatório no navegador, com a marca da empresa no cabeçalho.
// 2.101 · O mesmo botão desenha o relatório agrupado (rota /api/licitacoes/relatorio).
// 2.102 · E o de participação e resultados (rota /api/licitacoes/desempenho).
import { useState } from 'react'
import { FileText, Loader2 } from 'lucide-react'
import { gerarPdfDesempenho, gerarPdfOportunidades, gerarPdfRelatorio, nomeArquivoPdf, type DadosPdfDesempenho, type DadosPdfRelatorio, type DadosRelatorio } from '@/lib/licitacaoPdf'

async function carregarLogo(src: string): Promise<{ dataUrl: string; ratio: number } | null> {
  try {
    const res = await fetch(src)
    if (!res.ok) return null
    const blob = await res.blob()
    const dataUrl = await new Promise<string>((ok, falha) => {
      const fr = new FileReader()
      fr.onload = () => ok(fr.result as string)
      fr.onerror = falha
      fr.readAsDataURL(blob)
    })
    const ratio = await new Promise<number>(ok => {
      const img = new window.Image()
      img.onload = () => ok(img.width && img.height ? img.width / img.height : 1)
      img.onerror = () => ok(1)
      img.src = dataUrl
    })
    return { dataUrl, ratio }
  } catch {
    return null
  }
}

/** `tipo` "oportunidades" (lista, 2.100), "relatorio" (agrupado, 2.101) ou "desempenho" (2.102); `consulta` é a pesquisa da tela. */
export function ExportarPdf({ consulta, titulo, className, tipo = 'oportunidades' }: { consulta: string; titulo: string; className: string; tipo?: 'oportunidades' | 'relatorio' | 'desempenho' }) {
  const [gerando, setGerando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function gerar() {
    setGerando(true)
    setErro(null)
    try {
      const rota = tipo === 'relatorio' ? '/api/licitacoes/relatorio' : tipo === 'desempenho' ? '/api/licitacoes/desempenho' : '/api/licitacoes/exportar'
      const res = await fetch(`${rota}?formato=pdf&${consulta}`, { cache: 'no-store' })
      const corpo = await res.json().catch(() => null)
      if (!res.ok || !corpo) throw new Error(corpo?.erro ?? 'Não foi possível consultar as oportunidades.')
      const logo = await carregarLogo('/logo-pdf.png')
      if (tipo === 'desempenho') {
        const dados = corpo as DadosPdfDesempenho
        ;(await gerarPdfDesempenho(dados, logo)).save(dados.nomeArquivo)
      } else if (tipo === 'relatorio') {
        const dados = corpo as DadosPdfRelatorio & { nomeArquivo: string }
        ;(await gerarPdfRelatorio(dados, logo)).save(dados.nomeArquivo)
      } else {
        const dados = corpo as DadosRelatorio
        ;(await gerarPdfOportunidades(dados, logo)).save(nomeArquivoPdf(dados.geradoEm))
      }
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível gerar o PDF.')
    } finally {
      setGerando(false)
    }
  }

  return (
    <>
      <button type="button" className={className} onClick={gerar} disabled={gerando} title={titulo} aria-busy={gerando}>
        {gerando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />} {gerando ? 'Gerando PDF…' : 'PDF'}
      </button>
      {erro && <span role="alert" className="text-xs text-red-300">{erro}</span>}
    </>
  )
}
