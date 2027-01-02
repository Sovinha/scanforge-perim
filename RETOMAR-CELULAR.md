# Retomar pelo celular (30/12/2026)

Para a sessão do Claude na nuvem. Leia este arquivo inteiro e depois o `RETOMAR.md` (como o motor é organizado, testes, simulação e cuidados). Responda ao dono do projeto em português simples e curto.

## Onde estamos
- Partir de `origin/feat/engine-abilities`. As branches `feat/tarefa-0-cartas-completas`, `feat/prioridades-efeitos` e `feat/prioridades-efeitos-2` já foram juntadas nela.
- **Última etapa (31/12/2026): branch `feat/prioridades-efeitos-2`** (parte de `ebeefbb`), **conferida no PC e juntada**. Feitos os 10 efeitos da parte 1 e 37 cartas da parte 2 do `PRIORIDADES.md` de então. Testes em `priorities2.test.ts` (efeitos) e `deckStaples.test.ts` (cartas). A lista já foi refeita: seguir a nova.
- Medido depois dela: 63,3% das 33.443 cartas válidas completas (12.262 com lacuna); nos decks, 131 de 1.272 ainda têm lacuna. Antes: 62,0%, 12.714 e 151.
- **Mana com destino certo** ("gaste esta mana só para…"): agora vale de verdade (`manaUse.ts` lê, `manaOnly.ts` paga). Antes, 56 cartas contavam como completas e a mana pagava qualquer coisa (Cavern of Souls, Ancient Ziggurat, Jeweled Lotus).
- **Mana que custa a própria carta**: Lotus Petal dava mana todo turno sem ser gasta, e terreno de sacrifício (Archaeological Dig) dava qualquer cor de graça. Corrigido.
- Corrigido: o rival parava o turno para sempre quando todos os atacantes dele morriam antes do dano (Caltrops), e punha em criatura própria Aura ruim que também tem efeito bom (Kenrith's Transformation).
- O rival agora também usa habilidade de terreno que não seja de mana (War Room, Mosswort Bridge) e conta com a mana a mais da mesa.
- Aproximações desta etapa:
  - Splice e Spree só em carta baixada (com texto oficial), não nas do catálogo antigo.
  - Sneak e Ninjutsu do rival acontecem direto antes do dano: não dá para responder.
  - Esconderijo (Hideaway): a carta fica guardada com a permanente, não na pilha do exílio; só vai para o exílio visível quando a permanente sai.
  - Manabarbs e parecidas: o gatilho vai para a pilha quando algo acontece depois de virar o terreno, não na hora.
  - "Você não perde mana entre etapas": a mesa só esvazia a mana no fim do turno; a regra vale ali.
  - Oferta tentadora: o rival sempre aceita.
  - "X alvos": quem conjura pode escolher menos que X; o motor não recusa.
  - Agadeem's Awakening: as cartas são escolhidas ao resolver, uma para cada valor de mana, não como alvos.
  - Eldrazi Temple: das duas manas, uma continua livre se a outra pagar um Eldrazi.
- **Faltou da parte 2**: Tamiyo Field Researcher, Superior Spider-Man, Devourer of Destiny, Archway of Innovation, Drannith Magistrate, Dauthi Voidwalker, Fact or Fiction, Chain of Vapor, Crackle with Power, Grim Hireling, Demonic Consultation, Gisela e outras (todas na lista nova).
- Corrigido no simulador: ele não contava a carta escondida e acusava "carta sumida".
- Simulado: 390 partidas com decks normais, de Commander e feitos das cartas novas. Achou o travamento acima, já corrigido; 5 de 80 com cartas novas passaram do turno 30 sem vencedor (mesa parada, sem erro).
- **Conferido no PC (31/12/2026)**: 49 testes, build, simulações e, no navegador, os botões de Reconfigurar, Esconderijo, Farra, Unir, Ninjutsu e Furtivo. PvP na tela ainda não.
- Corrigido no PC nesta etapa:
  - Ninjutsu não trocava ninguém pela tela, nem para o rival: `castWithAutoTap` desfazia jogada que não usa a pilha. **Lição: testar jogada da mão também por `arenaUseHandPlaySmart`, sem mana na reserva e com terrenos virando sozinhos, e o rival sem mana para o custo normal.**
  - O rival compara Ninjutsu e Furtivo pela mesa depois do combate.
  - Mana Vault, Grim Monolith e Basalt Monolith davam duas manas, não três.
  - Criatura trazida por outra mágica que pede uma escolha ao entrar (Diamond Mare com Reanimate): a pergunta sumia e o duelo travava; depois vinha duas vezes.
  - Equipar gastava a Lotus Petal antes dos terrenos.
  - PvP: a carta de um Esconderijo fora de fase aparecia para o outro jogador.
- **Etapa anterior (30/12/2026): branch `feat/prioridades-efeitos`**, conferida no PC e juntada. Feitos os 10 primeiros efeitos e 9 das 10 primeiras cartas do `PRIORIDADES.md` de então, e a Tarefa 2 (teste `priorities.test.ts`). A lista já foi refeita: seguir a nova, do começo.
- Medido depois dela: 62,0% das 33.443 cartas válidas completas (12.714 com lacuna); nos decks, 151 de 1.272 ainda têm lacuna. Antes: 61,5%, 12.862 e 163.
- **Falta Emrakul, the Promised End**: controlar o turno do oponente exige que a mesa deixe o jogador decidir por outro lugar (tela e motor só aceitam `PLAYER`).
- Aproximações desta etapa:
  - Miríade (3 ou mais jogadores): as cópias resolvem o combate contra os outros oponentes logo depois do combate principal, não ao mesmo tempo, e não atacam planeswalker. São sempre criadas.
  - Velocidade: sobe na hora em que o oponente perde vida, sem passar pela pilha.
  - Conduit of Worlds: a carta escolhida pode ser conjurada até o fim do turno, enquanto nenhuma outra mágica for conjurada.
  - Animate Dead: a carta do cemitério é escolhida ao entrar, não ao conjurar.
  - Paradox Haze: a manutenção extra repete os gatilhos de manutenção.
  - Encantar jogador: 18 das 50 cartas ficaram completas; as outras têm efeito próprio.
- Corrigida ali uma falha antiga achada no simulador: Upheaval duplicava a Aura presa a uma criatura.
- Conferido no PC: 46 testes, build e 352 partidas simuladas, 128 delas com decks feitos das 148 cartas novas. O bloqueio da cópia da Miríade do rival ganhou teste. Corrigido na tela: depois de você bloquear, o rival perdia o combate adicional.
- **Não conferido**: a tela com partida de verdade (contador de velocidade 🏁, escolha do Gemstone Caverns na abertura) e o PvP.
- O simulador só aceita `STANDARD`, `COMMANDER` ou `COMMANDER_4`. Decks Modern, Pauper e Legacy usam `STANDARD`. Ele acusa "duas lendas iguais" quando Sarkhan, Soul Aflame ou Sunfrill Imitator copiam uma lenda: é alarme falso, porque a cópia mantém o nome próprio.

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
**Carta com efeito não pode ficar sem efeito na partida.** A ordem do trabalho está no `CRONOGRAMA.md` (02/01/2027), que começa pelo combo infinito. Prontas: 0, 0B, 1, 2 e 2B; a 4 está em andamento.

## Tarefa 0: não entregar carta incompleta (FEITA em 30/12/2026, branch `feat/tarefa-0-cartas-completas`)
Uma regra só: `isCardComplete` (`src/engine/cardIntake.ts`), que usa o mesmo leitor do aviso na tela. A carta volta sozinha quando o motor aprende o efeito; não há lista de nomes.
- Vale para: boosters da carreira e avulsos, deck inicial, mercado, mercado negro, leilão, trocas, olheiro, presente de amigo, lista de desejos, prêmios (copa, história, santuário, mapa), draft, decks prontos e emprestados, decks e comandantes dos rivais.
- Coleção e decks do jogador não mudam. Importar uma lista ou montar o deck à mão continua livre, com o aviso na tela.
- Prêmio da história que ainda tem lacuna vira a carta completa mais parecida da mesma raridade (hoje: Spark Double e Nicol Bolas).
- Booster avulso que falha devolve o Gold ou o ticket.
- 10 cartas antigas do site saíram dos sorteios (ex.: Goldspan Dragon, Bonecrusher Giant, Chain Lightning). Sem a última, dois guardiões vermelhos da Torre no Pauper ficavam com o mesmo deck: agora levam uma segunda cor.
- Teste: `src/engine/__tests__/cardIntake.test.ts`.

**Conferido no PC (30/12/2026)**: `npm test` 38 de 38, build sem erro, e o código já está em `feat/engine-abilities`. `albumTotals.json` refeito: as cartas que dá para obter caíram de 59.380 para 44.284, somando as 243 edições (75%).

## Tarefa 0B: edição pequena que não enchia o booster (FEITA em 30/12/2026, no PC)
The Big Score (13 cartas completas) e March of the Machine: The Aftermath (11) não enchiam um booster. Agora a edição pequena repete as cartas completas que tem.

## Tarefa 1: Station (FEITA em 30/12/2026, branch `feat/tarefa-0-cartas-completas`)
`src/engine/stationText.ts` separa o texto por nível; cada nível só vale com as cargas dele. A nave vira criatura no número da frase "artifact creature at N+"; sem a frase impressa, vale o último nível de quem tem poder e resistência. Planetas nunca viram criatura. Teste: `station.test.ts`.
- As habilidades de nível que ficavam caladas (Transwarp Hub, planetas, Eternity Elevator) funcionam e só aparecem com as cargas.
- Falta: o computador ainda não usa Estacionar.

## Tarefa 2: ajustes pequenos do mesmo duelo (FEITA em 30/12/2026)
- O registro mostra o tipo certo do gatilho (`KIND_OF` em `arenaDuel.ts`): ETB, ATTACK, DEATH, UPKEEP, END_STEP, COMBAT_DMG e CAST. Os outros saem só como `[Trigger]`.
- "Um ou dois ... e/ou ... alvo" corrigido na regra geral (`oneOrTwo` em `scripts/portuguesePolish.ts`) e nas 7 cartas atingidas em `cardsPt.json.gz`.
- Azusa (1★) atacou com ficha 1/1 contra bloqueador bem maior, até com 1 de vida. Pode ser proposital no nível fácil: **não mudar** sem resposta do dono.

## Tarefa 2B: falhas do duelo contra Kangee (FEITA em 30/12/2026, mesma branch)
Teste: `duelReports.test.ts`.
1. **Dano como se não tivesse sido bloqueada**: a pergunta aparece quando a criatura é bloqueada, antes do dano. Fora: Ruxa (criaturas "sem habilidades"), Outmaneuver, Predatory Focus e Gurzigost.
2. **Devorar**: escolha ao entrar, antes dos gatilhos; também artefatos, terrenos e Comidas. Fora: a ficha do Dragon Broodmother e contar Goblins devorados (Voracious Dragon).
3. **Splintering Wind**: botão, ficha com manutenção cumulativa e dano quando ela sai.
4. **Dovin's Veto**: o custo cobrado era o certo. O computador virava as Planícies uma a uma até chegar à Ilha, e isso valia para toda anulação dele. Agora paga só o que precisa. 31 nomes de cartas antigas passaram ao nome da base em português (sem impressão em português, fica o nome da base, às vezes em inglês) e 14 custos do arquivo foram igualados ao oficial.
5. **Texto**: parênteses vazios, dano antes da morte no registro, fichas em português (`scripts/portuguesePolish.ts`, usado também na próxima sincronização).

## Tarefa 3: combo infinito (LIBERADA em 02/01/2027: etapa 1 do `CRONOGRAMA.md`, que manda sobre o texto abaixo)
Está na branch `fix/planeswalker-criatura-e-combo-infinito` (commit 88cc024): `comboWatch.ts`, `ComboAlert.tsx` e o teste `creatureWalkers.test.ts`. Juntar dá conflito em 6 arquivos: `scripts/fuzz-duels.ts` e, em `src/engine`, `abilityScript.ts`, `arenaDuel.ts`, `cardScripts.ts`, `scriptRunner.ts` e `staticText.ts`. A correção do ataque de planeswalkers já existe aqui por outro caminho: manter a daqui e trazer o combo. Usar os testes de lá para ver se falta mais alguma coisa.

## Tarefa 4: ensinar os efeitos que faltam
**Seguir `PRIORIDADES.md`**, que ordena os efeitos pelo uso das cartas: primeiro a parte 1 (efeitos que servem a várias cartas), de cima para baixo, e depois a parte 2 (cartas muito usadas com texto próprio). Ao fim de cada leva, refazer a lista com os comandos que estão no fim dela. Os números abaixo são de antes e servem só de consulta.

`CARTAS-FALTANDO.md` só cobre decks de torneio e Commander. Os boosters trazem qualquer carta, então escolher pela regra que conserta mais cartas de uma vez. Contagem de 30/12 (cartas com a regra faltando / cartas em que só falta isso), aproximada:
- Backup 25/20, Myriad 19/16, Prototype 21/15, Assist 15/14, Reconfigure 21/12, Cumulative upkeep 17/12, Umbra armor 15/12, Cipher 12/12, Specialize 17/11, Sneak 27/10, Emerge 14/10, Banding 13/10.
- Várias cartas, mas com mais de uma coisa faltando: Kicker 43, Mutate 34, Saddle 32, Level up 25, Soulbond 24, Spree 21.

**Feitas em 30/12/2026** (teste `extraCosts.test.ts`): Entwine, Squad, Dredge, Awaken, Encore e Blitz. Aproximações:
- Dragar é perguntado na compra do turno e nas cartas lidas pelo texto; em efeitos de cartas antigas escritas à mão, a compra é a normal.
- Encore com 3 ou mais jogadores: cada cópia tem de atacar, mas o dono escolhe quem.
- O computador não usa Blitz nem faz conta de Encore com antecedência. Blitz com custo que não é só mana (Tenacious Underdog, Sabin) ainda falta.

Myriad não faz nada no 1 contra 1 pela regra oficial. Para as frases comuns: `rules-coverage.ts` e depois `rules-gaps.ts`. Quando o dono relatar uma carta, ela passa na frente.

## Ao terminar
Rodar `npx tsx scripts/sync-pending.ts /tmp/cartas.json` para a página Pendentes acompanhar o motor.
Atualizar este arquivo, o `RETOMAR.md` e `CARTAS-FALTANDO.md`, enviar e dizer ao dono:
1. o nome da branch e o último commit;
2. o que ficou pronto e o que não ficou;
3. quantas cartas dos decks ainda faltam;
4. o que não foi testado.

No PC, ele vai pedir para conferir, juntar na main e atualizar o servidor.
