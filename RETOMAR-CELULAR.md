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
- Só regras e textos oficiais do Magic. Se o Scryfall estiver bloqueado, pedir ao dono para liberar `api.scryfall.com` e `data.scryfall.io` na rede do ambiente; não inventar texto de carta.
- O arquivo "Oracle Cards" agora vem em `jsonl_download_uri` (.jsonl.gz, uma carta por linha). `card-gaps.ts` e `read-card.ts` pedem uma lista JSON; `rules-coverage.ts` lê uma carta por linha. Um formato serve aos três: `[` colado na primeira carta, vírgula no fim de cada linha, `]` colado na última e **sem linha vazia no fim**.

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
- Azusa (1★) atacou com ficha 1/1 contra bloqueador bem maior, até com 1 de vida. Pode ser proposital no nível fácil: perguntar ao dono antes de mudar.

## Tarefa 3: aviso de combo infinito
Está na branch `fix/planeswalker-criatura-e-combo-infinito` (commit 88cc024): `comboWatch.ts`, `ComboAlert.tsx` e o teste `creatureWalkers.test.ts`. Juntar dá conflito em 6 arquivos: `scripts/fuzz-duels.ts` e, em `src/engine`, `abilityScript.ts`, `arenaDuel.ts`, `cardScripts.ts`, `scriptRunner.ts` e `staticText.ts`. A correção do ataque de planeswalkers já existe aqui por outro caminho: manter a daqui e trazer o combo. Usar os testes de lá para ver se falta mais alguma coisa.

## Tarefa 4: seguir a lista
Continuar `CARTAS-FALTANDO.md` de cima para baixo, uma mecânica por vez.

## Ao terminar
Atualizar este arquivo, o `RETOMAR.md` e `CARTAS-FALTANDO.md`, enviar e dizer ao dono:
1. o nome da branch e o último commit;
2. o que ficou pronto e o que não ficou;
3. quantas cartas dos decks ainda faltam;
4. o que não foi testado.

No PC, ele vai pedir para conferir, juntar na main e atualizar o servidor.
