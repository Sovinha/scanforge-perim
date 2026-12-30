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

## Entender mais cartas (30/12/2026)
Medida: das 1.273 cartas dos decks de torneio e Commander, as que têm alguma linha sem funcionar caíram de 451 para 321.
- **Salvaguarda (Ward) impressa na carta não era cobrada e não havia aviso.** Agora quem mira paga ou a mágica é anulada.
- **Custos alternativos não eram oferecidos** (Snuff Out, Daze, Fireblast, Flare, Land Grant, Force of Negation): agora são uma opção da carta na mão.
- **Escapar** passa pela pilha, como toda mágica; antes a carta entrava direto no campo e feitiços com Escapar não faziam nada.
- Terreno que ganha um tipo ("é uma Ilha além dos outros tipos") agora gera a mana dele.
- Mecânicas: Cria (Offspring), Planejar, Iminente, Loucura, Mentor, Treinar, Evoluir, Tumulto, Ascender, Reverberar, Trabalho em equipe, Blight, experiência, escolher nome de carta, escolher tipo de terreno.
- Cartas: O Um Anel, Proteção de Teferi, Mox de Cromo, Labirinto de Ugin, Etali, Emrakul (Aeons Torn), Kaito, Pithing Needle, Dress Down, Dark Depths, Meren, Terror of the Peaks e outras. Testes em `tableRules.test.ts`.
- Turno com 4 jogadores: o pior caso caiu de 10 s para 4 s (`matchesPermFilter` só calcula força e resistência quando o filtro usa).

## Tempo nos turnos (30/12/2026)
- `src/engine/turnClock.ts`: relógio do duelo contra o computador (livre, 1, 2 ou 3 min; padrão 2). Só corre quando a mesa espera pelo jogador; no turno do rival, 45 s por decisão. Acabou o tempo: responde a pergunta aberta, confirma os bloqueios marcados ou passa o turno. O rival tem o mesmo limite. A lição não tem relógio, e o PvP continua com os prazos que já tinha.
- `scripts/fuzz-duels.ts` para e acusa um turno que passa de 20 s (`TURN=` muda o limite).
- O computador só pensa em resposta com até 10 efeitos na pilha; acima disso, uma mesa com 54 gatilhos levava minutos.

## O que falta
- Mais jogadas ainda com lacuna: Nyxborn Hydra (Conceder), Emrakul (Promised End), Superior Spider-Man, Devourer of Destiny (mão inicial), Life from the Loam (Dragar), Animate Dead, Moraug, Tamiyo (Field Researcher), Conduit of Worlds, Pact of the Serpent, criaturas que entram "preparadas", Gift, iniciativa, Harmonize, Mox Diamond, Cabal Therapy, Unir (Splice).
- Pithing Needle e Disruptor Flute: a lista de nomes traz só cartas à vista (campo, cemitério, exílio e comandantes).
- Replicar com custo que não é mana (Reiterating Bolt, Exterminate!, Psionic Ritual) e em permanentes (Hatchery Sliver, Changing Loyalty).
- O computador ainda não usa custo alternativo, Planejar nem Iminente; e, se não pode pagar a Salvaguarda, não tenta outro alvo.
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
