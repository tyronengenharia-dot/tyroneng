import type { GarantiaItem, ManutencaoItem } from '@/lib/painel/entrega'

// Modelo Tyron para o manual de uso, manutenção e garantias (item 5.03).
//
// ATENÇÃO: os prazos de garantia abaixo são SUGESTÕES de partida, inspiradas nos
// prazos usuais de mercado (antigo Anexo D da NBR 15575, hoje ABNT NBR 17170:2022).
// Não foram conferidos item a item com a NBR 17170. A equipe revisa com o contrato
// de cada obra antes de publicar; o painel só mostra ao cliente depois disso.
// Solidez e segurança da construção: 5 anos pelo Código Civil (art. 618), sempre.

export type SistemaModelo = {
  nome: string
  cuidados: string
  garantias: GarantiaItem[]
  manutencoes: ManutencaoItem[]
}

export const MODELO_SISTEMAS: SistemaModelo[] = [
  {
    nome: 'Estrutura e fundações',
    cuidados:
      'Não retire nem abra pilares, vigas ou lajes, e não faça furos ou rasgos neles sem consultar a Tyron. Reformas que mudem cargas (caixa-d’água maior, piscina, novo pavimento) precisam de projeto e de um engenheiro.',
    garantias: [{ item: 'Solidez e segurança da estrutura', meses: 60 }],
    manutencoes: [{ atividade: 'Verificar trincas, fissuras e infiltrações aparentes em paredes e lajes', meses: 12, quem: 'proprietario' }],
  },
  {
    nome: 'Impermeabilização',
    cuidados:
      'Não perfure pisos de banheiros, varandas, lajes e jardineiras: o furo rompe a manta. Para instalar algo, fale antes com a Tyron. Mantenha ralos e saídas de água desobstruídos.',
    garantias: [{ item: 'Estanqueidade (não deixar passar água)', meses: 60 }],
    manutencoes: [
      { atividade: 'Limpar ralos, grelhas e saídas de água de varandas e lajes', meses: 3, quem: 'proprietario' },
      { atividade: 'Revisar rejuntes e selantes das áreas molhadas e refazer onde houver falhas', meses: 12, quem: 'proprietario' },
    ],
  },
  {
    nome: 'Instalações elétricas',
    cuidados:
      'Não ligue mais aparelhos do que o circuito suporta e não troque disjuntores por outros de maior capacidade. Use as tomadas de 20 A para equipamentos potentes. Antes de qualquer reparo, desligue o disjuntor do circuito.',
    garantias: [
      { item: 'Instalação (fios, cabos, eletrodutos, quadro)', meses: 36 },
      { item: 'Tomadas, interruptores e disjuntores', meses: 12 },
    ],
    manutencoes: [
      { atividade: 'Apertar o botão de teste do DR (dispositivo diferencial residual)', meses: 1, quem: 'proprietario' },
      { atividade: 'Revisar e reapertar as conexões do quadro de distribuição', meses: 24, quem: 'especializada' },
    ],
  },
  {
    nome: 'Instalações hidráulicas e sanitárias',
    cuidados:
      'Não jogue óleo, papel ou restos de comida nos ralos e no vaso. Não aperte demais os registros. Em viagens longas, feche o registro geral.',
    garantias: [
      { item: 'Tubulações embutidas (estanqueidade)', meses: 60 },
      { item: 'Louças, metais, registros e torneiras', meses: 12 },
    ],
    manutencoes: [
      { atividade: 'Limpar a caixa de gordura', meses: 3, quem: 'proprietario' },
      { atividade: 'Limpar arejadores das torneiras e sifões', meses: 6, quem: 'proprietario' },
      { atividade: 'Limpar e desinfetar a caixa-d’água', meses: 6, quem: 'especializada' },
    ],
  },
  {
    nome: 'Revestimentos de piso e parede',
    cuidados:
      'Limpe com pano úmido e detergente neutro. Evite ácidos, saponáceos e palha de aço. Use feltro nos pés dos móveis e não arraste peso sobre o piso.',
    garantias: [{ item: 'Peças soltas, trincadas ou com desgaste anormal', meses: 24 }],
    manutencoes: [{ atividade: 'Revisar rejuntes e refazer os que estiverem falhando', meses: 12, quem: 'proprietario' }],
  },
  {
    nome: 'Pintura',
    cuidados: 'Limpe as paredes só com pano macio e úmido. Furos e retoques: use a mesma tinta e cor (código no manual da obra).',
    garantias: [{ item: 'Descascamento, bolhas e perda de cor', meses: 24 }],
    manutencoes: [
      { atividade: 'Repintar áreas internas', meses: 36, quem: 'especializada' },
      { atividade: 'Repintar fachadas e áreas externas', meses: 60, quem: 'especializada' },
    ],
  },
  {
    nome: 'Esquadrias (portas e janelas)',
    cuidados:
      'Não force trincos e fechaduras. Mantenha os trilhos e drenos das janelas limpos para a água escoar. Não use produtos abrasivos nos perfis.',
    garantias: [
      { item: 'Fixação, vedação e funcionamento', meses: 12 },
      { item: 'Fechaduras e ferragens', meses: 12 },
    ],
    manutencoes: [
      { atividade: 'Limpar trilhos e drenos das janelas', meses: 3, quem: 'proprietario' },
      { atividade: 'Lubrificar dobradiças, roldanas e fechaduras', meses: 12, quem: 'proprietario' },
    ],
  },
  {
    nome: 'Cobertura e calhas',
    cuidados: 'Não caminhe sobre o telhado. Para qualquer serviço, chame uma empresa com equipamento de segurança.',
    garantias: [{ item: 'Estanqueidade do telhado e das calhas', meses: 60 }],
    manutencoes: [{ atividade: 'Limpar calhas, rufos e condutores', meses: 6, quem: 'especializada' }],
  },
]
