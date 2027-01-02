# Guia do Gemini: cartas que faltam no motor

Sua tarefa neste projeto: **ensinar ao motor os efeitos que faltam**. Estado em 02/01/2027, validado: motor da `main` com 53 de 53 testes, build ok e 130 partidas simuladas sem erro. Faltam 12.071 cartas de 33.443, 128 delas em decks do projeto.

## Regras que não mudam
1. Trabalhe só na branch `feat/cartas-gemini`. **Não mexa na `main` nem na `dados-cartas`**, e não publique na VPS: o dono junta e publica depois de conferir.
2. Só regras e textos oficiais do Magic. Na dúvida, use as regras completas (Comprehensive Rules) e as decisões oficiais da carta. Não invente texto nem efeito.
3. O efeito tem de **acontecer de verdade no duelo**. Nunca faça a carta contar como completa sem isso. Em especial, não ponha exceção em `unplayedText.ts`, nem uma expressão que aceita a frase sem ninguém executar o efeito.
4. Se a frase só dá para fazer pela metade, deixe a carta incompleta e anote o porquê.
5. Não apague, não pule e não afrouxe teste que já existe para ele passar. Se um teste antigo estiver errado pela regra oficial, diga qual e cite a regra.
6. Um efeito por vez: código, teste, `npm test` inteiro, commit, push. Nunca junte cartas com mudança de tela ou de carreira no mesmo commit.
7. Ensine o **padrão da frase**, não o nome da carta: um efeito bem lido completa várias cartas. Nada de `if (card.name === ...)`.
8. Não faça: o ataque da Azusa e Emrakul, the Promised End. O combo infinito está **liberado** desde 02/01/2027: é a etapa 1 do `CRONOGRAMA.md`.
9. Não use a API do Scryfall para ler cartas. Não comite `.env*`, chaves, endereço de servidor nem o arquivo de cartas.

## Ferramentas
Rodam no Windows. A explicação completa está no começo de `scripts/cartas.ts`.

```
npx tsx scripts/cartas.ts baixar                     # uma vez; guarda fora do projeto
npx tsx scripts/cartas.ts foto antes.json            # antes de começar (guarde fora do projeto)
npx tsx scripts/cartas.ts texto "Idol of Oblivion"   # texto oficial
npx tsx scripts/cartas.ts falta "Idol of Oblivion"   # o que o jogo ainda não faz
npx tsx scripts/cartas.ts busca "^outlast"           # quem mais usa a frase
npx tsx scripts/cartas.ts frase "Draw a card."       # como o motor lê um efeito (null = não lê)
npx tsx scripts/cartas.ts gatilho "a creature dies"  # como lê um "sempre que"
npx tsx scripts/cartas.ts traz "Idol of Oblivion"    # põe a carta real nos testes (só aceita carta completa)
npx tsx scripts/cartas.ts compara antes.json         # o que completou, o que piorou, o que não tem teste
```
O arquivo de cartas tem 46 MB: nunca abra nem mostre inteiro. Os arquivos do motor também são enormes: procure com busca e leia só o trecho.

## Como o motor funciona
O texto em inglês vira script, e o script roda na mesa.

| Arquivo em `src/engine` | O que faz |
|---|---|
| `abilityScript.ts` | Lê a frase e devolve passos (`ScriptOp`). `parseSimple` lê uma frase; `PARAGRAPHS`, várias juntas; `parseCondition`, os "se"; `readAmount`, as quantidades |
| `cardScripts.ts` | Lê a carta inteira: gatilhos (`parseEvent`), palavras-chave (`KEYWORD_TEXT`), entrar em campo, custo |
| `scriptRunner.ts` | Executa cada passo (`runOp`), confere condições (`holds`) e pergunta ao jogador (`ask`) |
| `abilityScriptText.ts` | Texto em português de cada passo. Passo novo sem texto aqui não compila |
| `staticText.ts`, `statics.ts` | Efeitos contínuos ("criaturas que você controla têm…") |
| `tableRules.ts` | Regras que mudam a mesa ("jogadores não podem…", "se fosse…, em vez disso…") |
| `activatedAbilities.ts` | Habilidades com custo ("{T}: …") |
| `manaUse.ts`, `manaOnly.ts` | "Gaste esta mana só para…" |
| `arenaDuel.ts` | A mesa: conjurar, combate, mana, zonas |
| `arenaAutomation.ts` | O rival: o que conjurar, usar, atacar, e como pagar |
| `unplayedText.ts` | Diz o que falta em cada carta. Só muda quando o efeito já funciona |

