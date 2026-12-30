# Motor de habilidades: o que foi feito e como continuar

Estado em 29/12/2026, branch `feat/engine-abilities` (ainda não juntada à `main`).

## Resumo

O jogo lê o texto oficial (em inglês) das cartas vindas do Scryfall e executa sozinho o que entende: mágicas, habilidades ativadas, desencadeadas e contínuas, planeswalkers, Sagas, Classes, Auras, emblemas e fichas com habilidade própria.

| Cartas (por popularidade no EDHREC) | Lidas por inteiro |
|---|---|
| 1 a 1.200 | 1.006 (84%) |
| 1.201 a 5.000 | 2.273 de 3.800 (60%) |

O segundo número caiu um pouco porque 12 cartas que entram como cópia com uma condição ainda não entendida (Phantasmal Image, Mockingbird) antes contavam como lidas sem estar.

**Regra principal: nunca executar pela metade.** Se uma palavra da frase não foi entendida, o leitor devolve `null` e a linha não faz nada. Mantenha isso ao adicionar textos novos.

O leitor vale só para cartas dinâmicas (Scryfall). As cartas escritas à mão no catálogo continuam com as regras antigas.

## Onde está cada coisa (`src/engine/`)

| Arquivo | Função |
|---|---|
| `abilityScript.ts` | Lê uma frase e transforma em operações (`ScriptOp`) |
| `cardScripts.ts` | Lê a carta linha por linha: mágica, gatilhos, lealdade, capítulos, Auras |
| `staticText.ts` | Lê bônus contínuos ("outros Goblins recebem +1/+1") e mana extra |
| `statics.ts` | Recalcula esses bônus depois de cada ação (`refreshStatics`) |
| `activatedAbilities.ts` | Lê "custo: efeito" |
| `scriptRunner.ts` | Executa as operações e responde aos eventos da partida |
| `abilityScriptText.ts` | Descrição em português mostrada nos botões e no registro |
| `arenaDuel.ts` | Estado e regras do duelo |
| `arenaAutomation.ts` | Decisões do rival e pagamento automático de mana |
| `dynamicCards.ts` | Registro das cartas do Scryfall e das fichas com texto (`ensureTextToken`) |

## Como ensinar um texto novo

1. Veja o que o motor entendeu: `npx tsx scripts/read-card.ts cards.json "Nome da Carta"`.
2. Inclua a frase em `abilityScript.ts` (efeito), `cardScripts.ts` (gatilho) ou `staticText.ts` (bônus contínuo).
   A ordem importa: uma regra específica precisa vir antes de uma genérica que também case com a frase.
3. Se precisar de uma operação nova: declare em `ScriptOp`, execute em `scriptRunner.ts` e descreva em `abilityScriptText.ts`.
4. Inclua a carta em `src/engine/__tests__/helpers/realCards.json` e um teste em `realCards.test.ts`.
5. Rode as verificações abaixo.

## Verificações

```bash
npm run typecheck
npm run test:realcards        # 84 testes com cartas reais
for f in src/engine/__tests__/*.ts; do npx tsx "$f" || echo "FALHOU $f"; done
npm run build
```

As ferramentas abaixo pedem um `cards.json`: baixe o arquivo "Oracle Cards" em https://scryfall.com/docs/api/bulk-data e guarde **fora do repositório**, porque é grande.

```bash
npx tsx scripts/audit-coverage.ts cards.json 0 1200   # cobertura e lista do que falta
npx tsx scripts/audit-abilities.ts cards.json         # cobertura por tipo de habilidade
BUDGET=30 npx tsx scripts/fuzz-duels.ts cards.json 300 1000   # partidas inteiras; o último número é a semente
```

O simulador procura erros, laços sem fim e cartas que somem. "Sem vencedor" quer dizer que a partida chegou a 60 turnos; repita a semente para saber se travou ou se só estava equilibrada.

Ao montar uma mesa à mão num teste, chame `refreshStatics` antes de ler poder e resistência. Nas partidas isso já acontece a cada ação.

Última rodada: 16 suítes, tipos e build passaram. Em 900 partidas simuladas nenhuma travou. O duelo foi testado no Chrome. O lint não roda porque falta a configuração do ESLint.

## O que falta, na ordem sugerida

