# Cronograma: cartas mais jogadas primeiro

Feito em 02/01/2027. Manda na ordem do trabalho; o `PRIORIDADES.md` volta a valer na etapa 5.

**De onde vem a ordem:** posição de uso no EDHREC (Commander) e presença nos decks de torneio e Commander do projeto. O EDHREC só mede Commander; Standard, Modern e Pauper entram pelos decks.

**De onde vêm as datas:** 2 lotes por dia, que foi o ritmo de 02/01, com 10 cartas por lote. É estimativa: estas cartas têm texto próprio e podem demorar mais que efeitos repetidos. Se atrasar, mude a data, não a ordem.

| Etapa | O quê | Cartas | Lotes | Datas | Pronto quando |
|---|---|---|---|---|---|
| 1 | Combo infinito não trava o jogo | - | 2 | 03/01 a 03/01 | simulação sem partida travada |
| 2 | As 1.000 mais jogadas do Commander | 56 | 6 | 04/01 a 06/01 | as 1.000 mais jogadas completas |
| 3 | Resto dos decks de torneio e Commander | 122 | 13 | 07/01 a 13/01 | decks completos, menos Emrakul |
| 4 | Da 1.001ª à 2.000ª mais jogada | 234 | 24 | 14/01 a 25/01 | as 2.000 mais jogadas completas |
| 5 | Da 2.001ª à 5.000ª, pelo `PRIORIDADES.md` | 1069 | sem número | depois | revisar o cronograma aqui |
| 6 | O resto, só quando alguém pedir ou sair em booster | 10459 | sem número | sem data | sem meta |

Emrakul, the Promised End fica fora, como já estava combinado.

## Regras de todo lote
- As do `GEMINI.md`: texto oficial, carta real no teste, caso em que o efeito não acontece, e o rival sabendo usar.
- Rodar `npm test`, `compara` e 30 partidas em COMMANDER_4. Partida travada impede o envio.
- Se um efeito do lote serve a outras cartas, fazer o efeito geral, não a carta.
- Marcar [x] aqui ao terminar.

## Etapa 1: combo infinito
**O problema:** na semente 6 de COMMANDER_4, o Alarme de Intrusos desvira tudo a cada ficha criada e o turno do rival passa de 20 segundos. Já existia antes dos lotes do Gemini.

**O que já existe:** `comboWatch.ts`, `ComboAlert.tsx` e testes na branch `fix/planeswalker-criatura-e-combo-infinito` (commit 88cc024). Trazer só o combo; não juntar a branch inteira, porque dá conflito em 6 arquivos e a parte dos planeswalkers já foi resolvida aqui.

**O que mudar nela:** lá o combo encerra a partida a favor de quem montou. Pela regra oficial não é assim:

- [ ] **Repetição opcional** (alguém escolhe ativar de novo): o jogador diz quantas vezes repete, e o jogo aplica de uma vez. O combo só vence se o resultado vencer.
- [ ] **Repetição obrigatória sem saída** (ninguém pode parar): a partida empata.
- [ ] **Repetição obrigatória que muda algo até acabar** (vida, grimório): segue até alguém perder.
- [ ] **Rival:** repete só até ganhar ou até a repetição não trazer mais nada, e então segue o turno.
- [ ] **Trava de segurança:** limite de passos e de tempo por turno. Ao bater nele, para a repetição, avisa na tela e o jogo continua. Nunca congela.
- [ ] Turno longo sem repetição não conta como combo.
- [ ] Funciona contra o rival, em mesa de 4 e contra outro jogador.

**Testes com carta real:** Krenko, Mob Boss + Intruder Alarm (opcional), três Oblivion Ring (obrigatório), Exquisite Blood + Sanguine Bond (acaba sozinho) e um turno longo comum (não avisa).

**Pronto quando:** semente 6 termina, 100 partidas em COMMANDER_4 sem trava e nenhum turno acima de 5 segundos.

## Etapa 2: as 1.000 mais jogadas (56)

**Lote 1**

- [ ] Idol of Oblivion
- [ ] Sylvan Library
- [ ] Spark Double
- [ ] Goldspan Dragon
- [ ] Dauthi Voidwalker
- [ ] Mystic Forge
- [ ] Thassa's Oracle
- [ ] Maskwood Nexus
- [ ] Veil of Summer
- [ ] Necropotence

