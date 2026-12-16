// Endereços do site antigo (Wix) → páginas novas (brief 6.8 e 6.9: "salvar o
// sitemap.xml antigo e redirecionar qualquer URL indexada").
// Fonte: sitemap do Wix lido em 12/12/2026, cópia em docs/migracao-wix/.
// Todos permanentes (308): o Google transfere a relevância do endereço antigo.
// Só valem depois da troca de DNS (Fase 3); hoje o domínio ainda aponta para o Wix.
//
// Sem redirecionamento, de propósito (decisão do Rodrigo, 12/12/2026): dão 404
// e o Google os tira do índice.
//   Chácara Macacu (negócio encerrado): /chacaramacacu, /tyronbuffet e
//     /cópia-chácara-macacu, /cópia-politica-de-privacidade-macacu(-1, -2)
//   /investimento: endereço reservado para a futura página de investidores
//     (vai voltar repaginada); não redirecionar para não ocupar o caminho.
// Igual no site novo (sem redirecionar): /.
// Arquitetura: a Tyron deixou de vender projeto (12/12/2026); os endereços de
// arquitetura levam à seção "Arquitetura em parceria" da home ou ao portfólio.

export type Redirecionamento = { source: string; destination: string; permanent: true }

// O navegador manda acentos codificados (ó → %C3%B3); o Next compara o caminho
// nessa forma, então a origem é gravada já codificada.
const r = (source: string, destination: string): Redirecionamento => ({
  source: encodeURI(source),
  destination,
  permanent: true,
})

export const REDIRECIONAMENTOS_WIX: Redirecionamento[] = [
  // endereço antigo do Wix para a home
  r('/home', '/'),
  // página "Arquitetura" (existia no Wix e na prévia do site novo)
  r('/arquitetura', '/#arquitetura'),
  // "Arquitetura - Contato"
  r('/contact-5', '/contato'),
  // "Arquitetura - sobre" (página da arquiteta, hoje fora do site)
  r('/about-3', '/sobre'),
  // "Arquitetura - projetos" e "fotos projetos 1, 2 e 3"
  r('/s-projects-side-by-side', '/obras'),
  r('/single-project', '/obras'),
  r('/cópia-arquitetura-fotos-projetos', '/obras'),
  r('/cópia-arquitetura-fotos-projetos-2', '/obras'),
  // "Antes e depois"
  r('/services-1', '/obras'),
  // rascunho de um site novo no Wix
  r('/novo-site', '/'),
  // blog (2 posts de 2022): cada post para a página mais próxima do assunto
  r('/post/3-ferramentas-que-facilitam-a-obra-no-dia-a-dia', '/como-funciona'),
  r('/post/alvenaria-parede-de-tijolo-ou-drywall-gesso-acartonado-qual-escolher-na-sua-obra', '/reformas'),
  r('/post/:slug*', '/'),
  r('/blog/:caminho*', '/'),
  r('/blog', '/'),
]
