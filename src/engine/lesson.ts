import { arenaCanAffordWithAutoTap } from './arenaAutomation';
import { arenaCanAttack, arenaLandsAllowed, createArenaDuel, getArenaPermanentCardDef, type ArenaDuelState, type SeatId } from './arenaDuel';
import { CARDS_BY_ID, SEED_NPCS } from './catalog';
import { extractCardId } from './duelTypes';
import type { CardDef } from './types';

/**
 * The first match, taught at the real table. Both decks come in a fixed order so every subject shows
 * up early, but nothing is forced: the tips look at the table and follow whatever the player does.
 */

export const LESSON_DONE_KEY = 'scanforge-lesson-v1';

export type LessonTopic = 'LAND' | 'CREATURE' | 'ATTACK' | 'BLOCK' | 'SPELL';
export const LESSON_TOPICS: Array<{ id: LessonTopic; label: string }> = [
  { id: 'LAND', label: 'Terreno' },
  { id: 'CREATURE', label: 'Criatura' },
  { id: 'ATTACK', label: 'Ataque' },
  { id: 'BLOCK', label: 'Bloqueio' },
  { id: 'SPELL', label: 'Mágica' },
];

const GOBLIN = 'sf_swab-goblin';
const TRAMPLER = 'sf_munitions-enthusiast';
const HASTE = 'sf_treetop-freedom-fighters';
const GIANT = 'sf_skyraker-giant';
/** From the top: the first seven are the opening hand. */
const MY_CARDS = [
  'mountain', 'mountain', 'mountain', GOBLIN, TRAMPLER, 'lightning-bolt', HASTE,
  'mountain', GIANT, 'mountain', 'lightning-bolt', TRAMPLER, GOBLIN, 'mountain', 'shock', HASTE,
];
const RIVAL_CARDS = [
  'forest', 'forest', 'forest', 'forest', 'sf_bear-cub', 'elvish-visionary', 'sf_grasping-longneck',
  'sf_bear-cub', 'forest', 'sf_ordinary-bear', 'elvish-visionary', 'forest', 'sf_bear-cub', 'forest', 'sf_grasping-longneck', 'giant-spider',
];
const RIVAL_LIFE = 15;

const fill = (cards: string[], land: string, spell: string): string[] => {
  const rest = Array.from({ length: 60 - cards.length }, (_, i) => (i % 5 < 2 ? land : spell));
  return [...cards, ...rest];
};

/** Puts the cards of a seat in a known order, keeping the ids the engine gave them. */
function stack(state: ArenaDuelState, seatId: SeatId, order: string[]): void {
  const seat = state.seats[seatId];
  const left = [...seat.hand, ...seat.deck];
  const sorted = order.flatMap((id) => {
    const at = left.findIndex((have) => extractCardId(have) === id);
    return at < 0 ? [] : left.splice(at, 1);
  });
  const cards = [...sorted, ...left];
  state.seats[seatId] = { ...seat, hand: cards.slice(0, 7), deck: cards.slice(7) };
}

export function createLesson(): ArenaDuelState {
  const mine = fill(MY_CARDS, 'mountain', GOBLIN);
  const theirs = fill(RIVAL_CARDS, 'forest', 'sf_bear-cub');
  const duel = createArenaDuel({
    format: '1V1',
    difficulty: 1,
    startingLifeMode: 'STANDARD',
    playerDeckCardIds: mine,
    primaryOpponent: { ...SEED_NPCS[0], id: 'lesson-rival', name: 'Mestre de Treino', title: 'Primeira partida', deckCardIds: theirs },
    exactRivalDeck: true,
    activeLocation: null,
    mode: 'FREE',
    mtgFormat: 'CASUAL',
  });
  stack(duel, 'PLAYER', mine);
  stack(duel, 'AI_1', theirs);
  duel.seats.AI_1 = { ...duel.seats.AI_1, life: RIVAL_LIFE, maxLife: RIVAL_LIFE };
  duel.startingHpBySeat = { ...duel.startingHpBySeat, AI_1: RIVAL_LIFE };
  return duel;
}

/** What the player already did, including what this table shows now. */
export function lessonLearned(state: ArenaDuelState, before: readonly LessonTopic[]): LessonTopic[] {
  const me = state.seats.PLAYER;
  const learned = new Set(before);
  for (const perm of me.battlefield) learned.add(getArenaPermanentCardDef(perm)?.type === 'LAND' ? 'LAND' : 'CREATURE');
  if (state.activeSeatId === 'PLAYER' && state.combat.attackers.length > 0) learned.add('ATTACK');
  if (state.combat.defenderSeatId === 'PLAYER' && state.combat.blockers.length > 0) learned.add('BLOCK');
  if (me.graveyard.some((id) => isSpell(cardOf(id)))) learned.add('SPELL');
  const all = LESSON_TOPICS.map((t) => t.id).filter((id) => learned.has(id));
  return all.length === before.length ? (before as LessonTopic[]) : all;
}

const cardOf = (id: string): CardDef | undefined => CARDS_BY_ID.get(extractCardId(id));
const isSpell = (card?: CardDef): boolean => card?.type === 'INSTANT' || card?.type === 'SORCERY';

export interface LessonTip {
  title: string;
  text: string;
}

export interface LessonScreen {
  learned: readonly LessonTopic[];
  attackers: number;
  blocking: boolean;
  blockerPicked: boolean;
  blocks: number;
  canBlock: boolean;
  aiming: boolean;
  canRespond: boolean;
}

