# Google: Search Console (3.04) e Perfil da Empresa (3.05)

Passo a passo para o Rodrigo. Preparado em 15/12/2026, com o site já no ar em `tyronengenharia.com`
(conferência `node scripts/conferir-producao.mjs`: 0 falhas, com www → raiz, http → https e HSTS ok).

Regra que vale para os dois: **nome, endereço e telefone idênticos** ao site (`src/content/empresa.ts`)
e ao Instagram. Qualquer diferença (abreviação, outro telefone) enfraquece o perfil no Google.

| Campo | Valor (copiar daqui) |
|---|---|
| Nome | Tyron Engenharia |
| Site | https://tyronengenharia.com |
| Telefone | (21) 98174-2139 |
| E-mail | contato@tyronengenharia.com |
| Endereço | Avenida Ator José Wilker, 600 · Barra Olímpica · Rio de Janeiro/RJ · CEP 22775-024 |
| Área atendida | Rio de Janeiro e Niterói |
| CNPJ | 40.738.112/0001-69 |
| Instagram | https://www.instagram.com/tyronengenharia/ |

---

## 3.04 Search Console

### 1. Propriedade do domínio (5 min)

1. Abrir **search.google.com/search-console** com a conta Google da Tyron.
2. **Adicionar propriedade → Domínio** → `tyronengenharia.com` (sem `https://`, sem `www`). Esse tipo cobre
   raiz, `www`, http e https de uma vez.
3. Verificação: o DNS da Cloudflare **já tem** um registro TXT `google-site-verification=2xIool…` (veio do Wix
   e continua respondendo, conferido em 15/12).
   - Se a conta for a mesma que fez a verificação na época do Wix, o Google confirma na hora.
   - Se pedir outro código: Cloudflare → `tyronengenharia.com` → **DNS → Records → Add record** → tipo `TXT`,
     nome `@`, conteúdo o código que o Google mostrar → Save → voltar e clicar em **Verificar**.
     **Não apague** o TXT antigo nem os da Zoho (`v=spf1…`, `zoho-verification…`, `zmail._domainkey`):
     o e-mail depende deles.
4. Se já existia uma propriedade antiga do Wix (tipo "Prefixo do URL", `https://www.tyronengenharia.com/`),
   pode deixar; a nova de Domínio passa a ser a principal.

### 2. Sitemap (2 min)

1. Menu **Sitemaps** → em "Adicionar um novo sitemap" digitar `sitemap.xml` → **Enviar**.
   Deve ficar "Sucesso" com **11 páginas** descobertas (home, como funciona, obras, MAGARI CUCINA, reformas,
   construção, comercial, construção para investidores, sobre, contato, privacidade).
2. Se aparecerem os sitemaps antigos do Wix (`pages-sitemap.xml`, `blog-posts-sitemap.xml`,
   `blog-categories-sitemap.xml`), abrir cada um → menu de três pontos → **Remover sitemap**.
   Eles dão 404 hoje, de propósito.

### 3. Pedir a indexação das páginas principais (5 min)

Na barra de cima (**Inspecionar URL**), colar uma por vez e clicar em **Solicitar indexação**:

- `https://tyronengenharia.com/`
- `https://tyronengenharia.com/como-funciona`
- `https://tyronengenharia.com/obras`
- `https://tyronengenharia.com/reformas`
- `https://tyronengenharia.com/construcao`
- `https://tyronengenharia.com/comercial`

(O Google limita a uns 10 pedidos por dia; as outras ele acha pelo sitemap.)

### 4. Acompanhar por 4 semanas (10 min por semana)

Datas sugeridas: **22/12**, **29/12**, **05/01** e **12/01**. Em cada uma, abrir
**Indexação → Páginas** e conferir:

| O que aparece | Normal? | O que fazer |
|---|---|---|
| "Página com redirecionamento" com endereços antigos do Wix (`/home`, `/contact-5`, `/about-3`, `/post/…`) | Sim | Nada: são os 308 para as páginas novas. |
| "Não encontrado (404)" com `/chacaramacacu…`, `/tyronbuffet`, `/investimento` | Sim | Nada: decisão de 12/12. Saem do Google sozinhas em algumas semanas. |
| "Não encontrado (404)" com **outro** endereço | Não | Mandar a lista: se o endereço tiver visitas ou links, entra um redirecionamento em `src/content/redirecionamentos-wix.ts`. |
| "Bloqueada pelo robots.txt" com `/admin`, `/painel`, `/login`, `/api` | Sim | Nada: é proposital. |
| Página do sitemap como "Rastreada, mas não indexada" | Na 1ª–2ª semana, sim | Se continuar na 4ª, pedir indexação de novo pelo item 3. |

Na última data, olhar **Desempenho**: buscas que trazem o site (ex.: "reforma barra da tijuca") orientam
os próximos textos e cases. Com isso o 3.04 fecha.

### 5. PageSpeed (pendente do 3.03)

