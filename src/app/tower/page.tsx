'use client';

import { useEffect, useState } from 'react';
import {
  abandonTowerRun,
  advanceToNextTowerFloor,
  buyTowerHealPotion,
  buyTowerShopRelic,
  loadTowerState,
  pickTowerDraftCard,
  removeCardFromTowerDeck,
  rerollTowerDraft,
  resolveTowerEventChoice,
  sellTowerRelic,
  skipTowerDraft,
  type TowerPersistedPayload,
} from '@/engine/roguelikeTower';
import { playSfx } from '@/engine/sfx';
import { CareerDialog } from '@/components/career/CareerDialog';
import { TowerHud } from '@/components/tower/TowerHud';
import { TowerLobby } from '@/components/tower/TowerLobby';
import { TowerEnd, TowerEvent, TowerFloor, TowerReward, TowerShop } from '@/components/tower/TowerPhases';
import { GameButton } from '@/components/ui/GameControls';
import { useGameStore } from '@/store/useGameStore';

export default function TowerPage() {
  const saveDeck = useGameStore((s) => s.saveDeck);
  const [state, setState] = useState<TowerPersistedPayload | null>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    setState(loadTowerState());
  }, []);

  const phase = state?.run?.phase;
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [phase]);

  if (!state) return <div className="min-h-[70vh]" />;
  const { run, meta } = state;
  if (!run) return <TowerLobby meta={meta} onStart={setState} />;

  const ended = run.phase === 'VICTORY' || run.phase === 'DEFEAT';

  return (
    <div className="space-y-5">
      {!ended && (
        <TowerHud
          run={run}
          onSellRelic={(id) => setState(sellTowerRelic(id))}
          onLeave={() => setLeaving(true)}
          onSaveDeck={() => {
            playSfx('QUEST_CLAIM');
            saveDeck({
              id: `tower-saved-${run.runId}-${run.floor}`,
              name: `Torre, andar ${run.floor}: ${run.starterName}`,
              format: 'STANDARD',
              era: '2026',
              tier: 'A',
              npcId: 'player',
              entries: run.deckEntries,
              locationId: 'loc-magma-peaks',
              gearId: 'gear-prism-conduit',
              mugicFocus: 'PING',
            });
          }}
        />
      )}

      {run.phase === 'READY' && <TowerFloor run={run} />}
      {run.phase === 'EVENT' && <TowerEvent run={run} onChoose={(choice) => setState(resolveTowerEventChoice(choice))} />}
      {run.phase === 'DRAFT' && (
        <TowerReward
          run={run}
          onPick={(id) => setState(pickTowerDraftCard(id))}
          onSkip={() => {
            playSfx('CLICK');
            setState(skipTowerDraft());
          }}
          onReroll={() => {
            playSfx('CLICK');
            setState(rerollTowerDraft());
          }}
        />
      )}
      {run.phase === 'SHOP' && (
        <TowerShop
          run={run}
          onBuyRelic={(id) => setState(buyTowerShopRelic(id))}
          onHeal={() => {
            playSfx('QUEST_CLAIM');
            setState(buyTowerHealPotion());
          }}
          onRemoveCard={(id) => setState(removeCardFromTowerDeck(id))}
          onAdvance={() => setState(advanceToNextTowerFloor())}
        />
      )}
      {ended && (
        <TowerEnd
          run={run}
          meta={meta}
          onAgain={() => {
            playSfx('CLICK');
            setState(abandonTowerRun());
          }}
        />
      )}

      {leaving && (
        <CareerDialog title="Desistir desta escalada?" onClose={() => setLeaving(false)}>
          <p className="text-[15px] leading-relaxed text-slate-200">
            O deck, as relíquias e as moedas desta escalada serão perdidos. Seus recordes ficam.
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <GameButton variant="primary" size="lg" onClick={() => setLeaving(false)}>
              Continuar subindo
            </GameButton>
            <GameButton
              variant="danger"
              size="lg"
              onClick={() => {
                playSfx('CLICK');
                setState(abandonTowerRun());
                setLeaving(false);
              }}
            >
              Desistir
            </GameButton>
          </div>
        </CareerDialog>
      )}
    </div>
  );
}
