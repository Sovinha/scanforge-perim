// Draft, torre e história: regras que a interface depende e que já quebraram ou são novas.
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
  const tower = await import('../roguelikeTower');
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

  console.log('[2] Torre: ponto de partida, relíquias e eventos');
  const meta = { bestFloor: 24, bestScore: 0, totalRuns: 0, towersConquered: 0 };
  assert.deepEqual(tower.getTowerCheckpoints({ ...meta, bestFloor: 9 }), [1]);
  assert.deepEqual(tower.getTowerCheckpoints(meta), [1, 11, 21]);
  const fresh = tower.startNewTowerRun(tower.TOWER_STARTERS[0].id).run!;
  assert.equal(fresh.floor, 1);

  tower.saveTowerState({ run: null, meta });
  let run = tower.startNewTowerRun(tower.TOWER_STARTERS[0].id, 21).run!;
  assert.equal(run.phase, 'DRAFT');
  const picks = tower.getTowerHeadStart(21).picks;
  for (let i = 0; i < picks; i++) {
    assert.equal(run.phase, 'DRAFT', `escolha ${i + 1} de ${picks}`);
    run = tower.pickTowerDraftCard(run.draftOptions[0]).run!;
  }
  assert.equal(run.phase, 'SHOP', 'as escolhas extras acabam na loja');

  const aegis = tower.TOWER_RELICS.find((r) => r.extraMaxHp)!;
  tower.saveTowerState({ run: { ...run, relicIds: [aegis.id], hp: 26, maxHp: 26, coins: 0 }, meta });
  run = tower.sellTowerRelic(aegis.id).run!;
  assert.equal(run.maxHp, 26 - aegis.extraMaxHp!);
  assert(run.hp <= run.maxHp && run.coins === tower.getTowerRelicSaleValue(aegis.id));
  assert(tower.getTowerRelicSaleValue(aegis.id) < aegis.cost, 'vender não dá lucro');

  let blocked = 0;
  for (const event of tower.TOWER_EVENTS) {
    const poor = {
      ...run,
      phase: 'EVENT' as const,
      activeEventId: event.id,
      coins: 0,
      hp: 1,
      relicIds: tower.TOWER_RELICS.slice(0, tower.TOWER_MAX_RELICS).map((r) => r.id),
    };
    const options = tower.getTowerEventOptions(poor)!;
    assert(!options.A.blocked || !options.B.blocked, `${event.id} prende o jogador`);
    for (const id of ['A', 'B'] as const) {
      tower.saveTowerState({ run: poor, meta });
      const after = tower.resolveTowerEventChoice(id).run!;
      assert.equal(after.phase, options[id].blocked ? 'EVENT' : 'READY', `${event.id} ${id}`);
      assert(after.hp >= 1 && after.coins >= 0);
      if (options[id].blocked) blocked++;
    }
  }
  assert(blocked > 0, 'há escolhas bloqueadas para quem não pode pagar');

  for (let floor = 1; floor <= tower.TOWER_MAX_FLOORS; floor++) {
    assert(tower.getTowerEncounter(floor).enemyName, `andar ${floor} sem rival`);
  }

  console.log('[3] História: textos completos e ordem dos capítulos');
  for (const era of progress.STORY_ERAS) assert(STORY_ERA_CODEX[era.id], era.id);
  for (const era of progress.STORY_ERAS) for (const { character } of progress.getStoryCast(era, [])) assert(STORY_CHARACTER_BIO[character.id], character.id);
  const seen = new Set<string>();
  let next: string | null = progress.STORY_ERAS[0].chapters[0].id;
  while (next && !seen.has(next)) {
    seen.add(next);
    next = progress.getNextStoryChapterId(next);
  }
  assert.equal(seen.size, progress.STORY_CHAPTER_TOTAL, 'dá para ir do primeiro ao último capítulo');

  console.log('=== TODOS OS TESTES DE DRAFT, TORRE E HISTÓRIA PASSARAM ===');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
