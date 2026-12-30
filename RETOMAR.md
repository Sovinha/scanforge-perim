# Retomar o trabalho (pausa em 29/12/2026)

Leia este arquivo inteiro antes de mexer. Responda em português simples e curto. Branch: `feat/engine-abilities`.

## Os dois pedidos em andamento
1. "Ainda tem carta que está gerando ficha e essas fichas ou tokens saem com imagem de IA, use o catálogo oficial do jogo, podendo o usuário escolher qual ficha ou token em deck."
2. "Pegue os decks mais usados em 2026 de cada formato, simule e verifique os logs pra saber se nosso jogo está redondo pra jogadores."

## O que está pronto
- **Fichas oficiais**: catálogo em `src/data/tokenCatalog.json` e `tokenMakers.json` (gerados por `scripts/sync-tokens.ts`), leitura em `src/engine/tokenCatalog.ts`, telas `DeckTokens.tsx` (escolha no deck) e `TokenArts.tsx` (mesa).
- **Regras que uma carta impõe à mesa** (High Noon, Grand Abolisher, Leyline etc.): `src/engine/tableRules.ts`.
- **Mecânicas**: Sobrecarga, Dobra (Warp), Mobilizar, terrenos jogados do cemitério, terrenos que revelam carta.
- **Planeswalkers de duas faces** entram como criatura (Ajani, Tamiyo etc.).
- **Cartas populares**: Saga de Urza, Ragavan, Mestres Arqueiros Orcs, Atraxa (Grand Unifier), Tamiyo, Cálice do Vácuo. Testes em `src/engine/__tests__/tableRules.test.ts`.

Última checagem: 27 testes e o `tsc` sem erro. Simulação: 60 partidas de cada (Standard, Modern, Pauper, Legacy), 120 de Commander 1x1 e 63 de Commander com 4 jogadores. Todas tiveram vencedor e nenhuma quebrou regra. Turno mais lento: 1,4 s, com 4 jogadores.

## O que falta, em ordem
1. Mensagem errada "não há alvo válido" em cartas como Weapons Manufacturing, The Wondrous Wasp e Thor, God of Thunder: descobrir se é só o aviso ou se o efeito falha.
2. Capítulos de saga ainda não executados: Nas Trevas Amarrá-los, Um Anel Para Todos Governar, The Legend of Kyoshi, Boas-vindas ao....
3. 24 cartas antigas do catálogo (Raio, Choque, Espadas em Arados etc.) não deixam mirar nas próprias criaturas nem em si mesmo; pela regra oficial, pode.
4. Consign to Memory: Replicar ainda não funciona.
5. Novidade em `SITE_NEWS` (`src/engine/formatNews.ts`, a mais nova primeiro) sobre as fichas oficiais e as regras novas.
6. Conferir no navegador, em PC e celular: escolha de fichas no deck, mesa, e terrenos do cemitério ao lado da mão.
7. Suíte completa, build e simulação de novo. Depois, pedir autorização para publicar no main e no servidor.

## Como simular
- Decks: `scripts/decks/torneios-2026.json` (32, com o campo `format`) e `scripts/decks/commander-2026.json` (16).
- Cartas: baixar do Scryfall o arquivo em lote "Oracle Cards" e guardar fora do projeto.
- Comando: `DECKS=<decks.json> LOG=<log.txt> npx tsx scripts/fuzz-duels.ts <cartas.json> 60 7100 STANDARD` (ou `COMMANDER`, `COMMANDER_4`). Para os de 60 cartas, separar o arquivo por `format`.
- No máximo 4 simuladores ao mesmo tempo; com 8 faltou memória.

## Cuidados
- O MTGGoldfish recusa leitura automática (erro 403): não contornar. Os decks vieram do MTGTop8 e do EDHREC.
- Só regras oficiais do Magic.
- Não pôr no commit `.env.example` nem `docs/`: são mudanças do dono do projeto.
- Cada publicação (git, main, servidor) precisa de autorização própria.
- No servidor, não mexer no `scanforge-bot`, no `.env.local` nem no login por senha do SSH.
- Não rodar testes junto com o build.
