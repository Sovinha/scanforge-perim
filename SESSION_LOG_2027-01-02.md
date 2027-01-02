# Session Log — 02/01/2027 (Antigravity)

Resumo completo das alterações realizadas, validadas e publicadas em produção (`main` + VPS `/var/www/scanforge-perim`) nesta sessão.

## 1. Infraestrutura, Git & Acesso VPS
- Sincronizado repositório local com `origin/main` (127 commits anteriores incorporados via fast-forward; edições locais antigas de 26/12 preservadas em `stash@{0}`).
- Removida pasta acidental `~/` da raiz do workspace.
- Configurado alias SSH `vps` em `~/.ssh/config` (`143.95.215.217:22022`, chave dedicada) para deploy automatizado via PowerShell.

## 2. Gameplay Mobile & PC — Estilo MTG Arena (`2e878bc`, `4aee9a7`, `0827605`, `3c57479`)
- **Mão e interações táteis (`DuelBoard.tsx`, `CombatStageFx.tsx`, `ChoiceDialog.tsx`, `HandPlaySheet.tsx`, `globals.css`):**
  - Mão expansível em 2 estados, deslize horizontal de dedo (scrub), arraste para cima para jogar carta com destaques de alvos válidos ao vivo e rótulo acima da carta.
  - Barra de ação fixa na zona do polegar (CTA primário sempre no canto inferior direito sem salto de layout).
  - Painel rápido da mão reposicionado na divisa central do board (`top-[44dvh]` em retrato / `top-2` em paisagem) sem tampar as cartas da mão.
  - Arrastar para bloquear com seta SVG azul ao vivo, arrastar para atacar Planeswalkers, seleção agrupada de criaturas e alvo direto nos orbes de vida.
  - `ChoiceDialog` acelerado (toque único para Scry/Surveil, botões em massa, confirmação por toque duplo, busca/filtro para 8+ cartas).
- **HUD Commander, Combate e Qualidade de Vida:**
  - HUD inteligente de Commander 4 jogadores com foco automático e placar de **Dano de Comandante (`21`)** no duelo solo e no PvP online (`PvpTable.tsx`).
  - Prévia ao vivo de dano de combate e indicador de letal, **Desfazer Mana** (`↩` / `Z`), alternância de Tela Cheia e SFX sintetizado mais rico (`src/engine/sfx.ts`).
  - Paridade mobile e efeitos visuais portados para o **PvP Online** (`src/components/pvp/PvpTable.tsx`).

## 3. Visual do Board — "Board Vivo", Foil Premium e Borda de Lendárias (`fe56c24`, `6dddc94`, `e2d78bc`)
- **Board Vivo (`ArenaPermanentTile.tsx`, `manaFx.ts`, `useBattlefieldMotion.ts`, `PlaymatBackdrop.tsx`, `haptics.ts`):**
  - Levitação + sombra para criaturas com Voar, redemoinho de enjoo de invocação, auras de Toque Mortífero e Indestrutível/Escudo, orbes de mana voando dos terrenos virados, golpe/faísca de combate + raio de Atropelar, impacto pesado de criaturas grandes, setas de energia animadas, divisa central reativa, clima por bioma, vinheta de vida crítica (`<=5`), faixa de fases em retrato e vibração tátil com opção nas configurações.
- **Foil Premium aprimorado (`globals.css`, `ArenaPermanentTile.tsx`):**
  - Refração prismática sutil mascarada nas bordas (mantendo a arte central nítida e sem aspecto leitoso) + reflexo especular diagonal suave + aro metálico interno em Comandantes, Planeswalkers, Míticas/Relíquias e Carta Assinatura (`★`).
- **Criaturas Lendárias com borda colorida + Coroa Lendária (`ArenaPermanentTile.tsx`, `globals.css`):**
  - Detecção via `isLegendaryCardId`, comandante ou cópia lendária, aplicando moldura metálica, brilho ambiente e coroa lendária MTG Arena no topo conforme a cor da criatura (Branco, Azul, Preto, Vermelho, Verde, Multicolor dourado e Incolor platina).