/** The one thing worth doing now, and why. */
export function lessonTip(state: ArenaDuelState, screen: LessonScreen): LessonTip | null {
  if (state.winnerTeam) return null;
  const { learned } = screen;
  const me = state.seats.PLAYER;
  const them = state.seats.AI_1;
  const top = state.stack[state.stack.length - 1];

  if (state.pendingHandReveal || state.pendingScry) return null;
  if (screen.aiming) return { title: 'Escolha o alvo', text: 'Toque em uma criatura do rival para tirá-la do caminho, ou no retrato dele para tirar vida.' };
  if (top) {
    if (top.controller === 'PLAYER') return { title: 'Sua carta está na pilha', text: 'Toda mágica espera na pilha antes de valer, porque o outro jogador pode responder. Toque em Resolver Pilha.' };
    return screen.canRespond
      ? { title: 'Você pode responder', text: `O rival usou ${top.cardName}. Use uma mágica instantânea agora ou toque em Deixar Resolver.` }
      : { title: 'O rival jogou uma carta', text: `${top.cardName} está na pilha. Toque em Resolver Pilha para ela entrar em jogo.` };
  }

  if (state.activeSeatId !== 'PLAYER') {
    if (!screen.blocking) return { title: 'Vez do rival', text: 'Ele baixa um terreno, conjura criaturas e pode atacar. Se atacar, você escolhe se bloqueia.' };
    if (!screen.canBlock) return { title: 'O rival atacou', text: 'Você não tem criatura desvirada para bloquear. O dano vai para a sua vida, a não ser que use uma mágica.' };
    if (screen.blockerPicked) return { title: 'Agora o atacante', text: 'Toque na criatura do rival que a sua vai bloquear.' };
    if (screen.blocks > 0) return { title: 'Bloqueio pronto', text: 'As duas criaturas trocam dano. Quem recebe dano igual à própria resistência, o segundo número, morre. Confirme o bloqueio.' };
    return { title: 'O rival atacou', text: 'Toque em uma criatura sua para bloquear. O primeiro número é a força (dano que causa), o segundo é a resistência (dano que aguenta). Sem bloqueio, você perde vida.' };
  }

  if (state.phase === 'COMBAT_DECLARE_ATTACKERS') {
    const able = me.battlefield.filter((p) => arenaCanAttack(p, state)).length;
    if (screen.attackers > 0 && screen.attackers < able)
      return { title: 'Mais alguém ataca?', text: 'Várias criaturas juntas são mais difíceis de bloquear. Toque nas outras ou, se quiser deixar alguma na defesa, toque em Atacar.' };
    return screen.attackers === 0
      ? { title: 'Escolha quem ataca', text: 'Toque nas criaturas que vão atacar. Elas viram, e por isso não bloqueiam na vez do rival. Se não quiser atacar, toque em Pular.' }
      : { title: 'Pronto para atacar', text: 'Toque em Atacar. O rival escolhe se bloqueia; o que passar tira a vida dele.' };
  }
  if (state.phase === 'COMBAT_DAMAGE') return { title: 'Hora do dano', text: 'Os bloqueios estão feitos. Toque em Dano para as criaturas se acertarem.' };

  const hand = me.hand.map((id) => ({ id, card: cardOf(id) }));
  const land = hand.find(({ card }) => card?.type === 'LAND');
  if (land && me.landsPlayedThisTurn < arenaLandsAllowed(state, 'PLAYER')) {
    return learned.includes('LAND')
      ? { title: 'Baixe mais um terreno', text: 'É um por turno. Quanto mais terrenos, mais fortes as cartas que você conjura.' }
      : { title: 'Comece por um terreno', text: `Terrenos dão mana, que paga as outras cartas. Arraste ${land.card!.name} da sua mão para a mesa.` };
  }
  const payable = hand.filter(({ id, card }) => card && card.type !== 'LAND' && arenaCanAffordWithAutoTap(state, 'PLAYER', card, { excludeHandInstanceId: id }));
  const creature = payable.filter(({ card }) => card!.type === 'CREATURE').sort((a, b) => b.card!.cmc - a.card!.cmc)[0]?.card;
  if (creature) {
    return learned.includes('CREATURE')
      ? { title: `Conjure ${creature.name}`, text: `Você tem mana para isso. ${me.battlefield.length > 0 && creature.keywords.some((k) => /haste|ímpeto/i.test(k)) ? 'Ela tem Ímpeto: ataca já neste turno.' : 'Ter mais criaturas ajuda a atacar e a se defender.'}` }
      : { title: 'Conjure uma criatura', text: `O custo fica no canto de cima da carta. Arraste ${creature.name} para a mesa: os terrenos viram sozinhos para pagar.` };
  }
  const spell = payable.find(({ card }) => isSpell(card))?.card;
  const target = them.battlefield.find((p) => getArenaPermanentCardDef(p)?.type === 'CREATURE');
  if (spell && target) {
    return { title: `Use ${spell.name}`, text: `Ela causa dano onde você quiser. Arraste para a mesa e mire em ${getArenaPermanentCardDef(target)?.name}: sem ela, seu ataque passa.` };
  }
  if (state.phase === 'MAIN_1' && me.battlefield.some((p) => arenaCanAttack(p, state))) {
    return { title: 'Ataque', text: 'Suas criaturas podem atacar. Toque em Combate. Ganha quem levar a vida do outro a zero.' };
  }
  const waiting = me.battlefield.some((p) => p.summoningSickness && getArenaPermanentCardDef(p)?.type === 'CREATURE');
  return {
    title: 'Passe a vez',
    text: waiting ? 'Criatura que acabou de entrar só ataca no seu próximo turno. Toque em Passar.' : 'Não há mais nada para fazer agora. Toque em Passar. No seu próximo turno você compra uma carta e desvira os terrenos.',
  };
}
