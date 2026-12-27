import assert from 'node:assert/strict';
import { isCardIdQuarantined } from '../cardAudit';
import { CARDS_BY_ID, SEED_NPCS } from '../catalog';
import { buildLegalNpcDeckForFormat } from '../formats';
import { createArenaDuel } from '../arenaDuel';
import { openVirtualSetBooster } from '../boosterEngine';

const QUARANTINED_ID = 'vendilion-clique-scout';

async function main(): Promise<void> {
  console.log('=== Quarentena Global de Cartas ===');

  assert.equal(
    isCardIdQuarantined(QUARANTINED_ID),
    true,
    'vendilion-clique-scout deve estar em quarentena global'
  );
  assert.equal(
    isCardIdQuarantined('lightning-bolt'),
    false,
    'Carta SUPPORTED não pode estar em quarentena'
  );
  console.log('✔ Flags de quarentena OK');

  // 1. NPC/story deck builder strips quarantined cards in every format
  const dirty = [
    QUARANTINED_ID,
    QUARANTINED_ID,
    'island',
    'island',
    'counterspell',
    'brainstorm',
    'snapcaster-mage',
    'delver-of-secrets',
  ];
  for (const formatId of ['STANDARD', 'MODERN', 'LEGACY', 'CASUAL', 'COMMANDER'] as const) {
    const built = buildLegalNpcDeckForFormat(dirty, formatId);
    assert.equal(
      built.deckCardIds.includes(QUARANTINED_ID),
      false,
      `buildLegalNpcDeckForFormat (${formatId}) não deve incluir carta em quarentena`
    );
  }
  console.log('✔ buildLegalNpcDeckForFormat remove cartas em quarentena');

  // 2. AI seat created from an archetype that used vendilion must not receive it
  const opp = { ...SEED_NPCS[0], deckId: 'arch-003' };
  const duel = createArenaDuel({
    format: '1V1',
    difficulty: 2,
    startingLifeMode: 'STANDARD',
    rulesMode: 'OFFICIAL_MTG',
    playerDeckCardIds: Array(40).fill('island'),
    primaryOpponent: opp,
    activeLocation: null,
    requireCoinFlip: false,
  });
  const ai = duel.seats.AI_1;
  const aiAll = [
    ...ai.deck,
    ...ai.hand,
    ...ai.battlefield.map((p) => p.cardId),
    ...ai.graveyard,
  ];
  assert.equal(
    aiAll.some((cid) => cid.startsWith(QUARANTINED_ID)),
    false,
    'Deck da IA não pode conter vendilion-clique-scout (quarentena global)'
  );
  assert.ok(ai.deck.length > 0, 'IA ainda deve receber um deck válido após o filtro');
  console.log('✔ Deck de IA (arquétipo arch-003) não contém carta em quarentena');

  // 3. Global set booster pool also excludes quarantined cards
  for (let i = 0; i < 3; i += 1) {
    const pack = await openVirtualSetBooster('zzz-unknown-set');
    assert.equal(
      pack.cards.some((c) => c.localCardId === QUARANTINED_ID),
      false,
      'Booster global não deve sortear carta em quarentena'
    );
    assert.ok(
      pack.cards.every((c) => Boolean(c.localCardId) && CARDS_BY_ID.has(c.localCardId!)),
      'Todas as cartas do booster continuam jogáveis no motor'
    );
  }
  console.log('✔ Booster global exclui cartas em quarentena');

  console.log('=== TODOS OS TESTES DE QUARENTENA GLOBAL PASSARAM ===');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
