# Ficha da loja (Chrome Web Store e Edge Add-ons)

Textos prontos para colar. O resumo vem do `public/manifest.json`.

## Ficha

- **Nome:** Promoções de Jogos
- **Idioma:** Português (Brasil)
- **Categoria:** Compras
- **Política de privacidade:** https://github.com/danilodg/extension-games-react/blob/main/PRIVACY.md
- **Suporte:** https://github.com/danilodg/extension-games-react/issues

### Descrição

Compare o preço de um jogo de PC em cinco lojas, em reais, sem sair da página.

Abra um jogo na Steam, Epic Games, GOG, Nuuvem ou Instant Gaming. A extensão mostra, em cima da caixa de compra, o melhor preço, em qual loja ele está e quanto o jogo custa nas outras.

O que dá para fazer:
• Ver o menor preço na própria página do jogo.
• Ver o menor preço que a extensão já encontrou para aquele jogo desde a sua primeira visita.
• Buscar qualquer jogo pelo ícone da extensão.
• Ver as promoções do momento na Steam e na GOG e os jogos grátis da Epic.
• Favoritar um jogo e receber um aviso quando o preço cair 5% ou mais. A conferência é feita a cada 6 horas, com o navegador aberto.
• Saber quando a loja vende uma chave para ativar em outra plataforma, como a Steam.

Se uma loja não responder, a extensão avisa qual ficou de fora.

Privacidade: sem conta, sem anúncios e sem coleta de dados. Os favoritos e os preços vistos ficam só no seu navegador.

Os preços vêm das próprias lojas e podem mudar; confira o valor final antes de comprar. Esta extensão é independente e não tem vínculo com a Steam, Epic Games, GOG, Nuuvem ou Instant Gaming. Nomes e marcas pertencem aos seus donos.

## Privacidade (painel do Chrome)

**Finalidade única:** Comparar o preço de jogos de PC entre lojas e avisar quando um jogo favorito fica mais barato.

| Permissão | Justificativa |
|---|---|
| `storage` | Guardar no navegador os jogos favoritos, os últimos preços vistos, o menor preço visto de cada jogo e, por pouco tempo, as comparações já feitas. |
| `alarms` | Conferir o preço dos favoritos a cada 6 horas. |
| `notifications` | Avisar quando o preço de um favorito cai. |
| Acesso aos sites | Ler o nome e o preço do jogo na página das cinco lojas, mostrar ali a comparação e consultar o preço em cada uma. |

- **Código remoto:** não usa.
- **Dados:** marcar "Histórico da Web" ou "Conteúdo do site", conforme o painel descrever: a extensão lê o nome e o preço do jogo na página da loja e envia o nome às lojas para consultar o preço. Não marcar os demais.
- **Declarações:** marcar as três (não vende dados, não usa para outra finalidade, não usa para crédito).

## Imagens

`store/screenshots/`, 1280x800, na ordem do número. Mostram a extensão real, com os preços do dia.

## Pacote

`npm run build` e compactar o **conteúdo** de `dist/` (o `manifest.json` fica na raiz do zip).

## Antes de ligar afiliado ou destaques

- Afiliado: a loja exige dizer isso na descrição, na tela e antes da instalação, e que o link traga benefício direto à pessoa. Mude a descrição e a política **antes** de publicar a versão com códigos.
- Destaques (Supabase) e login: atualizar a política de privacidade.