## 4. Modo Carreira — Retenção, Fluidez e Limpeza da Força do Deck (`3c1d364`, `6dddc94`, `e2d78bc`)
- **Overhaul de retenção e fluidez:**
  - HUD persistente entre abas (Gold, sequência de vitórias, atalho `Meu deck`, boosters grátis, botão 1-clique `Coletar tudo`, Caixa de Entrada e Opções) + badge de Missões Diárias.
  - Loop pós-duelo em 1 clique (`Próxima rodada/andar/jogo`, `Coletar prêmios`, `Abrir Booster`).
  - Botão 1-clique `Pôr no deck` na abertura individual (`CareerBoosterOpening.tsx`) e faixa de melhores upgrades na abertura em massa (`CareerBulkOpening.tsx`) + destaque de cartas da Lista de Desejos.
  - Ritual de 1 clique `Próximo dia`, caminhada mais rápida na Cidade, Quadro de Conselhos e banner de Patrocinador, Trocas visíveis no Mercado e aba **Perfil** (`CareerBonds.tsx`) com Carta Assinatura, Rivalidade Kaelen e Vínculos/Duplas.
  - Bônus progressivo de sequência (`3+`: +15% Gold; `5+`: +30% Gold + booster grátis a cada 5 vitórias), Kaelen mais competitivo com reações por e-mail e histórico `cardWins` persistido (`careerStorage.ts`).
- **Remoção do sistema visual de "Força do Deck" no Carreira:**
  - Removidos `PowerBadge` e exibições de "força" em todas as telas do Carreira (`page.tsx`, `CareerHeader`, `CareerDeckbuilder` com `showPower={false}`, `CareerMatchIntro`, `CareerHub`, `CareerPlace`, `CareerRanking`, `CareerSeason`, `CareerTour`, `CareerTower`, `CareerMarket`, `CareerTrades`, `CareerWishlist`, `CareerBoosterOpening`, `CareerBulkOpening`), mantendo intactas todas as funções de montagem, troca e testes.

## 5. IA ao Vivo — OpenRouter (`deepseek/deepseek-v4-flash`) (`24c2f81`, `9ce733e`, `87948ff`, `34d6e6e`, `498cc3f`, `2ea1e12`)
- Prioridade da IA em `/api/ai-move`, `/api/ai-coach` e `/api/ai-deck-doctor` migrada para **OpenRouter** (`src/lib/openrouter.ts`), com modelo padrão **`deepseek/deepseek-v4-flash`** (benchmark ao vivo: ~560ms–1,4s, ~US$ 0,000033/turno, ~3.800 duelos por dólar, alta precisão tática de MTG em PT-BR).
- Desativados tokens de raciocínio interno (`reasoning: { enabled: false }`) para evitar `content: null` em respostas JSON curtas.
- Adicionado parser JSON blindado `parseLlmJsonObject` tolerante a cercas markdown e tokens extras após `}`.
- Corrigido o timing no `DuelBoard.tsx`: o rival baixa terreno em paralelo enquanto a IA responde e aguarda até 1,8s antes da primeira mágica para que `preferredCardName`, `actionHint` e `attackPlan` guiem o turno de verdade; banner `OPENROUTER` tornado visível no topo.
- Chaves configuradas exclusivamente em `.env.local` (ignorado pelo git) no PC e na VPS.

## 6. Otimização de Desempenho Geral (`e2d78bc`)
- `next.config.ts`: habilitados `compress: true`, `experimental.optimizePackageImports: ['lucide-react']` e `Cache-Control` de 30 dias para ativos estáticos (`.webp`, `.png`, `.svg`, `.woff2`, `.ico`).
- `PlaymatBackdrop.tsx` & `ManaAmbient.tsx`: memoizados com `React.memo`, `contain: layout style paint`, remoção do custoso `filter: blur(18px)` na aurora e redução de partículas climáticas no mobile (`<640px`).
- `GlobalCardHoverZoom.tsx`: listeners globais de hover/scroll não são registrados em dispositivos touch-only e usam `{ passive: true }` no desktop.
- `layout.tsx`: `preconnect` com `crossOrigin="anonymous"` para `cards.scryfall.io` e `svgs.scryfall.io`.

## 7. Validações Executadas
- `npm run typecheck` (`tsc --noEmit`): passou com 0 erros.
- `npm run test:career`: todas as 22 seções passaram.
- Build de produção na VPS (`NODE_OPTIONS='--max-old-space-size=1536' npm run build`) + `pm2 restart scanforge-perim --update-env`: concluído com sucesso (`online`).
- Verificação ao vivo via HTTPS (`https://143-95-215-217.sslip.io`):
  - `/`, `/career`, `/duel` retornando `HTTP 200`.
  - `GET /api/ai-move` retornando `{"configured":true,"provider":"openrouter","model":"deepseek/deepseek-v4-flash"}`.
  - `POST /api/ai-move`, `POST /api/ai-coach` e `POST /api/ai-deck-doctor` retornando `"source":"LLM","provider":"openrouter"`.
