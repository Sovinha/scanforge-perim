// Draft e história: regras que a interface depende e que já quebraram ou são novas.
import assert from 'node:assert/strict';

const memory = new Map<string, string>();
const localStorage = {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => void memory.set(key, value),
  removeItem: (key: string) => void memory.delete(key),
};
Object.assign(globalThis, { window: { localStorage }, localStorage });

async function main() {
  const draft = await import('../boosterDraft');
  const { CARDS_BY_ID } = await import('../catalog');
  const { STORY_ERA_CODEX, STORY_CHARACTER_BIO } = await import('../story/codex');
  const progress = await import('../story/storyProgress');
  const size = (entries: ReadonlyArray<{ qty: number }>) => entries.reduce((sum, e) => sum + e.qty, 0);

  console.log('[1] Draft: sugestão, deck de 40 cartas e duas cores');
  for (const mode of draft.LIMITED_MODES) {
    let state = draft.startNewBoosterDraft(mode.id, 'MEDIUM').draft;
    assert(state, mode.id);
    if (state.phase === 'DRAFTING') state = draft.autoPickRemainingDraft().draft;
    assert.equal(state!.phase, 'DECKBUILD', mode.id);
    const deck = draft.getDraftDeckEntries(state!);
    assert(size(deck) >= 40, `${mode.id}: deck com ${size(deck)}`);
    const colors = new Set(
      deck.flatMap((e) => (CARDS_BY_ID.get(e.cardId)?.type === 'LAND' ? [] : [...(CARDS_BY_ID.get(e.cardId)?.colors ?? [])]))
    );
    colors.delete('C');
    assert(colors.size <= 2, `${mode.id}: ${[...colors].join()}`);

    let playing = draft.lockDraftDeckAndEnterTournament().draft!;
    assert.equal(playing.phase, 'TOURNAMENT');
    assert.equal(draft.reopenDraftDeck().draft!.phase, 'DECKBUILD', 'deck reabre entre partidas');
    playing = draft.lockDraftDeckAndEnterTournament().draft!;
    for (let i = 0; i < 12 && playing.phase === 'TOURNAMENT'; i++) {
      const current = draft.getCurrentDraftRound(playing);
      assert(current?.bot, `${mode.id}: partida ${i + 1} sem rival`);
      playing = draft.recordDraftMatchResult(true).draft!;
    }
    assert.equal(playing.phase, 'FINISHED', `${mode.id} termina`);
    assert(draft.getDraftKeepers(playing.playerPool).length <= draft.DRAFT_KEEP_LIMIT);
  }
  const [firstPack] = [draft.generateDraftPack()];
  assert(draft.suggestDraftPick(firstPack, []), 'sempre há sugestão');

  console.log('[2] História: textos completos e ordem dos capítulos');
  for (const era of progress.STORY_ERAS) assert(STORY_ERA_CODEX[era.id], era.id);
  for (const era of progress.STORY_ERAS) for (const { character } of progress.getStoryCast(era, [])) assert(STORY_CHARACTER_BIO[character.id], character.id);
  const seen = new Set<string>();
  let next: string | null = progress.STORY_ERAS[0].chapters[0].id;
  while (next && !seen.has(next)) {
    seen.add(next);
    next = progress.getNextStoryChapterId(next);
  }
  assert.equal(seen.size, progress.STORY_CHAPTER_TOTAL, 'dá para ir do primeiro ao último capítulo');

  console.log('=== TODOS OS TESTES DE DRAFT E HISTÓRIA PASSARAM ===');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
