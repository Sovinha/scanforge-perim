# Motor de habilidades: o que foi feito e como continuar

Estado em 29/12/2026, branch `feat/engine-abilities` (ainda não juntada à `main`).

## Resumo

O jogo lê o texto oficial (em inglês) das cartas vindas do Scryfall e executa sozinho o que entende: mágicas, habilidades ativadas, desencadeadas e contínuas, planeswalkers, Sagas, Classes, Auras, emblemas e fichas com habilidade própria.

| Cartas (por popularidade no EDHREC) | Lidas por inteiro |
|---|---|
| 1 a 1.200 | 995 (83%) |
| 1.201 a 5.000 | 2.282 de 3.800 (60%) |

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
npm run test:realcards        # 61 testes com cartas reais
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

Última rodada: 16 suítes, tipos e build passaram. Em 392 partidas simuladas nenhuma travou. O duelo foi testado no Chrome. O lint não roda porque falta a configuração do ESLint.

## O que falta, na ordem sugerida

1. **Custos com alternativa:** "descarte uma carta ou pague 3 de vida" (Bitter Triumph, Demand Answers, Redirect Lightning).
2. **"Torna-se uma cópia":** Thespian's Stage, Shifting Woodland, The Mycosynth Gardens.
3. **Pagar X de vida:** Toxic Deluge.
4. **Ciclo Enduring:** volta ao campo como encantamento que não é criatura.
5. **Auras em jogador** (maldições) e em carta do cemitério (Animate Dead). Hoje ficam na mão, sem alvo legal.
6. **Terrenos com Hideaway, Spree, Gift e fases de combate extras.**
7. **Cartas com regra própria:** Necropotence, Urza's Saga, The One Ring, Teferi's Protection.

## Limitações conhecidas

- O jogo escolhe sozinho: o que sacrificar como custo (o botão mostra qual), a divisão de dano entre alvos e o tipo de criatura escolhido por permanentes.
- As perguntas da etapa final são respondidas automaticamente.
- No PvP online, perguntas no meio de um efeito também são respondidas automaticamente. Essa mudança (`src/app/api/pvp-room/route.ts`) ainda não foi testada numa partida online.
- Cartas de duas faces salvas antes desta versão precisam ser baixadas de novo para se transformarem.
