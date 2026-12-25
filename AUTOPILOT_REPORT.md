# AUTOPILOT_REPORT — ScanForge: Planeswalker's Perim

Revisão e validação completa do projeto concluída com **0 erros** de TypeScript, **0 regras ausentes**, **0 cartas ausentes na campanha** e **12/12 páginas estáticas compiladas**.

---

## Auditoria Geral de Integridade
| Métrica | Valor Verificado |
| --- | --- |
| Cartas locais jogáveis | **107** (`missingRules: 0`) |
| Arquétipos | **200** |
| Regiões do Overworld | **14** |
| NPCs no Mapa | **23** (`Standard: 9`, `Legacy: 5`, `Commander: 4`, `Pauper: 3`, `Modern: 2`) |
| Expansões em `sets.index.json` | **1.070** (1993–2026) |
| Eras do Modo História | **9 Eras · 46 Capítulos** (`missingStoryCards: 0`) |
| Deck exemplo importado (MTGA) | **60 main** (`24` jogáveis no motor) + **15 sideboard** (`0` linhas ignoradas) |
| Banlist EDH / Pauper | **EDH:** 3 violações detectadas (`Black Lotus`, `Mana Crypt`, `Primeval Titan`) · **Pauper:** `Sol Ring` bloqueado |

---

## Principais Sistemas Validados
1. **Design System "Jogo de Navegador"** (`globals.css`, `GameControls.tsx`, `TopNav.tsx`):
   - Superfícies chanfradas em obsidiana e bronze/ouro, botões 3D táteis, HUD metálico com Nível, progresso da campanha (`capítulos/46`), título equipável das 9 Eras, Gold e Scan Shards.
2. **Overworld (`/play` — `OverworldCanvas.tsx`)**:
   - Full-viewport com parallax real na pintura da região, lanterna / fog-of-war dinâmico, feixes de luz volumétricos, anéis topográficos em perspectiva, sinais de Scan com pilar de luz vertical (loot beam) e pulso de éter.
   - Jogador com **retrato real de Planeswalker** (6 avatares selecionáveis: Jace, Chandra, Liliana, Gideon, Nissa, Elspeth) + astrolábio giratório.
   - **NPCs vivos**: patrulham a região, exibem raio de visão/aggro, perseguem ao entrar em alerta (`!`) e disparam modal de **Emboscada** (`Lutar Agora` ou `Fugir -15G`).
3. **Arena & Duelo (`/duel` — `DuelBoard.tsx`, `arenaDuel.ts`, `arenaAutomation.ts`)**:
   - Regras oficiais com Pilha LIFO, **`Resolver Tudo` desligado por padrão**, Bloqueio Manual + **Auto-Bloquear**, **`drag-to-attack`** (mouse e touch com `touch-none`), **4P em janelas `2×2`** ajustadas.
   - Regras reais para `Goblin Guide` (trigger de ataque), `Duress`, `Torch the Tower`, `Bitter Triumph`, `Deadly Precision`, `Springleaf Drum` e shocklands/fastlands (`Blood Crypt`, `Overgrown Tomb`, `Stomping Ground`, `Blooming Marsh`).
   - Tela de **VITÓRIA / DERROTA** com **Ver Últimos Lances**, **Histórico de Duelos** persistente (`duelHistory`, até 20 partidas) e **Copiar Log para IA**.
   - Vitórias premiam **+1 Ticket de Booster Virtual** (`+2` em `4P` / `5★+`).
4. **Coleção & Boosters Virtuais (`/collection`, `/shop`)**:
   - Grimório por Ano → Expansão (**1.070 sets**) com cache sob demanda em **IndexedDB**.
   - **Boosters Virtuais de 15 cartas** (1 Rara/Mítica, 3 Incomuns, 9 Comuns, 1 Terreno, 1 Foil) para qualquer expansão, compráveis com Gold ou **Tickets Grátis**.
   - **Álbum Vivo em IndexedDB** (`collectionAlbum.ts`) registrando todas as cartas puxadas com contador **`Álbum: X/Y`** e selo de foil (`✦`).
5. **Formatos Oficiais & Importação de Deck (`/deckbuilder`)**:
   - **Padrão (Standard)** (travado no Modo História · 20 HP), **Pauper**, **Commander (EDH)**, **Modern**, **Legacy** e **Livre**.
   - Importação/Exportação MTG Arena (`Deck` + `Sideboard` + `Commander`) exibindo jogáveis, referências e sideboard.
6. **Modo História Completo (`/story`)**:
   - **9 Eras / 46 capítulos** (1994–2026): *Antiquities → Weatherlight & Invasão → Novos Planos & A Emenda → Eldrazi & Nova Phyrexia → Era dos Sentinelas → Guerra da Centelha → Marcha das Máquinas → Omenpaths & Reality Fracture (2024–2026) → Fendas Universes Beyond*.
   - Títulos de maestria equipáveis diretamente no mapa da história.
7. **Sistema Global de Movimento, Performance & IA 6★ Ω (`/api/ai-move`, `.env.local`)**:
   - Sistema CSS global (`page-enter`, `modal-pop`, `card-hover-lift` com sheen especular dourado e suporte a `prefers-reduced-motion`).
   - `React.memo` em `RealMtgCard` e `loading="lazy" decoding="async"` nas imagens fora da dobra da Arena, História, Perfil e Overworld.
   - Endpoint `/api/ai-move` (`GET` de status + `POST` de decisão/fala tática) com suporte automático a **Google Gemini** (`GEMINI_API_KEY` / `GEMINI_MODEL`) e **OpenAI** (`OPENAI_API_KEY` / `OPENAI_MODEL`), além de fallback tático local seguro.

---

## Resultado dos Testes & Validação
| Comando | Status |
| --- | --- |
| `npm run typecheck` | PASSOU (0 erros) |
| `npm run test:smoke` | PASSOU (`107 cartas sincronizadas`) |
| `npm run test:arena` | PASSOU |
| `npm run build` | PASSOU (12/12 páginas estáticas · Shared JS `103 kB`) |
