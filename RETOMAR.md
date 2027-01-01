# Retomar o trabalho (pausa em 29/12/2026)

Leia este arquivo inteiro antes de mexer. Responda em português simples e curto. Branch: `feat/engine-abilities`.

## Comece por aqui (30/12/2026, troca de PC)
Prioridade do dono do projeto: fazer o motor do jogo entender mais cartas. Está tudo no GitHub, na branch `feat/engine-abilities`. A main e o servidor receberam tudo até o commit 150ed9e em 30/12/2026.
1. `git status`. Se houver mudança local, olhar antes e não apagar nada. Depois: `git fetch`, `git switch feat/engine-abilities`, `git pull --ff-only`, `npm install`.
2. Baixar do Scryfall o arquivo em lote "Oracle Cards" para fora do projeto.
3. Conferir o ponto de partida: `SAVE=<decks.json> npx tsx scripts/card-gaps.ts <oracle-cards.json> CARTAS-FALTANDO.md`. O `SAVE` guarda só as cartas dos decks, um arquivo pequeno para as simulações.
4. Seguir `CARTAS-FALTANDO.md` de cima para baixo, uma mecânica por vez. `npx tsx scripts/read-card.ts <cartas.json> "Nome"` mostra o que o motor entendeu de uma carta.
5. Para cada carta: o efeito, o teste em `src/engine/__tests__/tableRules.test.ts` (com a carta real em `helpers/tableCards.json`) e os testes todos. No fim da leva: gerar a lista de novo, simular, montar o site e olhar no navegador (PC e celular).
6. Pedir autorização antes de cada publicação: git, main e servidor.

Todos os testes e o `tsc`: `npm test` (cerca de 1 minuto; `node scripts/test-all.mjs tableRules` roda só um). Não rodar junto com o build.

Onde o motor lê as cartas: `abilityScript.ts` (texto em inglês vira passos), `cardScripts.ts` (gatilhos e palavras-chave), `scriptRunner.ts` (executa), `staticText.ts` e `statics.ts` (efeitos contínuos), `tableRules.ts` (regras para a mesa toda), `abilityScriptText.ts` (texto em português) e `unplayedText.ts` (o aviso do que não funciona).

## Trabalho pela nuvem (celular)
As tarefas atuais e as regras da nuvem estão em `RETOMAR-CELULAR.md`. Um lado por vez: não trabalhar na nuvem e no PC ao mesmo tempo.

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
Medida: das 1.273 cartas dos decks de torneio e Commander, as que têm alguma linha sem funcionar caíram de 451 para 320.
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

## Motor mais completo (30/12/2026, segunda leva)
Medida: das 33.443 cartas válidas do Magic, as que funcionam por inteiro subiram de 52,4% para 60,7%. Nos decks, as cartas com lacuna caíram de 320 para 199 (84,4% completas).
- **Gideon, Aliado de Zendikar**: o +1 funciona e ele ataca. No turno em que entra ele não ataca (enjoo de invocação); do turno seguinte em diante, sim.
- **Cartas de duas metades ou dois lados**: divididas, Fundir, dupla face com escolha, Agraciar, Predizer. **Viradas para baixo**: Metamorfose, Disfarce, Manifestar. O rival só vê o verso.
- **Jogar de outras zonas** (`zonePlay.ts`), **prevenir dano** (`prevention.ts`), **habilidades dadas a outras cartas** (`grants.ts`), Milagre, Harmonizar, Embalsamar, Eminência, dia e noite, Presente (Gift).
- Opções das mágicas modais agora aparecem em português.
- Testes com cartas reais: `commonPhrases`, `keywordRules`, `lateKeywords`, `faceDown`, `cardFaces`, `grantedAbilities`, `zonePlay`, `prevention`.
- `scripts/rules-coverage.ts` mede todas as cartas; `scripts/rules-gaps.ts` mostra as frases que mais faltam.
- Aproximações: o jogador escolhido e quem recebe o Presente saem sozinhos (só importa com 3 ou mais jogadores); "qualquer jogador pode ativar" vale só para o dono; as condições sobre cartas preditas não são lidas.

## Só carta completa chega ao jogador (30/12/2026)
`isCardComplete` (`src/engine/cardIntake.ts`) decide toda carta nova e os decks dos rivais. Todo caminho novo que entregue carta deve usar essa regra; na carreira, `getCareerNewCardPool`. `getCareerCardPool` continua valendo para o que o jogador já tem. Depois de ensinar cartas novas, refazer o total do álbum no PC: `npx tsx scripts/sync-album-totals.ts`.

## Página Pendentes (30/12/2026)
`/pending`, no menu: as cartas com efeito que falta, com cada linha marcada (funciona ou não), busca pelos dois nomes e filtro pelo que falta. A lista é `src/data/pendingCards.json.gz`, feita por `npx tsx scripts/sync-pending.ts <cartas.json>` com o mesmo leitor do aviso da carta. **Rodar de novo sempre que o motor aprender algo**; `pendingCards.test.ts` acusa lista velha nas cartas dos testes.

