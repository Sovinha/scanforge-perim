'use client';

import { useEffect, useState } from 'react';
import {
  LIMITED_MODES,
  LIMITED_MODES_BY_ID,
  abandonDraft,
  autoPickRemainingDraft,
  getDraftDeckEntries,
  getDraftKeepers,
  getDraftReward,
  loadDraftState,
  lockDraftDeckAndEnterTournament,
  makeDraftPick,
  markDraftRewardClaimed,
  reopenDraftDeck,
  startNewBoosterDraft,
  type DraftPersistedPayload,
} from '@/engine/boosterDraft';
import { playSfx } from '@/engine/sfx';
import { CareerDialog } from '@/components/career/CareerDialog';
import { DraftDeck } from '@/components/draft/DraftDeck';
import { DraftEvent } from '@/components/draft/DraftEvent';
import { DraftLobby } from '@/components/draft/DraftLobby';
import { DraftPicks } from '@/components/draft/DraftPicks';
import { GameButton } from '@/components/ui/GameControls';
import { useGameStore } from '@/store/useGameStore';

const CONFIRM = {
  LEAVE: {
    title: 'Sair do evento?',
    text: 'As cartas escolhidas, o deck e as vitórias deste evento serão perdidos, sem prêmio.',
    action: 'Sair e perder o evento',
    back: 'Continuar no evento',
  },
  AUTO: {
    title: 'Escolher o resto sozinho?',
    text: 'O jogo pega a carta sugerida em todas as escolhas que faltam e leva você direto para a montagem do deck.',
    action: 'Escolher por mim',
    back: 'Continuar escolhendo',
  },
} as const;

export default function BoosterDraftPage() {
  const addBoosterTokens = useGameStore((s) => s.addBoosterTokens);
  const addScan = useGameStore((s) => s.addScan);
  const saveDeck = useGameStore((s) => s.saveDeck);
  const recordDuelVictory = useGameStore((s) => s.recordDuelVictory);
  const [state, setState] = useState<DraftPersistedPayload | null>(null);
  const [asking, setAsking] = useState<keyof typeof CONFIRM | null>(null);

  useEffect(() => setState(loadDraftState()), []);

  const phase = state?.draft?.phase;
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [phase]);

  if (!state) return <div className="min-h-[70vh]" />;
  const { draft, meta } = state;

  if (!draft) {
    return (
      <DraftLobby
        meta={meta}
        onStart={(mode, skill, expansionId) => {
          playSfx('PORTAL');
          setState(startNewBoosterDraft(mode, skill, expansionId));
        }}
      />
    );
  }

  const mode = LIMITED_MODES_BY_ID.get(draft.modeId) ?? LIMITED_MODES[0];
  const leave = () => setAsking('LEAVE');

  const claim = () => {
    // Read the save again: two quick clicks must not pay twice.
    const current = loadDraftState().draft;
    if (!current || current.rewardClaimed || current.phase !== 'FINISHED') return;
    const reward = getDraftReward(current);
    setState(markDraftRewardClaimed());
    playSfx('VICTORY');
    recordDuelVictory('limited-event-reward', reward.gold, undefined, false);
    addBoosterTokens(reward.boosters);
    getDraftKeepers(current.playerPool).forEach((cardId, index) =>
      addScan({
        scanId: `draft_keep_${current.draftId}_${index}`,
        cardId,
        scanCode: `KWYD-${cardId.slice(0, 6).toUpperCase()}`,
        quality: 'ENHANCED',
        lockedInDeck: false,
      })
    );
  };

  const storeDeck = () => {
    playSfx('QUEST_CLAIM');
    saveDeck({
      id: `draft-saved-${draft.draftId}`,
      name: `${mode.name}, ${draft.wins} vitórias`,
      format: 'LIMITED',
      era: '2026',
      tier: 'A',
      npcId: 'player',
      entries: getDraftDeckEntries(draft),
      locationId: 'loc-sky-citadel',
      gearId: 'gear-prism-conduit',
      mugicFocus: 'PING',
    });
  };

  return (
    <>
      {draft.phase === 'DRAFTING' && (
        <DraftPicks
          draft={draft}
          mode={mode}
          onPick={(index) => setState(makeDraftPick(index))}
          onFinishAuto={() => setAsking('AUTO')}
          onLeave={leave}
        />
      )}
      {draft.phase === 'DECKBUILD' && (
        <DraftDeck draft={draft} onChange={setState} onReady={() => setState(lockDraftDeckAndEnterTournament())} onLeave={leave} />
      )}
      {(draft.phase === 'TOURNAMENT' || draft.phase === 'FINISHED') && (
        <DraftEvent
          draft={draft}
          mode={mode}
          onEditDeck={() => {
            playSfx('CLICK');
            setState(reopenDraftDeck());
          }}
          onSaveDeck={storeDeck}
          onClaim={claim}
          onLeave={leave}
          onNew={() => {
            playSfx('PORTAL');
            setState(abandonDraft());
          }}
        />
      )}

      {asking && (
        <CareerDialog title={CONFIRM[asking].title} onClose={() => setAsking(null)}>
          <p className="text-[15px] leading-relaxed text-slate-200">{CONFIRM[asking].text}</p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <GameButton variant="primary" size="lg" onClick={() => setAsking(null)}>
              {CONFIRM[asking].back}
            </GameButton>
            <GameButton
              variant={asking === 'LEAVE' ? 'danger' : 'secondary'}
              size="lg"
              onClick={() => {
                playSfx('CLICK');
                setState(asking === 'LEAVE' ? abandonDraft() : autoPickRemainingDraft());
                setAsking(null);
              }}
            >
              {CONFIRM[asking].action}
            </GameButton>
          </div>
        </CareerDialog>
      )}
    </>
  );
}