Abrir **pagespeed.web.dev**, colar `https://tyronengenharia.com/` → Analisar. Anotar as quatro notas de
**Celular** e de **Computador** (Desempenho, Acessibilidade, Práticas recomendadas, SEO) e mandar: o que
ficar abaixo de 90 vira item de correção.

---

## 3.05 Perfil da Empresa no Google

### 1. Achar ou criar o perfil

1. Abrir **business.google.com** com a mesma conta Google.
2. Se o perfil "Tyron Engenharia" já existir (da época do Wix), **reivindicar/editar** esse; não criar um
   segundo, porque perfis duplicados se anulam.
3. Se não existir: **Adicionar empresa** → nome `Tyron Engenharia`.

### 2. Categoria

- **Principal:** a mais próxima de *Empreiteira geral* (em inglês, "General contractor"). É a mesma do site:
  o JSON-LD da home declara `GeneralContractor`.
- **Adicionais** (até 9; escolher as que existirem na lista ao digitar): *Construtora*, *Empresa de reformas*,
  *Empreiteira de reformas residenciais*, *Engenheiro civil*.

### 3. Endereço e área atendida

- **Endereço:** o da tabela acima, exatamente igual.
- **Atende clientes no endereço?** O Google só mostra o endereço no mapa se o cliente puder ir até lá.
  Se o escritório não recebe visitas, marcar que **não** atende no endereço e preencher só a área atendida.
  O endereço continua cadastrado (e igual ao do site), só fica oculto.
- **Área atendida:** `Rio de Janeiro` e `Niterói` (as mesmas do site).

### 4. Horário — decidir antes

O horário antigo "7h–22h" não entra. **Falta o Rodrigo decidir** o horário de atendimento real.
Sugestão: seg a sex 8h–18h, sáb 8h–12h, dom fechado. Ele precisa bater com o retorno prometido no site:
"primeiro retorno em até 1 hora útil".

### 5. Contato

- Telefone: `(21) 98174-2139`; marcar **WhatsApp/mensagens** se o perfil oferecer.
- Site: `https://tyronengenharia.com`.
- Botão de agendamento ou orçamento: `https://tyronengenharia.com/contato`.

### 6. Descrição (copiar; 565 caracteres, limite 750)

> A Tyron Engenharia executa reformas, construção de casas e obras comerciais de alto padrão no Rio de
> Janeiro e em Niterói, com engenheiro civil responsável do orçamento à entrega. Trabalhamos com projetos
> de escritórios de arquitetura parceiros e apresentamos custo e prazo por etapa antes de a obra começar.
> Cada cliente acompanha a própria obra pelo painel Obra Aberta: cronograma previsto e realizado, avanço,
> financeiro do contrato, diário com fotos e documentos. O pagamento acompanha a medição do que foi
> executado e a entrega é documentada. Obras desde 2021.

Sem preço, promoção, link ou telefone na descrição (o Google recusa). **Nada de "investimento",
"rentabilidade" ou "cotas"** (regra da CVM: ver `docs/investimento/caminho-captacao.md`).

### 7. Serviços

Cadastrar com o mesmo nome do site:

- **Reformas**: reformas completas de apartamentos e casas.
- **Construção**: casas de alto padrão, da fundação à entrega.
- **Obras comerciais**: lojas, restaurantes e escritórios.
- **Construção para investidores**: obra de imóvel para vender ou alugar. O imóvel e o investimento são do
  cliente; a Tyron presta o serviço de construção.

### 8. Fotos (as mesmas do site, reais)

Estão em `public/site/`:

- **Logo:** o quadrado do sistema (o mesmo do Instagram).
- **Capa:** `obras/magari/capa-fachada.jpg`.
- **Obra pronta:** `obras/magari/depois-salao.jpg`, `depois-bar.jpg`, `depois-mezanino.jpg`, `depois-pendentes.jpg`,
  `depois-parede-tijolos.jpg`; também `fotos/sala-estar-escritorio.jpg` e `fotos/detalhe-mesa-marmore.jpg`.
- **Durante a obra** (mostra método, o que pesa para quem contrata): `obras/magari/durante-cobertura.jpg`,
  `durante-forro.jpg`, `durante-piso.jpg`, `durante-cozinha.jpg`.
- **Equipe:** `rodrigo-ramos-retrato.jpg`.

Não usar imagem de banco nem render de outra empresa. Depois, uma ou duas fotos novas por mês de obra em
andamento ajudam o perfil a aparecer.

### 9. Verificação

O Google confirma o perfil por vídeo, ligação, SMS ou carta, conforme o caso. O vídeo costuma pedir:
fachada ou placa, ferramentas e documento da empresa. Seguir o que a tela mostrar. Depois de verificado,
leva alguns dias para aparecer no mapa.

### 10. Avaliações

Pedir avaliação aos clientes de obras entregues, com o link curto do perfil ("Pedir avaliações" no painel
do Google). Nunca oferecer desconto em troca e nunca escrever avaliação em nome de outro: o Google remove
e pode suspender o perfil.