Os eventos (`noteEvent`) são anotados na hora e vão para a pilha depois. Muitas peças já existem: antes de criar um passo, procure um parecido em `ScriptOp`.

## O que fazer, nesta ordem
**Siga o `CRONOGRAMA.md`, da etapa 1 em diante.** A ordem abaixo volta a valer na etapa 5.

1. `PRIORIDADES.md`, **parte 1**, de cima para baixo. Comece pelos que liberam várias cartas: Outlast, "entra virado a menos que um jogador tenha N de vida ou menos", Web-slinging, Expend, "Equipped creature gets +N/+N and loses flying", Spectacle, Freerunning, Prototype. Deixe Mutate, Kicker, Soulbond, masmorra e iniciativa para depois: são grandes.
2. `PRIORIDADES.md`, **parte 2**: Idol of Oblivion, Gyre Sage, Herald of War, Metallic Mimic, Jarad, Kwain, Chain of Vapor, Tamiyo, Devourer of Destiny, Superior Spider-Man, Drannith Magistrate e as seguintes.

## Cada efeito só está pronto quando
- [ ] `falta` diz COMPLETA para as cartas-alvo;
- [ ] há um teste com **carta real** em `src/engine/__tests__/cartasGemini.test.ts` (crie no molde de `deckStaples.test.ts`, com as ajudas de `helpers/realCards.ts`), que joga a carta e confere o resultado na mesa: vida, cartas, marcadores, zonas;
- [ ] o teste cobre também **quando o efeito não deve acontecer** (condição falsa, alvo errado, turno errado, segunda vez no turno);
- [ ] o **rival** sabe usar, com teste quando há decisão dele;
- [ ] a pergunta ao jogador funciona, se houver escolha;
- [ ] `npm test` passa inteiro. O teste `pendingCards` pede a lista em dia: rode `npx tsx scripts/sync-pending.ts <cartas.json>` antes;
- [ ] `compara` não mostra nenhuma carta em PIORARAM.

## Ao fechar um lote (cerca de 10 efeitos)
`baixar` mostra onde ficou o `cartas.json`; use esse caminho abaixo.
1. `npx tsx scripts/cartas.ts compara antes.json`. Da lista "sem nenhum teste", leia o texto oficial de pelo menos 10 cartas e confira se o motor faz **tudo** o que está escrito.
2. Simule com as cartas novas. No PowerShell: `npx tsx scripts/cartas.ts decks antes.json novas.json`, depois `$env:DECKS='novas.json'; npx tsx scripts/fuzz-duels.ts <cartas.json> 60 1 STANDARD`. Limpe `DECKS` e rode também `... 20 1 COMMANDER_4`. Linha com ✘ é erro: corrija antes de seguir. "Sem vencedor" no turno 31 é só partida longa.
3. Refaça as listas: `rules-coverage.ts <cartas.json> lacunas.json`, `rules-gaps.ts lacunas.json` (com `CARDS=<cartas.json>` e `OUT=PRIORIDADES.md`), `card-gaps.ts <cartas.json> CARTAS-FALTANDO.md` e `sync-pending.ts <cartas.json>`. Todos em `scripts/`, com `npx tsx`. Os arquivos temporários ficam fora do projeto.
4. `npm run build` (nunca junto com `npm test`).
5. Escreva abaixo, no Diário, e **pare para o dono pedir a revisão** antes do próximo lote.