**Lote 2**

- [ ] Wishclaw Talisman
- [ ] Valakut Awakening // Valakut Stoneforge
- [ ] Return the Favor
- [ ] Mindbreak Trap
- [ ] Second Harvest
- [ ] Talon Gates of Madara
- [ ] Nesting Grounds
- [ ] Saw in Half
- [ ] Tibalt's Trickery
- [ ] Hydroelectric Specimen // Hydroelectric Laboratory

**Lote 3**

- [ ] Opposition Agent
- [ ] Trouble in Pairs
- [ ] Strionic Resonator
- [ ] Torment of Hailfire
- [ ] Plaguecrafter
- [ ] Trailblazer's Boots
- [ ] Midnight Clock
- [ ] Springheart Nantuko
- [ ] Sphere of Safety
- [ ] Lion's Eye Diamond

**Lote 4**

- [ ] The Soul Stone
- [ ] Collective Resistance
- [ ] Imprisoned in the Moon
- [ ] Kaya's Ghostform
- [ ] Isochron Scepter
- [ ] Urza, Lord High Artificer
- [ ] Drannith Magistrate
- [ ] Ripples of Potential
- [ ] Mizzix's Mastery
- [ ] Monument to Endurance

**Lote 5**

- [ ] Gyre Sage
- [ ] Loot, Exuberant Explorer
- [ ] Scrap Trawler
- [ ] Tainted Pact
- [ ] Metallic Mimic
- [ ] Grim Hireling
- [ ] Sword of Hearth and Home
- [ ] Throne of Eldraine
- [ ] Demonic Consultation
- [ ] Archway of Innovation

**Lote 6**

- [ ] Excalibur, Sword of Eden
- [ ] Restoration Magic
- [ ] Ojer Taq, Deepest Foundation // Temple of Civilization
- [ ] Chain of Vapor
- [ ] Mechanized Production
- [ ] Inspiring Statuary

## Etapa 3: resto dos decks (122)
Primeiro as que aparecem em mais decks, depois por uso.

**Lote 1**

- [ ] Tamiyo, Field Researcher
- [ ] Superior Spider-Man
- [ ] Devourer of Destiny
- [ ] Skrelv, Defector Mite
- [ ] Crackle with Power
- [ ] Tekuthal, Inquiry Dominus
- [ ] Electro, Assaulting Battery
- [ ] The Black Gate
- [ ] Secret Tunnel
- [ ] Mount Doom

**Lote 2**

- [ ] Vraska, Betrayal's Sting
- [ ] Vorinclex, Monstrous Raider
- [ ] Valgavoth, Terror Eater
- [ ] Palantír of Orthanc
- [ ] Valakut Exploration
- [ ] Ugin, Eye of the Storms
- [ ] Sting, the Glinting Dagger
- [ ] Morophon, the Boundless
- [ ] Teval's Judgment
- [ ] Twinning Staff

**Lote 3**

- [ ] Twenty-Toed Toad
- [ ] Grenzo, Havoc Raiser
- [ ] The Skullspore Nexus
- [ ] Firemane Commando
- [ ] Wedding Ring
- [ ] Jarad, Golgari Lich Lord
- [ ] Shigeki, Jukai Visionary
- [ ] The Last Agni Kai
- [ ] Hellkite Courser
- [ ] Improvisation Capstone

**Lote 4**

- [ ] Walk-In Closet // Forgotten Cellar
- [ ] Drana and Linvala
- [ ] Mycosynth Lattice
- [ ] Kwain, Itinerant Meddler
- [ ] Selvala, Explorer Returned
- [ ] Minas Morgul, Dark Fortress
- [ ] Dracogenesis
- [ ] Teferi, Master of Time
- [ ] Tandem Lookout
- [ ] Karn, the Great Creator

**Lote 5**

- [ ] Firebender Ascension
- [ ] Ringsight
- [ ] Runic Armasaur
- [ ] Gisela, the Broken Blade
- [ ] Worldsoul's Rage
- [ ] Witch-king of Angmar
- [ ] Emet-Selch of the Third Seat
- [ ] Herald of War
- [ ] Angel of Destiny
- [ ] Defend the Rider

**Lote 6**

