# Captar capital e incorporar com caixa próprio: caminho legal

Estudo de 15/12/2026 (item 7.x). Feito com pesquisa pública. **Não é parecer jurídico nem contábil:** cada passo marcado "confirmar" precisa de advogado ou de contador antes de ser executado.

## O que não fazer (nunca)

Não usar página no site, anúncio, Instagram, lista de WhatsApp ou material para o público oferecendo:
- "cotas", participação em SCP ou "invista na obra X";
- rentabilidade, percentual ou prazo de retorno.

**Por quê:**
- A Resolução CVM 160/2022 trata como oferta pública o material publicitário dirigido ao público investidor em geral, por qualquer meio.
- A CVM enquadra cotas ligadas a empreendimento imobiliário (inclusive de SCP) como **contrato de investimento coletivo**, que é valor mobiliário.
- Oferta pública sem registro é irregular. A CVM tem processos recentes contra captações desse tipo anunciadas em sites, e um artigo citado aponta risco de crime (Lei 7.492/1986).

## Os dois motores

### A. Construir com o caixa da Tyron (incorporação própria)

O dinheiro vem da margem das obras para clientes. Sem sócio, não há oferta de valor mobiliário. Os cuidados aqui são imobiliários e tributários:

- **Uma SPE por empreendimento** (sociedade com um objeto só). Isola o risco de cada empreendimento do restante da Tyron. *Confirmar com o contador.*
- **Patrimônio de afetação** (arts. 31-A a 31-F da Lei 4.591/1964). Separa terreno, obra e recebíveis do patrimônio do incorporador e se constitui por averbação na matrícula. É opcional, mas é **requisito do RET**. A SPE não substitui a afetação.
- **RET:** 4% sobre a receita recebida. Um artigo diz que cai para 1,92% em 2027 pela LC 214/2025. *Confirmar com o contador.* A opção é feita na Receita Federal, depois da averbação da afetação.
- **Registro da incorporação** no Registro de Imóveis (Lei 4.591/1964) antes de vender unidade na planta ou durante a obra. *Confirmar com o advogado e o cartório:* o caminho de vender só depois de pronto.
- **No sistema:** orçamento, cronograma, Custo Real, medições e o caixa unificado já existem. Falta:
  - o **estudo de viabilidade**: terreno, custo de obra, prazo, preço de venda (VGV), corretagem, impostos, margem e **exposição máxima de caixa**, ou seja, quanto do caixa fica preso e por quanto tempo;
  - **separar o caixa por empreendimento**.

### B. Capital de terceiros, em ordem de complexidade

1. **Sócios que a Tyron já conhece, sem oferta pública.** Contrato negociado um a um (sociedade na SPE ou SCP) com pessoas próximas, sem anúncio nem material para o público. O que caracteriza oferta pública é o esforço de venda ao público em geral. *Confirmar com o advogado:* forma, número de pessoas e o que pode ser dito.
2. **Crowdfunding por plataforma autorizada pela CVM** (Resolução CVM 88).
   - **Quem capta:** sociedade empresária de pequeno porte, com receita bruta anual de até R$ 40 milhões. No imobiliário, costuma ser a incorporadora ou a SPE do empreendimento.
   - **Teto por oferta:** a maioria das fontes diz R$ 15 milhões em 180 dias; uma reportagem fala em R$ 25 milhões. Há reforma em consulta pública (SDM 05/2025). *Confirmar no texto consolidado.*
   - **Limite do investidor comum:** R$ 20 mil por ano, somando todas as plataformas. Quem tem renda ou investimentos acima de R$ 200 mil pode chegar a 10% do maior dos dois. Investidor qualificado não tem limite.
   - **A oferta acontece na plataforma,** com os documentos e os avisos de risco dela. *Confirmar com a plataforma* o que a Tyron pode divulgar por conta própria, como no site e no Instagram.
3. **Mais adiante:** CRI ou securitização e fundo imobiliário, para empreendimentos maiores e com histórico.

## O que o site pode ter

