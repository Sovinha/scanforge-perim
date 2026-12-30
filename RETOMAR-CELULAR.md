# Retomar pelo celular (30/12/2026)

Para a sessão do Claude na nuvem. Leia este arquivo inteiro e depois o `RETOMAR.md` (como o motor é organizado, testes, simulação e cuidados). Responda ao dono do projeto em português simples e curto.

## Onde estamos
- A main e o site estão no commit 150ed9e. O trabalho segue na branch `feat/engine-abilities`.
- Medido em 30/12: 60,7% das 33.443 cartas válidas completas; nos decks, 199 de 1.272 cartas ainda têm lacuna.
- Nesse commit, os 36 arquivos de teste, o `tsc` e o build passaram.

## Regras desta etapa
- Partir de `origin/feat/engine-abilities` atualizada. Enviar para ela ou, se a sessão só puder enviar para uma branch própria, para essa.
- Enviar a cada mecânica pronta e testada, sem pedir autorização a cada vez. Assim nada se perde se a sessão parar.
- Não mexer na main nem no servidor. Isso é feito depois, no PC. Não pedir chave nem senha do servidor.
- Rodar `npm test` antes de cada envio e o build no fim, nunca os dois juntos.
- Só regras e textos oficiais do Magic; não inventar texto de carta.
- **Não precisa do Scryfall.** As 33.443 cartas válidas estão na branch `dados-cartas` (não juntar essa branch com nenhuma outra). Guardar fora do projeto:
  ```
  git fetch origin dados-cartas
  git show FETCH_HEAD:cartas.json.gz | gunzip > /tmp/cartas.json
  ```
  Serve a `rules-coverage.ts`, `card-gaps.ts`, `read-card.ts` e `fuzz-duels.ts`. São 46 MB: nunca mostrar inteiro na tela; usar `read-card.ts` ou filtrar pelo nome.
- Esse arquivo não diz quais cartas saem em cada edição. O que depender disso (se cada booster ainda enche, na Tarefa 0) fica para o PC: anotar como não conferido.

## Prioridade do dono do projeto (30/12/2026)
**Carta com efeito não pode ficar sem efeito na partida.** O combo infinito fica de fora por enquanto. A Tarefa 0 está pronta. Ordem do que falta: 0B, 1, 2B, 2 e 4.

## Tarefa 0: não entregar carta incompleta (FEITA em 30/12/2026, branch `feat/tarefa-0-cartas-completas`)
Uma regra só: `isCardComplete` (`src/engine/cardIntake.ts`), que usa o mesmo leitor do aviso na tela. A carta volta sozinha quando o motor aprende o efeito; não há lista de nomes.
- Vale para: boosters da carreira e avulsos, deck inicial, mercado, mercado negro, leilão, trocas, olheiro, presente de amigo, lista de desejos, prêmios (copa, história, santuário, mapa), draft, decks prontos e emprestados, decks e comandantes dos rivais.
- Coleção e decks do jogador não mudam. Importar uma lista ou montar o deck à mão continua livre, com o aviso na tela.
- Prêmio da história que ainda tem lacuna vira a carta completa mais parecida da mesma raridade (hoje: Spark Double e Nicol Bolas).
- Booster avulso que falha devolve o Gold ou o ticket.
- 10 cartas antigas do site saíram dos sorteios (ex.: Goldspan Dragon, Bonecrusher Giant, Chain Lightning). Sem a última, dois guardiões vermelhos da Torre no Pauper ficavam com o mesmo deck: agora levam uma segunda cor.
- Teste: `src/engine/__tests__/cardIntake.test.ts`.

**Conferido no PC (30/12/2026)**: `npm test` 38 de 38, build sem erro, e o código já está em `feat/engine-abilities`. `albumTotals.json` refeito: as cartas que dá para obter caíram de 59.380 para 44.284, somando as 243 edições (75%).

## Tarefa 0B: edição pequena que não enche o booster
Sem contar o formato, duas edições ficaram com menos cartas completas do que cabe num booster: The Big Score (13 de 14) e March of the Machine: The Aftermath (11 de 15). Em `rollEditionPack` (`src/engine/career/careerRemoteBooster.ts`) isso dá "não tem cartas suficientes": nada é cobrado, mas um booster já ganho dessas edições não abre.
- Quando a edição inteira (`legalIn` nulo) não tiver cartas para todos os espaços, repetir as cartas completas que ela tem, como `completePack` já faz no booster avulso. Só falhar se não houver nenhuma.
- Com formato, manter como está: primeiro tenta o formato e depois a edição inteira.
- Teste: edição com menos cartas completas que espaços abre cheia e só com cartas completas.