- [ ] Fandaniel, Telophoroi Ascian
- [ ] Toph, the First Metalbender
- [ ] Gluntch, the Bestower
- [ ] Tiamat
- [ ] Tenuous Truce
- [ ] Conspicuous Snoop
- [ ] Bumi, Unleashed
- [ ] Goblin Recruiter
- [ ] Lord of the Void
- [ ] River Kelpie

**Lote 7**

- [ ] Folk Hero
- [ ] Lord of the Nazgûl
- [ ] Master of Cruelties
- [ ] Ozai, the Phoenix King
- [ ] Wall of Roots
- [ ] Clavileño, First of the Blessed
- [ ] The Book of Exalted Deeds
- [ ] Papalymo Totolymo
- [ ] Raid Bombardment
- [ ] Angel of Serenity

**Lote 8**

- [ ] Champions of the Perfect
- [ ] Edgar, Charmed Groom // Edgar Markov's Coffin
- [ ] Phyresis Outbreak
- [ ] Communal Brewing
- [ ] Evendo Brushrazer
- [ ] Illusionist's Gambit
- [ ] Hunting Velociraptor
- [ ] Afterlife from the Loam
- [ ] Bronzebeak Foragers
- [ ] Norn's Decree

**Lote 9**

- [ ] Call the Spirit Dragons
- [ ] New Blood
- [ ] Esper Origins // Summon: Esper Maduin
- [ ] Sauron's Ransom
- [ ] Angel of Jubilation
- [ ] Angelic Arbiter
- [ ] Rith, Liberated Primeval
- [ ] Moria Scavenger
- [ ] Grishnákh, Brash Instigator
- [ ] Entreat the Angels

**Lote 10**

- [ ] Emperor of Bones
- [ ] Summons of Saruman
- [ ] G'raha Tia, Scion Reborn
- [ ] Serra the Benevolent
- [ ] Sauron, the Necromancer
- [ ] Ixhel, Scion of Atraxa
- [ ] Scion of the Ur-Dragon
- [ ] Earthshape
- [ ] Surrak, Elusive Hunter
- [ ] Kaalia, Zenith Seeker

**Lote 11**

- [ ] Azula, Cunning Usurper
- [ ] Welcome the Dead
- [ ] Analyze the Pollen
- [ ] Kotis, Sibsig Champion
- [ ] The Great Goblin
- [ ] Quicksilver Elemental
- [ ] Great Hall of the Biblioplex
- [ ] Wastescape Battlemage
- [ ] Steward of the Harvest
- [ ] Pawpatch Recruit

**Lote 12**

- [ ] From the Rubble
- [ ] Secret Identity
- [ ] Archnemesis
- [ ] Riftstone Portal
- [ ] Oblivious Bookworm
- [ ] Avatar of Burgeoning Echoes
- [ ] Murktide Regent
- [ ] Cabal Therapy
- [ ] Seasoned Cryomancer
- [ ] Avenging Hunter

**Lote 13**

- [ ] Steamcore Scholar
- [ ] Captain James T. Kirk

## Etapa 4: da 1.001ª à 2.000ª (234)

**Lote 1**

- [ ] Necromancy
- [ ] Narset, Parter of Veils
- [ ] Combat Celebrant
- [ ] Kardur, Doomscourge
- [ ] Dusk // Dawn
- [ ] Training Grounds
- [ ] Kodama of the East Tree
- [ ] Combustible Gearhulk
- [ ] Omniscience
- [ ] Sakashima of a Thousand Faces

**Lote 2**

- [ ] K'rrik, Son of Yawgmoth
- [ ] Noxious Gearhulk
- [ ] Spellskite
- [ ] Portal to Phyrexia
- [ ] The Darkness Crystal
- [ ] Jhoira's Familiar
- [ ] Chatterfang, Squirrel General
- [ ] Ram Through
- [ ] Marvin, Murderous Mimic
- [ ] Not Dead After All

**Lote 3**

- [ ] Ugin, the Ineffable
- [ ] Summon: Bahamut
- [ ] Shalai, Voice of Plenty
- [ ] Great Train Heist
- [ ] Well of Lost Dreams
- [ ] Plumb the Forbidden
- [ ] Sephiroth, Fabled SOLDIER // Sephiroth, One-Winged Angel
- [ ] Recruiter of the Guard
- [ ] Spymaster's Vault
- [ ] Silent Arbiter