## Erros que já aconteceram aqui
- Carta marcada como completa com a restrição ignorada (a mana de Cavern of Souls pagava qualquer coisa).
- Custo ignorado (Lotus Petal dava mana e não era sacrificada).
- Rival pondo Aura ruim na própria criatura, porque a Aura também tinha um efeito bom.
- Turno do rival que nunca acabava quando todos os atacantes morriam antes do dano.
- Saída cortada escondendo teste que falhou: confira o código de saída do `npm test`.
- Cópia (ficha ou Clone) usando `basePower`: o tamanho de um "vira 5/5" não se copia; só o do protótipo, com cor e custo (`becomeCopy` e `copyPermanent`).
- Rival virando criatura no fim do turno (Outlast) e ficando sem bloqueador: confira com vida baixa.

## Diário
| Data | Commit | Efeitos prontos | Ficou de fora e por quê | Não testado |
|---|---|---|---|---|
| 02/01/2027 | `9e34b2f`..`e2fc0a4` (+ fechamento) | Lote 1 (8 efeitos, **76 cartas completas**, 0 pioradas, 54/54 testes, build ok, 60/60 STANDARD sem erro): 1) Outlast CR 702.107 (+9); 2) `a player has N or less life` (+10); 3) Web-slinging (+8, inclui Spiders-Man); 4) Expend CR 700.12 (+12); 5) `Equipped/Enchanted creature gets/has ... and loses flying` (+6, inclui Short Circuit); 6) Spectacle CR 702.137 (+10, inclui Rafter Demon e Rix Maadi Reveler); 7) Freerunning CR 702.173 (+6); 8) Prototype CR 702.160/718 (+15, inclui cópias 718.3b). Também corrigido crash de `describeOp` em `IF` vazio (`abilityScriptText.ts`) encontrado na semente 5 do fuzz Commander 4. | Outlast concedido/gatilho próprio (`Arcus Acolyte`, `Enduring Sliver`, `Herald of Anafenza`); `Scarlet Spider, Ben Reilly` (X = MV devolvida) e `Peter Parker` (concedido); `Escape Detection` (`Freerunning` não-mana de devolver criatura azul) e `Monastery Raid` (`X` no freerunning); `Body Count` (linha de compra por mortes); 6 cartas de Prototype com habilidades extras próprias (`Woodcaller Automaton`, `Arcane Proxy`, `Hulking Metamorph`, `Autonomous Assembler`, `Warzone Duplicator`, `Forgefire Automaton`). No fuzz `COMMANDER_4` (20 sementes), 19/20 passaram e a semente 6 excedeu 20s no combo infinito pré-existente de `Krenko + Alarme de Intrusos` (139 fichas Goblin — Tarefa 3, fora de escopo pela regra 8). | 53 cartas completas sem teste nominal próprio (12 conferidas por texto oficial na amostra: Abzan Battle Priest, Envoy of the Ancestors, Silk Web Weaver, Spider-Man Brooklyn Visionary, Pyreswipe Hawk, Hoarder's Overflow, Magebane Armor, Starforged Sword, Spawn of Mayhem, Restart Sequence, Cradle Clearcutter, Phyrexian Fleshgorger; e todas as 76 exercitadas nos 60 duelos fuzz STANDARD sem erro). |
| 02/01/2027 | `a56dc37`..`6eacc65` (+ fechamento) | Lote 2 estendido (13 efeitos, **52 cartas completas**, 0 pioradas, 54/54 testes, build ok, 60/60 STANDARD sem erro em 6 s): 1) `Whenever an opponent attacks with creatures` + `ATTACKING_YOU` + `that opponent` (+4: Mangara, Tomik, Fungal Shambler, Zhang Liao); 2) `The next [filter] spell you cast this turn can't be countered` (+4: Mistrise Village, Insist, Overmaster, Theorist's Proxy); 3) `Treasures you control have "{T}, Sacrifice ~: Add two mana of any one color."` (+1: Goldspan Dragon, avança Alchemist's Talent); 4) `each other opponent` em dano de gatilho (+7: Kediss, Hydra Omnivore, Grenzo's Ruffians, Super State, Amarant Coral, Vincent, U.S.S. Prometheus); 5) substituição de compra com grimório vazio (`EMPTY_DRAW` WIN/SKIP/COUNTERS + `your library has no cards in it`) (+3: Laboratory Maniac, Jace Wielder of Mysteries, Doctor Doom Unrivaled); 6) `Whenever you tap ~ for mana` (+2: Forbidden Orchard, Zhur-Taa Druid); 7) `Whenever an opponent/a player plays a land` (+4: Burgeoning, Dirtcowl Wurm, Horn of Greed, Pangosaur); 8) `REVEAL_TOP` opcional com escolha mão/cemitério/topo (+7: Territory Culler, Sarinth Steelseeker, Archghoul of Thraben, Gathering Stone, Traveling Botanist, Cabaretti Ascendancy, Lantern of Revealing); 9) substituição de mill para oponentes CR 616.1 (+2: Bruvac the Grandiloquent, The Water Crystal); 10) substituição de criação de Tesouros (+1: Xorn, avança Jolene); 11) turno extra com derrota na etapa final (+3: Final Fortune, Last Chance, Warrior's Oath); 12) `Whenever ~ becomes unattached from a permanent` + CR 603.10a (+4: Grafted Wargear, Grafted Exoskeleton, Captain's Hook, Stitcher's Graft); 13) dano de combate igual à resistência (+7: Huatli, Doran, Ancient Lumberknot, Bedrock Tortoise, Belligerent Brontodon, Assault Formation, Weight Advantage); 14) `Players have no maximum hand size.` (+3: Folio of Fancies, Anvil of Bogardan, Price of Knowledge). | `Alchemist's Talent` (nível 3: mana de Tesouro gasta); `Jolene, the Plunder Queen` (linha 1: atacar oponentes); `Living Conundrum` (P/T 10/10 com grimório vazio); `Ormos, Archive Keeper` (descartar 3 nomes distintos); `The Biblioplex` (exatamente 0 ou 7 cartas na mão); `Chance for Glory` (indestrutível permanente) e `Alchemist's Gambit` (Cleave); `The Second Doctor` (escolha de compra/não atacar); cartas de dano por resistência com `can attack as though they didn't have defender` (`Felothar`, `High Alert`, `Arcades`) ou ativação temporária (`Plagon`, `Bill the Pony`). No `goldspan-dragon` legado do `limitedPool.ts`, mantido o aviso de `becomes the target` em `OLD_CARD_GAPS`. No fuzz `COMMANDER_4` (20 sementes), 19/20 passaram e a semente 6 repetiu o combo infinito pré-existente de `Krenko + Alarme de Intrusos` (Tarefa 3, fora de escopo pela regra 8). | 20 cartas completas sem teste nominal próprio (12 conferidas por texto oficial na amostra: Amarant Coral, Archghoul of Thraben, Assault Formation, Bedrock Tortoise, Belligerent Brontodon, Cabaretti Ascendancy, Fungal Shambler, Gathering Stone, Horn of Greed, Stitcher's Graft, Super State, Weight Advantage; e 51 novas exercitadas nos 60 duelos fuzz STANDARD sem erro). |
| 02/01/2027 | revisão (Claude) | Lotes 1 e 2 revisados: corrigidos Clone de protótipo, cópia de criatura que virou 5/5 e Outlast do rival sem bloqueador; 4 testes novos | Goldspan Dragon do próprio site ainda não cria Tesouro ao virar alvo (a versão importada cria) | Cada uma das 128 cartas em partida; a partida lenta da semente 6 em COMMANDER_4 já existia na `main` |