**Leitor antigo aposentado para cartas baixadas (30/12/2026).** `classifyCardSupport` barrava 1.016 cartas que a mesa joga por inteiro. `isCardComplete` agora usa só `getUnplayedText`; o leitor antigo ficou para as cartas escritas à mão. As 726 mágicas foram conjuradas numa mesa de teste (716 agiram, 10 só não tinham alvo) e as permanentes foram conferidas por família (`releasedCards.test.ts`). A conferência achou e corrigiu: "o poder daquele card" media a carta errada; regra de exílio larga demais (Liesa se exilava, Kumano's Pupils não fazia nada); gatilho de dano sumia no golpe fatal; desconto de equipar ignorava o alvo; o aviso calava linhas juntadas (Wormfang Turtle, Gurmag Drowner).

## Salas (30/12/2026)
Cada porta é uma versão da carta (`~r1` esquerda, `~r2` direita, `~r3` as duas, `~r0` nenhuma; ver `roomId` em `cardFaces.ts`): só o texto atrás de porta aberta existe no campo. A mão oferece as duas portas, `arenaUnlockRoom` cobra a outra (terrenos pagam sozinhos) e o evento `UNLOCKED` dispara "quando destrancar esta porta" e "destrancar totalmente uma Sala" (Fantasmagórico). O computador abre portas antes de atacar. 20 das 30 Salas completas; teste em `rooms.test.ts`.
Faltam: Cramped Vents, Smoky Lounge, Crude Abattoir, Walk-In Closet, Charred Foyer, Dazzling Theater, Secret Arcade, Solitary Study, Polluted Cistern e Dollmaker's Shop (cada uma por um efeito próprio, listado em Pendentes).

## Cartas pendentes dos decks (30/12/2026)
De 194 para 161 (89 cartas no total). Peças novas em `abilityScript.ts`/`scriptRunner.ts`: marcador de finalidade (`DIES_TO_EXILE` com `always`), `BLIGHT`, mana em combinação de duas cores (`pair`), exilar e conjurar só se for do tipo (`IMPULSE.filter`), "atacou com N criaturas", cópia com nome próprio (`ownName`), fichas que só bloqueiam voadoras. Em `tableRules.ts`: `UNTAP_TOO` (Seedborn Muse) e `ENTERS_MORE` (Grumgully). Teste em `deckCards.test.ts`.
Corrigido junto: "torna-se cópia dele" copiava a si mesma (Renegade Doppelganger); Dimir Doppelganger voltou a pendente por isso.
As 161 que restam são quase todas de efeito único. Grupos com mais de uma: cada oponente pode (Fandaniel, Braids, Kwain, os dois Tempt), mana vermelha que não some (Electro, Ashling, Ozai, The Last Agni Kai), dano em excesso (Rith, The Last Agni Kai), Encantar oponente (Archnemesis, Tenuous Truce), ganhar habilidades de outra carta (Drana, Steward, Quicksilver, Snoop).

## O que falta
- A lista completa, com o trecho que falta em cada carta, está em `CARTAS-FALTANDO.md`.
- Mais jogadas ainda com lacuna: Emrakul (Promised End), Superior Spider-Man, Devourer of Destiny (mão inicial), Animate Dead, Moraug, Tamiyo (Field Researcher), Conduit of Worlds, iniciativa, Mox Diamond, Cabal Therapy, Unir (Splice), Vínculo de alma (Soulbond), Velocidade.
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

## Prioridades, primeira leva (30/12/2026)
Teste `priorities.test.ts`. Peças novas:
- **Fichas**: regra `TOKENS` em `tableRules.ts` (dobrar, trocar, somar uma, somar uma por ficha), aplicada por `applyTokenRules`; `arenaTokenMultiplier` agora olha o tipo da ficha.
- **Velocidade**: `seat.speed`, `speedOf`. `spellOutSpeed` reescreve "Max speed — X" por extenso, e cada leitor lê como condição. Regra da mesa com condição própria: mapa `WHEN`.
- **Encantar jogador**: `perm.chosenSeat` com `onPlayer`; eventos com `cursed` só valem para esse jogador; filtro `controller: 'CHOSEN'`.
- **Compras**: regra `DRAWS` (dobrar, roubar, virar Tesouro). **Entrar pagando**: `ENTRY_TOLL`. **Armadura de umbra**: `umbraOn`. **Transmutar**: `ZONE_KEYWORDS`. **Miríade**: `combat.aside`.
- **Cartas**: Animate Dead, Conduit of Worlds, Moraug, Ashaya, Banner of Kinship, Birgi, Braids, Gemstone Caverns e Incubation Druid. Reflecting Pool e parecidas agora só dão as cores que os terrenos da mesa fazem.

## Brackets do Commander no modo carreira (31/12/2026, branch `feat/brackets-carreira`)
- Regra seguida: a atualização oficial de 14/12/2026 (magic.wizards.com, "Commander Brackets Beta Update"). Nomes de agora: 1 Exhibition, 2 Battlecruiser, 3 Clash, 4 High-Power, 5 Unlimited.
- Limites e listas: `src/data/commanderBrackets.json` e `src/engine/commanderBrackets.ts`. O deck do rival nasce em `src/engine/career/careerTableDeck.ts`; o jeito de jogar por nível fica em `src/engine/arenaAutomation.ts`.
- Cartas só do rival: `src/data/cards.brackets.json`. Não aparecem no mercado, na coleção nem na busca até o jogador tirar uma num booster. Só entra carta que o motor lê por completo.
- Quando o motor aprender efeitos novos, rodar `npx tsx scripts/sync-game-changers.ts` (precisa de acesso ao Scryfall). Faltam 14 dos 59 Game Changers: Drannith Magistrate, Humility, Gifts Ungiven, Intuition, Narset Parter of Veils, Thassa's Oracle, Ad Nauseam, Demonic Consultation, Necropotence, Opposition Agent, Tainted Pact, Tergrid, Sylvan Primordial e Lion's Eye Diamond.
- Medido em simulação: 5 contra 1, 89%; 5 contra 3, 57%; 4 contra 2, 55%; 4 contra 3, cerca de 52%; 3 contra 2, 54%; 2 contra 1, 71%. A ordem está certa, mas os vizinhos ainda são próximos.
- Combo de duas cartas não é procurado na leitura do deck. Fora do Commander, a tela mostra o nível do rival, porque Bracket só existe no Commander.

## Torneios da carreira (31/12/2026, branch `feat/carreira-torneios`)
- Escada: Bairro, Cidade, Regional, Nacional e Mundial. Todos contra todos, 3 pontos por vitória; os 4 primeiros passam e disputam semifinal e final em melhor de três.
- Tudo num arquivo: `src/engine/career/careerTour.ts` (campos, prêmios, inscrição, nível e força por campeonato em `CAREER_TOUR_STAGES`). Tela em `src/components/career/CareerTour.tsx`. Teste: `careerTour.test.ts`.
- O save guarda só os resultados do jogador (`save.tour`); os dos outros saem da semente. Mudar a ordem dos rivais ou os decks muda a tabela de campeonatos em andamento.
- Os prêmios de colocação chegam por mensagem. O bônus de Gold e a mítica garantida usam os mesmos bônus guardados da Torre.
- Sem ser campeão, o Mundial se repete. Com o título, o circuito recomeça no Bairro com rivais mais fortes.
- A partir da Cidade os rivais têm vida extra (3, 7, 10 e 14; mais 2 na semifinal e 4 na final; o dobro no Commander), porque deck e nível já batem no teto do formato.
- Medido com o deck inicial jogado pelo computador no nível 5 (150 a 300 jogos por campeonato, Standard e Modern): vence 64%, 55%, 43%, 46% e 36%.

## Decks de Commander e até cinco decks na carreira (31/12/2026, branch `feat/decks-commander`)
- **Cinco decks oficiais** para começar uma carreira de Commander: `src/engine/career/careerPrecons.ts` e `src/data/careerPrecons.json`, feito por `npx tsx scripts/sync-precons.ts <cartas.json>` (listas do mtgjson.com). As cartas que o motor ainda não lê por completo são trocadas por reservas do mesmo estilo na hora de criar a carreira. Quando o motor aprender mais, rodar o script de novo: as cartas oficiais voltam sozinhas.
- Trocadas hoje: nenhuma. O motor aprendeu as 73 cartas que faltavam (branch `feat/decks-originais`, teste `preconOriginals.test.ts`). Carreiras já criadas ficam com o deck que tinham.
- Medido contra o torneio do Bairro, jogado pelo computador, com as listas oficiais (27 a 84 duelos cada, 45 s): Keen 71%, Lorehold 61%, Quandrix 56%, Dance 34%, Multiverse 30%. O computador não joga bem os dois decks de cinco cores.
- Aproximações: "duas manas em qualquer combinação" (Smokebraider, Flamebraider, Selvala) dá tudo de uma cor só; Quintorius, Horde of Notions e Impulsivity conjuram na hora, não "neste turno"; Horde of Notions não joga terrenos; a ordem do fundo em Cream of the Crop é fixa; no fim do turno contra o computador, o alvo dos gatilhos do jogador é escolhido sozinho.
- **Até cinco decks**: `src/engine/career/careerDecks.ts`, tela em `src/components/career/CareerDeckBar.tsx`. `save.deck` continua sendo o deck que joga; os outros ficam em `save.otherDecks`. A mesma cópia pode estar em vários decks, e carta usada em qualquer deck não é vendida.
- Testes: `careerPrecons.test.ts` e `careerDecks.test.ts`.