**Lote 4**

- [ ] Soul Shatter
- [ ] Homeward Path
- [ ] Painful Quandary
- [ ] Kambal, Profiteering Mayor
- [ ] Ezuri's Predation
- [ ] Neheb, the Eternal
- [ ] Arachnogenesis
- [ ] Siren Stormtamer
- [ ] Archfiend of Ifnir
- [ ] Full Throttle

**Lote 5**

- [ ] Wheel of Misfortune
- [ ] Twinflame
- [ ] Coveted Jewel
- [ ] Liberator, Urza's Battlethopter
- [ ] Scourge of the Throne
- [ ] Valakut, the Molten Pinnacle
- [ ] Waste Not
- [ ] Chromatic Orrery
- [ ] Peer into the Abyss
- [ ] Past in Flames

**Lote 6**

- [ ] Conqueror's Flail
- [ ] Jadar, Ghoulcaller of Nephalia
- [ ] Rosie Cotton of South Lane
- [ ] Aven Mindcensor
- [ ] Alexios, Deimos of Kosmos
- [ ] Flare of Malice
- [ ] Persist
- [ ] Wandering Archaic // Explore the Vastlands
- [ ] Scroll Rack
- [ ] Mikaeus, the Unhallowed

**Lote 7**

- [ ] Awaken the Woods
- [ ] Ad Nauseam
- [ ] Staff of Compleation
- [ ] Pollywog Prodigy
- [ ] Baral, Chief of Compliance
- [ ] Giver of Runes
- [ ] Genesis Wave
- [ ] All Will Be One
- [ ] Cavern-Hoard Dragon
- [ ] Priest of Forgotten Gods

**Lote 8**

- [ ] Glissa Sunslayer
- [ ] Avatar's Wrath
- [ ] Agatha's Soul Cauldron
- [ ] Chandra, Torch of Defiance
- [ ] Crawlspace
- [ ] Carpet of Flowers
- [ ] Wave Goodbye
- [ ] Thousand-Year Storm
- [ ] Adagia, Windswept Bastion
- [ ] No Mercy

**Lote 9**

- [ ] Rings of Brighthearth
- [ ] Forensic Gadgeteer
- [ ] Lae'zel, Vlaakith's Champion
- [ ] Echoes of Eternity
- [ ] Cloud, Midgar Mercenary
- [ ] Shatterskull Smashing // Shatterskull, the Hammer Pass
- [ ] Delayed Blast Fireball
- [ ] Silent Hallcreeper
- [ ] Gifts Ungiven
- [ ] Drown in the Loch

**Lote 10**

- [ ] Dark Deal
- [ ] Arid Archway
- [ ] Comet Storm
- [ ] Deadeye Navigator
- [ ] Rain of Riches
- [ ] Eldrazi Monument
- [ ] Baleful Mastery
- [ ] Resourceful Defense
- [ ] Mantle of the Ancients
- [ ] Chameleon, Master of Disguise

**Lote 11**

- [ ] Elixir of Immortality
- [ ] Odric, Lunarch Marshal
- [ ] Caduceus, Staff of Hermes
- [ ] Rebuff the Wicked
- [ ] Koma, Cosmos Serpent
- [ ] Treasure Nabber
- [ ] Gratuitous Violence
- [ ] Artist's Talent
- [ ] Twitching Doll
- [ ] Null Elemental Blast

**Lote 12**

- [ ] In Garruk's Wake
- [ ] Fell the Mighty
- [ ] Ojer Axonil, Deepest Might // Temple of Power
- [ ] Heliod's Intervention
- [ ] It That Betrays
- [ ] Ulamog, the Defiler
- [ ] Planar Genesis
- [ ] Codsworth, Handy Helper
- [ ] Patriarch's Bidding
- [ ] Ugin, the Spirit Dragon

**Lote 13**

- [ ] Kozilek, the Great Distortion
- [ ] Dour Port-Mage
- [ ] Eerie Ultimatum
- [ ] Eldrazi Conscription
- [ ] Malcolm, Alluring Scoundrel
- [ ] Unstoppable Slasher
- [ ] Orim's Chant
- [ ] Tergrid, God of Fright // Tergrid's Lantern
- [ ] Case of the Locked Hothouse
- [ ] Goblin Welder

