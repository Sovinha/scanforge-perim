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

## Feito depois da pausa
- Itens 1 e 2: o efeito também falhava, não só o aviso. Weapons Manufacturing, The Wondrous Wasp, Thor e os capítulos das quatro sagas agora executam (inclui O Anel e o Portador).
- Item 3: as 24 cartas antigas miram em qualquer lado; Manto e proteção barram também o dono. O computador não gasta remoção nas próprias criaturas.
- Item 4: Replicar com custo de mana funciona (uma opção por quantidade). Tempestade (Storm) nunca copiava; corrigida. "Anule a habilidade desencadeada ou mágica incolor" também é lido.
- Item 5: duas novidades em `SITE_NEWS`.
- Item 6: conferido em PC e celular deitado. Artes de ficha com código terminado em "b" não carregavam; corrigido em `tokenCatalog.ts`.
- Item 7: 27 testes, `tsc` e build sem erro. Simulação: 240 partidas de 60 cartas, 120 de Commander e 59 de Commander com 4. Falta publicar (pedir autorização).

## O que falta
- Efeito de entrada ainda não executado (o jogo avisa na mesa): Labirinto de Ugin, Tablet of Discovery, Caçador Vingador, Raptor Amplificado, Overlord of the Balemurk, Trepadeira de Portão, Salt Vampire, Portador da Última Dádiva, O Um Anel, Mox de Cromo e outras lendárias de Commander (procure "ainda não é executado" no LOG da simulação).
- Comando de Kozilek não faz nada ao resolver.
- Replicar com custo que não é mana (Reiterating Bolt, Exterminate!, Psionic Ritual) e em permanentes (Hatchery Sliver, Changing Loyalty).
- `scripts/sync-portuguese.ts` usa `download_uri`, que o Scryfall trocou por `jsonl_download_uri` (arquivo .jsonl.gz): vai falhar na próxima atualização.

## Como simular
- Decks: `scripts/decks/torneios-2026.json` (32, com o campo `format`) e `scripts/decks/commander-2026.json` (16).
- Cartas: baixar do Scryfall o arquivo em lote "Oracle Cards" e guardar fora do projeto.
- Comando: `DECKS=<decks.json> LOG=<log.txt> npx tsx scripts/fuzz-duels.ts <cartas.json> 60 7100 STANDARD` (ou `COMMANDER`, `COMMANDER_4`). Para os de 60 cartas, separar o arquivo por `format`.
- No máximo 4 simuladores ao mesmo tempo; com 8 faltou memória. No PC de 6 GB, use no máximo 3 e um arquivo só com as cartas dos decks.

## Cuidados
- O MTGGoldfish recusa leitura automática (erro 403): não contornar. Os decks vieram do MTGTop8 e do EDHREC.
- Só regras oficiais do Magic.
- Não pôr no commit `.env.example` nem `docs/`: são mudanças do dono do projeto.
- Cada publicação (git, main, servidor) precisa de autorização própria.
- No servidor, não mexer no `scanforge-bot`, no `.env.local` nem no login por senha do SSH.
- Não rodar testes junto com o build.
