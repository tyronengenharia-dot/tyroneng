import type { PainelPreviewProps } from './PainelPreview'

// Dados FICTÍCIOS do brief (Apêndice B), sempre exibidos com o rótulo "EXEMPLO".
// Não são dados de nenhuma obra real.
export const PAINEL_EXEMPLO_ADMINISTRACAO: PainelPreviewProps = {
  exemplo: true,
  atualizadoEm: 'hoje 16:40',
  titulo: 'Reforma · Apto 3 quartos',
  subtitulo: 'Semana 7 de 12 · No prazo',
  avancoPct: 58,
  kpis: [
    { label: 'Orçado', valor: 'R$ 186.400' },
    { label: 'Realizado', valor: 'R$ 104.900' },
    { label: 'Projeção', valor: '+1,4%' },
  ],
  etapas: [
    { nome: 'Demolição', inicioPct: 0, duracaoPct: 16, status: 'concluida' },
    { nome: 'Elétrica', inicioPct: 12, duracaoPct: 22, status: 'concluida' },
    { nome: 'Hidráulica', inicioPct: 26, duracaoPct: 24, status: 'andamento' },
    { nome: 'Revestimentos', inicioPct: 46, duracaoPct: 28, status: 'futura' },
    { nome: 'Marcenaria e pintura', inicioPct: 70, duracaoPct: 30, status: 'futura' },
  ],
  diario: {
    titulo: 'Diário de obra · hoje',
    texto: 'Impermeabilização do box concluída. Teste de estanqueidade em 72 h. 6 fotos.',
  },
  documentos: ['ART registrada', 'Projeto executivo', 'Notas fiscais (23)'],
}