Prontos: custos com alternativa (Bitter Triumph), pagar X de vida (Toxic Deluge), cópias (Clone, Spark Double, Thespian's Stage, Mirage Mirror) e o ciclo Enduring.

1. **Auras em jogador** (maldições) e em carta do cemitério (Animate Dead). Hoje ficam na mão, sem alvo legal.
2. **Terrenos com Hideaway, Spree, Gift e fases de combate extras.**
3. **Cartas com regra própria:** Necropotence, Urza's Saga, The One Ring, Teferi's Protection.
4. **Cópias com exceções que faltam:** nome próprio, habilidade entre aspas (Phantasmal Image), limite pela mana gasta (Mockingbird), carta no cemitério (Echoing Deeps).
5. **PvP online:** falta parar entre o dano de iniciativa e o dano normal quando um efeito pergunta algo ali (hoje o jogo responde).

## Como funcionam as cópias

Quem vira cópia troca de `cardId` e guarda em `copying.printed` a carta que é de verdade. Ao tirar uma permanente do campo, use sempre `leavingCardId(perm)`, nunca `perm.cardId`. Para listar as habilidades de uma permanente, use `permanentAbilities(card, perm)`: ela inclui a que a cópia manteve.

## O que vira criatura

- `readCreatureForm` (`abilityScript.ts`) lê a frase: "becomes a 5/5 Human Soldier creature with indestructible that's still a planeswalker". Até o fim do turno, o resultado fica em `turnForm`; enquanto uma condição vale (Kaito, Gideon Blackblade), fica em `attachedGrants[...].becomes`.
- Pergunte sempre à mesa: `isPermanentCurrentlyCreature(state, perm)`. `arenaCanAttack` e `arenaCanBlock` exigem o estado; sem ele o jogo não via o planeswalker como criatura e pulava o ataque.
- "Ainda é planeswalker" muda o dano: `isPlaneswalkerNow` diz se a lealdade também cai.

## Combo infinito

- `comboWatch.ts` compara fotos da mesa. Se a mesma habilidade volta ao topo da pilha e quem a controla não gastou nada (vida, carta, mana, marcador, permanente desvirada), a sequência se repete para sempre. Com 4 repetições que rendem algo, ou 12 da pilha rodando sozinha sem render nada, a partida termina.
- A vitória é de quem controla o combo. É uma regra da casa: na regra oficial, um laço obrigatório sem saída é empate (CR 104.4b).
- `infiniteCombo` guarda quem e com quais cartas; `ComboAlert.tsx` avisa antes do resultado.
- Combos que atravessam turnos (turnos extras sem fim) ainda não são reconhecidos.
- Testes: `npm run test:walkers`. O simulador lista cada combo encontrado com ♾️: confira os nomes.

## Como funciona o PvP online

- `pvpRooms.ts` (servidor) guarda as salas, aplica as jogadas e grava tudo em `.data/pvp-rooms.json`: reiniciar o site não acaba com as partidas.
- Perguntas no meio de um efeito: o motor para em `pendingHandReveal` ou `pendingScry`, a sala espera em `CHOICE` e só quem escolhe recebe o conteúdo (`viewRoom`). Se os dois precisam escolher, a segunda pergunta fica em `pickQueue`. Passados 2 minutos, o outro pode seguir (`arenaAnswerForAbsent`).
- Depois de cada jogada, `settle` anda a mesa até alguém ter uma decisão. Um jogador só é perguntado quando tem com o que responder.
- Cada jogador recebe a mesa virada para si: ele é sempre `PLAYER`. A mão do rival e os grimórios nunca saem do servidor.
- Cartas importadas são lidas de novo no Scryfall pelo servidor.

## Partida ensinada, convite e decks emprestados

- `/duel?learn=1` abre a aula. `lesson.ts` monta a mesa (cartas em ordem fixa) e escolhe a dica olhando a mesa; nada é obrigatório. Testes: `npm run test:lesson`.
- `ChoiceDialog.tsx` faz as perguntas no solo e no PvP. Para encerrar o turno do jogador use `arenaEndTurn`, não `arenaPassTurn`: ela pergunta o descarte antes de passar.
- `loanDecks.ts` guarda os decks emprestados do PvP; o teste confere se valem em todos os formatos.
- `/pvp?room=CODIGO` é o convite. O título da prévia sai de `readInvite`, que só devolve dados públicos da sala. A imagem é `src/app/opengraph-image.tsx`; o endereço vem de `SITE_URL`.

## Conta e progresso

- `cloudSync.ts` decide o que fazer quando o aparelho e a conta se encontram; `useAccount.ts` salva sozinho a cada 20 s e ao sair da página. Novo dado do jogador no navegador? Inclua a chave em `SYNC_KEYS`.
- Contas em `.data/cloud-db.json`, progresso em `.data/saves/`. Testes: `npm run test:account`.

## Limitações conhecidas

- O jogo escolhe sozinho: o que sacrificar como custo (o botão mostra qual), a divisão de dano entre alvos e o tipo de criatura escolhido por permanentes.
- O descarte pelo limite de mão é escolhido pelo jogador (`arenaEndTurn`). Efeitos da etapa final que perguntam algo com o próprio jogador na vez também param; na vez da IA, ela segue sozinha.
- No PvP online, só as perguntas entre o dano de iniciativa e o dano normal são respondidas pelo jogo. Partidas online foram testadas por simulação, não por duas pessoas.
- Cartas de duas faces salvas antes desta versão precisam ser baixadas de novo para se transformarem.