## Tarefa 1: corrigir Station (achado num duelo real)
O K't'inga-Class Battle Cruiser (`4+ | Flying`) tinha 4 cargas e foi bloqueado por fichas sem voar nem alcance. Dois defeitos confirmados:

1. **O que a carta ganha em cada nível não funciona.** A linha `N+ | ...` não é aplicada: com 4 cargas, `arenaHasKeyword(nave, 'flying')` responde falso. Vale para palavras-chave e para habilidades. Cada nível só deve valer com cargas suficientes.
2. **Vira criatura na hora errada em 17 de 60 cartas.** `getStationThreshold` (`src/engine/mtgAdvancedMechanics.ts`) pega o primeiro `N+ |` do texto, e `isPermanentCurrentlyCreature` (`src/engine/arenaDuel.ts`) usa esse número. O certo é o número de "It's an artifact creature at N+"; sem essa frase, a carta nunca vira criatura, mas ainda pode ser carregada.

Cedo demais (motor → oficial): Lumen-Class Frigate 2 → 12; Inspirit, Flagship Vessel 1 → 8; D-7 Battle Cruiser 3 → 8; Exploration Broodship 3 → 8 (está num dos decks); Hearthhull, the Worldseed 2 → 8; Entropic Battlecruiser 1 → 8; Synthesizer Labship 2 → 9; Dawnsire, Sunstar Dreadnought 10 → 20; Uthros Research Craft 3 → 12.

Nunca deveriam virar criatura: The Eternity Elevator, Deep Space 9, Transwarp Hub, Kavaron, Susur Secundi, Adagia, Evendo, Uthros, Titanic Godcore.

Cuidados:
- `getStationThreshold` também decide se a carta pode ser carregada e aparece no registro ("4/4 cargas"). Separar "tem Station" de "vira criatura com N".
- O teste atual (`officialMtgRules.test.ts`, carta `sf_test-station`) usa `Station\n3+ | Flying`, sem a frase "creature at". Trocar por texto oficial completo.
- 7 das 60 cartas não mostram aviso de incompletas: The Eternity Elevator, Transwarp Hub, Kavaron, Susur Secundi, Adagia, Evendo e Uthros, Titanic Godcore. Conferir se a habilidade delas pode ser usada **sem** as cargas; isso ainda não foi testado.

Pronto quando houver testes com cartas reais para: voar só a partir do nível, ficha sem voar nem alcance não bloqueia, carta com dois níveis vira criatura no número certo, e planeta nunca vira criatura.

## Tarefa 2: ajustes pequenos do mesmo duelo
- O registro usa "Trigger CAST" também para entrar em campo e atacar. Mostrar o tipo certo.
- Texto em português do K't'inga: "uma ou Klingons alvo e/ou Guerreiros que você controla ganham voar" deveria ser "um ou dois Klingons e/ou Guerreiros alvo que você controla ganham voar". Corrigir a frase geral ("one or two target ..."), não só a carta.
- Azusa (1★) atacou com ficha 1/1 contra bloqueador bem maior, até com 1 de vida. Pode ser proposital no nível fácil: **não mudar** sem resposta do dono.

## Tarefa 2B: falhas do segundo duelo (contra Kangee, 30/12/2026)
Conferido no código do commit 150ed9e: nenhuma destas está resolvida. Fazer logo depois da Tarefa 1, na ordem abaixo.

1. **Dano como se não tivesse sido bloqueada** (Tornado Elemental e mais 15 cartas): "You may have this creature assign its combat damage as though it weren't blocked." No duelo, uma ficha 1/1 segurou os 8 de dano. O dano sai em `resolveCombatDamage` (`src/engine/arenaDuel.ts`).
   - É escolha do controlador: todo o dano no jogador ou planeswalker atacado, ou o normal nos bloqueadores. Os bloqueadores causam o dano deles do mesmo jeito.
   - Não é atropelar: vai o dano inteiro.
   - As 16: Tornado Elemental, Thorn Elemental, Rhox, Lone Wolf, Wolf Pack, Pride of Lions, Deathcoil Wurm, Spinebiter, Indomitable Might, Siege Behemoth, Ruxa, Proud Wildbonder, Imaryll, Wolverine (Claws Out), Garruk (Savage Herald), Invasion of Ikoria. Nem todas têm a frase igual: ler o texto de cada uma.
