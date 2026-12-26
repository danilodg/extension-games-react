# Promoções de Jogos

Extensão para Edge e Chrome (Manifest V3) que, na página de um jogo na
**Steam**, **Epic**, **GOG**, **Nuuvem** ou **Instant Gaming**, mostra em cima da caixa de compra o preço **em reais**
nas lojas:

| Loja | De onde vem o preço |
|---|---|
| Steam | `store.steampowered.com/api/storesearch` (`cc=br`) |
| Epic Games | GraphQL da loja (`country=BR`) |
| GOG | `catalog.gog.com` (`currencyCode=BRL`) |
| Nuuvem | página de busca (dados do produto no HTML) |
| Instant Gaming | página de busca (`window.searchResults`, `price_converted` em BRL) |

Só entra a mesma obra (ou outra edição dela): DLC, versão de console e item sem
estoque ficam de fora.

O clique numa oferta abre a loja com o **código de afiliado**, configurado em
`src/config/afiliados.ts` (ex.: Instant Gaming `{url}?igr=SEU_CODIGO`). O link só
é montado no clique. Com algum código configurado, o bloco avisa que há links de afiliado (regra da Chrome
Web Store); sem nenhum, o aviso não aparece.

**Visual:** na página, uma faixa colada em cima da caixa de compra (`src/ui/PriceStrip.tsx`), com as cores da
extensão nas cinco lojas: o melhor preço em destaque, a loja, o menor preço visto e a lista das outras lojas. Na Steam há
uma faixa por edição à venda (até 4). No popup, o bloco completo mostra também o tipo de chave e quanto se economiza.
Os ícones (`public/lojas/*.png`, 128 px) usam o símbolo de cada loja sobre um fundo na cor dela.

**Preço da própria página:** é lido na tela (`src/content/ancoras.ts`) e entra na comparação quando a busca daquela loja
não responde ou não acha a edição.

**Menor visto:** a extensão guarda, por jogo, o menor preço que já viu neste navegador
(`src/background/lowest-seen.ts`). Não é o menor preço histórico do jogo: só conta desde a primeira visita.

**Loja que não responde:** as outras continuam, e o bloco diz qual ficou de fora, com **Tentar de novo**.

**Favoritos:** a estrela guarda o jogo. A cada 6 horas a extensão confere os
preços e mostra uma notificação (com o botão **Ver oferta**) quando o menor preço
cai pelo menos 5% em relação à última verificação (promoção que acaba e volta avisa de novo).
Se a loja do último preço não responder, o favorito fica como estava. No popup, o favorito cujo preço caiu na última verificação fica verde.

**Aba Buscar (antes de digitar):** mostra, de cima para baixo,

1. **Seus favoritos em promoção**: os favoritos com desconto ou que baixaram (some se não houver).
2. **Destaques**: jogos escolhidos à mão no Supabase (veja abaixo; sem Supabase configurado a seção não aparece).
3. **Promoções do momento**: vitrines das lojas em reais, sem chave, com cache de 3 h no service worker
   e filtro por loja (Todas / Steam / Epic grátis / GOG):

   | Loja | Fonte |
   |---|---|
   | Steam | `store.steampowered.com/api/featuredcategories?cc=br` (`specials`) |
   | Epic | `store-site-backend-static.ak.epicgames.com/freeGamesPromotions` (grátis da semana) |
   | GOG | `catalog.gog.com/v1/catalog` (em alta, com desconto, BRL) |

O clique num cartão abre a comparação do jogo em todas as lojas; o botão **Ir à loja** abre
a loja direto, pelo mesmo fluxo de afiliado (link montado só no clique). Se uma loja não
responder, as outras continuam e aparece um aviso.

## Destaques (Supabase)

A tabela `public.destaques` vem da migração `supabase/migrations/20261212120000_destaques.sql`.
A leitura pública (chave anon/publishable) só enxerga os destaques **ativos e dentro do período**;
não há permissão de escrita pela API, então só o painel grava.

Ligar na extensão:

1. Crie (ou escolha) o projeto no Supabase e rode a migração (SQL Editor ou `supabase db push`).
2. Copie `.env.example` para `.env.local` e preencha `VITE_SUPABASE_URL` e
   `VITE_SUPABASE_ANON_KEY` (Project Settings → API; use a chave **pública**, nunca a secret).
   O `.env.local` fica fora do git.
3. `npm run build` e recarregue a extensão.

Cadastrar um destaque: painel do Supabase → **Table Editor** → `destaques` → **Insert row**:

| Coluna | Para que serve |
|---|---|
| `titulo` | nome do jogo (obrigatório). O clique abre a comparação de preços por este nome |
| `loja` | opcional: `steam`, `epic`, `gog`, `nuuvem` ou `instantgaming` (ícone e loja do botão) |
| `url` | opcional: página do jogo na loja (https). Com ela aparece **Ir à loja**, com afiliado. Só vale link das cinco lojas; sem `loja`, ela é deduzida do endereço |
| `imagem` | opcional: capa em https (ex.: `header.jpg` da Steam, 460×215) |
| `rotulo` | opcional: selo no canto, ex. "Recomendado" |
| `ordem` | menor aparece primeiro |
| `ativo` | desmarque para esconder sem apagar |
| `inicio` / `fim` | opcional: período em que aparece (vazio = já / sem prazo) |

## Rodar

```powershell
npm install
npm run build      # gera dist/
npm test           # testes (leitores das lojas com respostas reais, afiliado, favoritos)
```

Instalar no Edge: `edge://extensions` → ligar **Modo de desenvolvedor** →
**Carregar sem compactação** → escolher a pasta `dist`. Depois de cada `npm run build`,
clique em **Recarregar** no cartão da extensão.

## Estrutura

```
src/
  tipos.ts                 tipos e mensagens entre as partes
  config/afiliados.ts      modelos de link de afiliado por loja
  lojas/                   busca e leitura de cada loja, comparação de títulos,
                           vitrines de promoção (promocoes.ts) e destaques (destaques.ts)
  background/              service worker: busca com cache, clique, favoritos, alarmes, notificações
  content/                 detecta o jogo na página e coloca a faixa em cima da caixa de compra
  config/supabase.ts       URL e chave pública do Supabase (do .env.local)
  ui/                      componentes, regras do visual (regras.ts) e CSS do bloco e do popup
  ui/InicioBusca.tsx       tela inicial da aba Buscar (favoritos em promoção, destaques, promoções)
  App.tsx                  popup (Esta página, Buscar, Favoritos)
supabase/migrations/       destaques da aba Buscar; favoritos por conta (etapa 2, ainda não ligada)
```

## Próximos passos

- Colocar os códigos de afiliado em `src/config/afiliados.ts`.
- Etapa 2: conta (Supabase Auth com código por e-mail) para os favoritos irem para
  `public.favoritos` e acompanharem a pessoa em qualquer navegador.
- Publicar: textos, justificativas e imagens em `store/`; política em `PRIVACY.md`.