- **Já no ar** (código pronto, entra com o próximo deploy): `/construcao-para-investidores`. Vende o **serviço** de construção a quem investe em imóvel, sem cota, rentabilidade nem captação, e diz isso na própria página.
- **`/investimento` (7.04, pronto e trancado):** responde 404 até existir uma oferta numa plataforma autorizada.
  - A página está pronta em `src/app/(site)/investimento/page.tsx` e abre sozinha quando `OFERTA`, em `src/content/oferta.ts`, for preenchida com todos os dados:
    - empreendimento, local, emissora com CNPJ;
    - plataforma, com o link da oferta e o link da autorização no gov.br/CVM;
    - resumo, avisos copiados da plataforma;
    - data de encerramento;
    - advogado com OAB e data de aprovação.
  - **Trava:**
    - faltando qualquer dado, continua 404;
    - no dia seguinte ao encerramento, volta a 404 sozinha;
    - se o nome ou o resumo tiverem "rentabilidade", "retorno", "rendimento", "lucro", "garantido", "sem risco", "invista", "% ao mês/ano" ou qualquer percentual, continua 404.
    - Testes: `scripts/testes-empreendimentos/teste-oferta.ts`.
  - **O que a página mostra:** só o nome e o local do empreendimento, o resumo neutro, o botão para a oferta na plataforma, o link da autorização na CVM, os avisos da plataforma, um alerta contra golpe ("a Tyron não recebe aporte por WhatsApp nem transferência") e quem constrói.
  - **O que fica de fora:** formulário, lista de interesse, números de retorno e menu. A página só aparece por link direto e no sitemap, se o advogado liberar a indexação (`indexar`).
  - **Para ligar:** advogado aprova o texto → oferta publicada na plataforma → preencher `OFERTA` → deploy. Nunca antes da oferta existir na plataforma.

## Próximos passos

**Rodrigo:**
1. **Advogado** de mercado de capitais e imobiliário: SPE, afetação, sócios sem oferta pública, crowdfunding.
2. **Contador:** RET, SPE e a mudança de 2027.
3. **Primeiro empreendimento próprio pequeno, só com caixa:** escolher o terreno e passar pelo estudo de viabilidade.
4. **Plataformas:** cotar duas ou três autorizadas pela CVM, comparando custo, prazo, exigências e histórico de ofertas imobiliárias.

**No sistema (proposta):** módulo **Empreendimentos próprios**, com:
- o estudo de viabilidade, usando o orçamento e o cronograma que já existem;
- a curva de caixa: quanto entra e sai por mês e o pico de exposição;
- o caixa separado por empreendimento.

## Fontes

- [Resolução CVM 160 (consolidada)](https://conteudo.cvm.gov.br/export/sites/cvm/legislacao/resolucoes/anexos/100/resol160consolid.pdf)
- [Resolução CVM 88 (consolidada)](https://conteudo.cvm.gov.br/export/sites/cvm/legislacao/resolucoes/anexos/001/resol088consolid.pdf)
- [CVM, PAS 19957.006440/2021-32: cotas de SCP vendidas por site (2024)](https://www.gov.br/cvm/pt-br/assuntos/noticias/anexos/2024/20240813-pas-cvm-19957-006440-2021-32-presidente-joao-pedro-nascimento-voto.pdf)
- [CVM, PAS 19957.004989/2021-92: SCP de empreendimento imobiliário (2024)](https://www.gov.br/cvm/pt-br/assuntos/noticias/anexos/2024/20240401_PAS_CVM_19957_004989_2021_92_relatorio_diretor_daniel_maeda.pdf) e [voto](https://www.gov.br/cvm/pt-br/assuntos/noticias/anexos/2024/20240402_pas_cvm_19957_004989_2021_92_diretor_daniel_maeda_voto.pdf)
- [Artigo: ofertas de cotas para empreendimentos imobiliários sem autorização da CVM](https://www.jusbrasil.com.br/artigos/sao-ilegais-as-ofertas-publicas-de-cotas-societarias-voltadas-a-captacao-de-recursos-para-empreendimentos-imobiliarios-sem-a-autorizacao-da-cvm/869070493)
- [Crowdfunding: limites da RCVM 88 (log.law, 2026)](https://log.law/2026/05/19/equity-crowdfunding-rcvm-88-startup-captacao-limites/) e [reforma em discussão (Space Money)](https://www.spacemoney.com.br/economia/legislacao/cvm-novo-marco-crowdfunding-tokenizados)
- [gov.br: optar pelo Regime Especial de Incorporações](https://www.gov.br/pt-br/servicos/optar-pelo-regime-especial-de-incorporacoes-imobiliarias)
- [Artigo: RET e a LC 214/2025](https://juridicocerto.com/p/thiago-reis2/artigos/como-optar-pelo-ret-na-incorporacao-imobiliaria-e-o-que-a-lc-214-2025-muda-8244)
- [AASP: regime de afetação nas incorporações](https://www.aasp.org.br/?p=64169)