2. **Devorar (Devour)**, 27 cartas. Mycoloth entrou com o jogador tendo uma ficha de Cão e o jogo não ofereceu o sacrifício; sem marcadores, ele nunca cria Saprófitas. Ao entrar, escolher quantas criaturas sacrificar; entra já com N marcadores +1/+1 por criatura. O computador também precisa decidir.
3. **Splintering Wind**: a habilidade `{2}{G}` inteira não é lida e o botão não aparece. Precisa de: 1 de dano na criatura alvo; ficha verde 1/1 Splinter com voar e "Cumulative upkeep {G}"; e, quando a ficha sai do campo, 1 de dano em você e em cada criatura que você controla. A manutenção cumulativa já é lida em `cardScripts.ts` para cartas; falta a ficha receber essa habilidade e o gatilho de saída.
4. **Dovin's Veto com custo e nome errados** (`supreme-decree-azorius`). O registro mostra o rival gerando {W}{W}{W}{W}{U} (5) para conjurá-la. O oficial é {W}{U}; `cards.expanded.json` diz {1}{W}{U} e `cardCanonical` diz {W}{U}. A causa dos 5 ainda não foi investigada: ver se o computador vira terrenos demais ao responder na pilha, pois isso pode afetar outras cartas. O nome "Decreto do Senado Celeste" não é o oficial; usar o nome oficial em português e procurar outras cartas de `cards.expanded.json` com nome ou custo diferente do canônico.
5. **Texto**:
   - Ficha com parênteses vazios: "Ficha Phyrexian Golem 3/3 ()". `localizeTokenKeywords` tira "artifact", mas quem escreve o registro olha a lista antes do filtro.
   - Splintering Wind em português: "Verde 1/1 Splinter ficha de criatura" deveria ser "Crie uma ficha de criatura verde 1/1 do tipo ...".
   - Mighty Emergence: falta "nela" no fim ("pode colocar dois marcadores +1/+1 nela").
   - Tipos sem traduzir nas fichas: "Ally branca", "Soldier branca".
   - No registro, a morte aparece antes do dano que a causou (Anjo de Serra e Elemental do Tornado).

Cada item precisa de teste com a carta real. Os itens 1 a 3 estão prontos quando o aviso "Ainda não funciona por completo" sumir **e** o efeito acontecer na partida.

## Tarefa 3: aviso de combo infinito (ADIADA: não fazer agora)
Está na branch `fix/planeswalker-criatura-e-combo-infinito` (commit 88cc024): `comboWatch.ts`, `ComboAlert.tsx` e o teste `creatureWalkers.test.ts`. Juntar dá conflito em 6 arquivos: `scripts/fuzz-duels.ts` e, em `src/engine`, `abilityScript.ts`, `arenaDuel.ts`, `cardScripts.ts`, `scriptRunner.ts` e `staticText.ts`. A correção do ataque de planeswalkers já existe aqui por outro caminho: manter a daqui e trazer o combo. Usar os testes de lá para ver se falta mais alguma coisa.

## Tarefa 4: ensinar os efeitos que faltam
`CARTAS-FALTANDO.md` só cobre decks de torneio e Commander. Os boosters trazem qualquer carta, então escolher pela regra que conserta mais cartas de uma vez. Contagem de 30/12 (cartas com a regra faltando / cartas em que só falta isso), aproximada:
- Entwine 23/23, Backup 25/20, Encore 26/18, Myriad 19/16, Prototype 21/15, Squad 16/15, Assist 15/14, Awaken 14/14, Dredge 14/13, Reconfigure 21/12, Cumulative upkeep 17/12, Umbra armor 15/12, Cipher 12/12, Specialize 17/11, Sneak 27/10, Blitz 19/10, Emerge 14/10, Banding 13/10.
- Várias cartas, mas com mais de uma coisa faltando: Kicker 43, Mutate 34, Saddle 32, Level up 25, Soulbond 24, Spree 21.

Myriad não faz nada no 1 contra 1 pela regra oficial. Para as frases comuns: `rules-coverage.ts` e depois `rules-gaps.ts`. Quando o dono relatar uma carta, ela passa na frente.

## Ao terminar
Atualizar este arquivo, o `RETOMAR.md` e `CARTAS-FALTANDO.md`, enviar e dizer ao dono:
1. o nome da branch e o último commit;
2. o que ficou pronto e o que não ficou;
3. quantas cartas dos decks ainda faltam;
4. o que não foi testado.

No PC, ele vai pedir para conferir, juntar na main e atualizar o servidor.
