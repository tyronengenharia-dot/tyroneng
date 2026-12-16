import type { Pendente } from './pendente'

type Texto = string | Pendente

// Fonte única dos dados institucionais do site (nome, endereço e telefone
// precisam ser idênticos em site, JSON-LD, Google e Instagram — brief 6.8).
export const EMPRESA = {
  nome: 'Tyron Engenharia',
  nomeCurto: 'Tyron',
  url: 'https://tyronengenharia.com',
  cnpj: '40.738.112/0001-69' as Texto,

  telefone: '(21) 98174-2139',
  telefoneE164: '+5521981742139',
  whatsapp: 'https://wa.me/5521981742139',
  email: 'contato@tyronengenharia.com',
  instagram: { usuario: '@tyronengenharia', url: 'https://www.instagram.com/tyronengenharia/' },

  // Decisão de 11/12/2026
  endereco: {
    logradouro: 'Avenida Ator José Wilker',
    numero: '600',
    bairro: 'Barra Olímpica',
    cidade: 'Rio de Janeiro',
    uf: 'RJ',
    cep: '22775-024',
  },
  atendimento: 'Rio de Janeiro e Niterói',
  /** Horário de funcionamento, igual ao Perfil da Empresa no Google (Rodrigo, 15/12/2026) */
  horario: [
    { dias: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], abre: '09:00', fecha: '18:00' },
    { dias: ['Saturday'], abre: '10:00', fecha: '12:00' },
  ] as const,
  /** O mesmo horário em texto curto */
  horarioTexto: 'Seg a sex, 9h às 18h · sáb, 10h às 12h',
  cidadesAtendidas: ['Rio de Janeiro', 'Niterói'],

  /** Primeiro retorno ao lead (decisão de 11/12/2026: até 1 hora) */
  primeiroRetorno: '1 hora útil' as Texto,
  /** Painel disponível para obras contratadas a partir de… (decisão de 11/12/2026) */
  painelDisponivelDesde: 'dezembro de 2026' as Texto,
  obrasEntregues: '23' as Texto,
  desdeAno: '2021' as Texto,

  // Cadastrado em Configurações do sistema (empresa_config) e nas propostas.
  engenheiro: {
    nome: 'Rodrigo Antunes Ramos',
    nomeCurto: 'Eng. Rodrigo Ramos',
    registro: 'CREA-RJ 2019103029',
    formacao: 'Engenheiro civil pela Universidade Veiga de Almeida',
    // Retrato profissional enviado pelo Rodrigo em 11/12/2026
    foto: '/site/rodrigo-ramos-retrato.jpg',
  },
  // Arquiteta: fora do site por decisão de 11/12/2026 (dados guardados no PLANO.obra-aberta.md).
}

export function enderecoEmUmaLinha() {
  const e = EMPRESA.endereco
  return `${e.logradouro}, ${e.numero} · ${e.bairro} · ${e.cidade}/${e.uf} · CEP ${e.cep}`
}