**Lote 14**

- [ ] Feldon of the Third Path
- [ ] Parting Gust
- [ ] Uro, Titan of Nature's Wrath
- [ ] Cultivator Colossus
- [ ] Consuming Aberration
- [ ] March of Swirling Mist
- [ ] Death Baron
- [ ] Unmarked Grave
- [ ] Desynchronization
- [ ] Smuggler's Share

**Lote 15**

- [ ] Brass's Tunnel-Grinder // Tecutlan, the Searing Rift
- [ ] Alesha, Who Laughs at Fate
- [ ] Urza's Ruinous Blast
- [ ] Wild-Magic Sorcerer
- [ ] Void Winnower
- [ ] Lively Dirge
- [ ] Woe Strider
- [ ] Metalwork Colossus
- [ ] Chainer, Nightmare Adept
- [ ] Illusionist's Bracers

**Lote 16**

- [ ] Oversold Cemetery
- [ ] Run Away Together
- [ ] Knuckles the Echidna
- [ ] Replicating Ring
- [ ] Allosaurus Shepherd
- [ ] Call the Coppercoats
- [ ] Jin-Gitaxias, Core Augur
- [ ] Runaway Steam-Kin
- [ ] Gwenna, Eyes of Gaea
- [ ] Praetor's Grasp

**Lote 17**

- [ ] Defiler of Vigor
- [ ] Massacre Girl, Known Killer
- [ ] Thran Power Suit
- [ ] Fathom Mage
- [ ] Sword of Truth and Justice
- [ ] Commandeer
- [ ] Soulherder
- [ ] Traverse the Outlands
- [ ] Mirror Box
- [ ] Proft's Eidetic Memory

**Lote 18**

- [ ] Ardenn, Intrepid Archaeologist
- [ ] Blood Money
- [ ] Hoarding Broodlord
- [ ] Ilysian Caryatid
- [ ] Druid Class
- [ ] Flame of Anor
- [ ] The Aetherspark
- [ ] Winds of Rath
- [ ] Moonsilver Key
- [ ] Call Forth the Tempest

**Lote 19**

- [ ] Charming Prince
- [ ] Anticausal Vestige
- [ ] Overlord of the Hauntwoods
- [ ] Hit the Mother Lode
- [ ] Delina, Wild Mage
- [ ] Scheming Symmetry
- [ ] Seize the Spotlight
- [ ] Lithoform Engine
- [ ] Gift of the Viper
- [ ] Gala Greeters

**Lote 20**

- [ ] Ancient Brass Dragon
- [ ] Tezzeret the Seeker
- [ ] Season of Gathering
- [ ] Brave the Sands
- [ ] Aurelia, the Law Above
- [ ] The Eternal Wanderer
- [ ] Talion, the Kindly Lord
- [ ] Timely Ward
- [ ] Circuitous Route
- [ ] Massacre Girl

**Lote 21**

- [ ] Tree of Perdition
- [ ] Breena, the Demagogue
- [ ] Song of the Dryads
- [ ] Gift of Immortality
- [ ] Summon: Fenrir
- [ ] Patrolling Peacemaker
- [ ] Bennie Bracks, Zoologist
- [ ] Winds of Abandon
- [ ] Matzalantli, the Great Door // The Core
- [ ] Angel's Grace

**Lote 22**

- [ ] Halo Fountain
- [ ] Arwen, Weaver of Hope
- [ ] Lion Sash
- [ ] Sage's Reverie
- [ ] Phyrexian Obliterator
- [ ] Taunt from the Rampart
- [ ] Defense Grid
- [ ] Kazuul, Tyrant of the Cliffs
- [ ] Norn's Annex
- [ ] Teferi's Puzzle Box

**Lote 23**

- [ ] Archetype of Imagination
- [ ] As Foretold
- [ ] Multani, Yavimaya's Avatar
- [ ] Gix, Yawgmoth Praetor
- [ ] Aven Interrupter
- [ ] Mutational Advantage
- [ ] Hostage Taker
- [ ] Sunbird's Invocation
- [ ] Venser, Shaper Savant
- [ ] Ainok Strike Leader

**Lote 24**

- [ ] Port Razer
- [ ] The Council of Four
- [ ] Urabrask // The Great Work
- [ ] Maha, Its Feathers Night
