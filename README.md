# Promoções de Jogos

Extensão para Edge e Chrome (Manifest V3) que, na página de um jogo na
**Steam**, **Epic** ou **GOG**, mostra junto da caixa de compra o preço **em reais**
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
é montado no clique, e o bloco avisa que há links de afiliado (regra da Chrome
Web Store).

**Favoritos:** a estrela guarda o jogo. A cada 6 horas a extensão confere os
preços e mostra uma notificação quando o menor preço cai pelo menos 5%.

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
  lojas/                   busca e leitura de cada loja, comparação de títulos
  background/              service worker: busca com cache, clique, favoritos, alarmes, notificações
  content/                 detecta o jogo na página e coloca o bloco junto da caixa de compra
  ui/                      componentes e CSS usados no bloco e no popup
  App.tsx                  popup (Esta página, Buscar, Favoritos)
supabase/migrations/       tabela de favoritos por conta (etapa 2, ainda não ligada)
```

## Próximos passos

- Colocar os códigos de afiliado em `src/config/afiliados.ts`.
- Etapa 2: conta (Supabase Auth com código por e-mail) para os favoritos irem para
  `public.favoritos` e acompanharem a pessoa em qualquer navegador.
- Página de política de privacidade (exigida pela loja de extensões quando há login).
