'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Crown, Flag, Hand, Heart, Layers, MessageCircle, ScrollText, Shield, Skull, Swords, X } from 'lucide-react';
import { AbilityActionMenu, type AbilityPromptAction } from '@/components/duel/AbilityActionMenu';
import { ArenaInspectOverlay } from '@/components/duel/ArenaInspectOverlay';
import { ChoiceDialog } from '@/components/duel/ChoiceDialog';
import { CombatStageFx } from '@/components/duel/CombatStageFx';
import { TurnBanner } from '@/components/duel/DuelHud';
import { DuelResult } from '@/components/duel/DuelResult';
import { getCardMana, getFxCard } from '@/components/duel/manaFx';
import { useBattlefieldMotion } from '@/components/duel/useBattlefieldMotion';
import { ArenaPermanentTile } from '@/components/duel/ArenaPermanentTile';
import { HandPlaySheet, type HandPlayOption } from '@/components/duel/HandPlaySheet';
import { MulliganOverlay } from '@/components/duel/MulliganOverlay';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { TokenArtsProvider, tokenArtsOf } from '@/components/duel/TokenArts';
import { SideboardModal } from '@/components/duel/SideboardModal';
import { XValuePicker } from '@/components/duel/XValuePicker';
import { GameButton } from '@/components/ui/GameControls';
import { ManaAmbient } from '@/components/ui/ManaAmbient';
import { getColorsMana, getLandArtUrl } from '@/components/ui/manaTheme';
import { getAbilityDisplay } from '@/engine/abilityText';
import { getZoneAbilities, permanentAbilities, type ParsedActivatedAbility } from '@/engine/activatedAbilities';
import {
  arenaCanAffordActivatedAbility,
  arenaCanAffordWithAutoTap,
  arenaCanCrewVehicle,
  arenaGetNextClassLevel,
  canCastAdventurer,
  canCastCommanderSmart,
  getAbilityMaxX,
  getCommanderMaxX,
  getHandPlayBlock,
  getSpellMaxX,
  getHandPlayMaxX,
} from '@/engine/arenaAutomation';
import {
  arenaCanAttack,
  arenaCanBlock,
  arenaGetEffectiveStats,
  canCastSpellAtTarget,
  canUseLoyaltyNow,
  describeCastCost,
  getAbilityTargets,
  getArenaPermanentCardDef,
  getArenaSpellTargetKind,
  canEquipNow,
  describeEquip,
  equipOffers,
  equipTargets,
  crewCost,
  getEscapeCost,
  getTopPlay,
  getFlashbackCost,
  getYardCard,
  doorCost,
  getHandPlays,
  lockedDoors,
  getLoyaltyAbilityTargets,
  getLoyaltyTextPt,
  getPlaneswalkerAbilities,
  getSpellModeChoices,
  getSpellTargets,
  hasCastCostChoice,
  isEquipmentCard,
  isLegalAbilityTarget,
  isPermanentCurrentlyCreature,
  loyaltyAbilityHasTarget,
  makeCostStub,
  paysLifeX,
  zoneAbilityBlock,
  type ArenaDuelState,
  type ArenaPermanent,
  type ArenaTarget,
  type SpellModeChoice,
  canPlayYardLand,
} from '@/engine/arenaDuel';
import { yardLands } from '@/engine/tableRules';
import { CARDS_BY_ID } from '@/engine/catalog';
import { extractCardId } from '@/engine/duelTypes';
import { getActivatableTokenSpec, getTransformActivationCost, hasStation } from '@/engine/mtgAdvancedMechanics';
import { getVehicleCrewCost } from '@/engine/permanentTypes';
import { handCastBlock, type PvpRoomView } from '@/engine/pvpPlay';
import { playSfx } from '@/engine/sfx';
import type { CardDef } from '@/engine/types';
import { CareerPvpPrize } from './CareerPvpPrize';
import type { usePvpRoom } from './usePvpRoom';

const EMOTES = ['Oi!', 'Boa jogada!', 'Pensando...', 'Opa!', 'Bom jogo!'];
type Payload = Record<string, unknown>;

/** A question open on the table before something is sent to the server. */
type Ask =
  | { kind: 'TARGET'; title: string; targets: ArenaTarget[]; optional: boolean; use: (target?: ArenaTarget) => void }
  | { kind: 'X'; card: CardDef; max: number; life: boolean; use: (x: number) => void }
  | { kind: 'MODE'; card: CardDef; modes: SpellModeChoice[]; use: (index: number) => void };

type Sheet =
  | { kind: 'HAND'; handId: string }
  | { kind: 'READ'; card: CardDef; perm?: ArenaPermanent; owner: string; handId?: string }
  | { kind: 'ZONE'; seat: 'PLAYER' | 'AI_1'; zone: 'graveyard' | 'exile' }
  | { kind: 'LOG' }
  | { kind: 'CONCEDE' };

const cardOf = (id: string): CardDef | undefined => CARDS_BY_ID.get(extractCardId(id));
const aim = (t?: ArenaTarget): Payload => (t?.permanentId ? { targetPermId: t.permanentId } : t ? { targetFace: t.seatId === 'PLAYER' ? 'ME' : 'OPPONENT' } : {});

/** Each half of the table is the land its player has been putting down. */
function SeatGround({ battlefield, mine }: { battlefield: ArenaPermanent[]; mine: boolean }) {
  const count = new Map<string, number>();
  for (const p of battlefield) {
    const card = getFxCard(p.cardId);
    const mana = card?.type === 'LAND' ? getCardMana(card) : 'C';
    if (mana !== 'C') count.set(mana, (count.get(mana) ?? 0) + 1);
  }
  const mana = [...count].sort((a, b) => b[1] - a[1])[0]?.[0] as ReturnType<typeof getCardMana> | undefined;
  if (!mana) return null;
  return (
    <div aria-hidden="true" className={`pvp-ground ${mine ? 'is-mine' : ''}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={mana} src={getLandArtUrl(mana)} alt="" decoding="async" />
      <ManaAmbient mana={mana} count={3} />
    </div>
  );
}

function useTouch(): boolean {
  const [touch, setTouch] = useState(false);
  useEffect(() => setTouch(window.matchMedia('(hover: none)').matches), []);
  return touch;
}

export function PvpTable({ pvp, room, state }: { pvp: ReturnType<typeof usePvpRoom>; room: PvpRoomView; state: ArenaDuelState }) {
  const { presence, busy, error, setError, offline, send, leave } = pvp;
  const isTouch = useTouch();
  const me = state.seats.PLAYER;
  const topPlay = getTopPlay(state, 'PLAYER');
  const them = state.seats.AI_1;
  const rival = room.theirName ?? 'o rival';
  const live = room.status === 'PLAYING' && !room.opening;
  const waiting = live ? room.waiting : null;
  const myTurn = state.activeSeatId === 'PLAYER';
  const blocking = waiting?.kind === 'BLOCK' && waiting.mine;
  /** My turn with nothing pending: the only moment for lands, sorceries and attacks. */
  const free = live && myTurn && !waiting;
  const choice = waiting?.kind === 'CHOICE' && waiting.mine;
  const canAct = live && !choice && (!waiting || waiting.mine || waiting.kind === 'STACK' || waiting.kind === 'BLOCK');

  const [ask, setAsk] = useState<Ask | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [hover, setHover] = useState<{ card: CardDef; perm?: ArenaPermanent; owner?: string; side?: 'left' | 'right' } | null>(null);
  const [menu, setMenu] = useState<{ permId: string; name: string; actions: AbilityPromptAction[] } | null>(null);
  const [attackers, setAttackers] = useState<string[] | null>(null);
  const [blocker, setBlocker] = useState<string | null>(null);
  const [blocks, setBlocks] = useState<Array<{ attackerId: string; blockerId: string }>>([]);
  const [bottom, setBottom] = useState<string[]>([]);
  const [choosingBottom, setChoosingBottom] = useState(false);
  const [emotes, setEmotes] = useState(false);
  /** Looking at the table before answering. */
  const [choiceHidden, setChoiceHidden] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  useBattlefieldMotion({
    stageRef,
    layerRef,
    arena: room.opening ? null : state,
    speed: '1x',
    layoutKey: `${attackers?.join()}|${blocker}|${blocks.map((b) => b.blockerId).join()}`,
  });

  // The table owns the screen while a match is open, like the solo one.
  useEffect(() => {
    document.documentElement.dataset.duelLive = '';
    return () => {
      delete document.documentElement.dataset.duelLive;
    };
  }, []);

  // Anything half chosen refers to the table as it was.
  const moment = `${state.turn}|${state.activeSeatId}|${state.phase}|${state.stack.length}|${waiting?.kind}|${waiting?.mine}|${state.pendingHandReveal?.id ?? state.pendingScry?.id}|${room.currentGame}`;
  useEffect(() => {
    setAsk(null);
    setMenu(null);
    setAttackers(null);
    setBlocker(null);
    setBlocks([]);
    setChoiceHidden(false);
    setSheet((s) => (s?.kind === 'HAND' ? null : s));
  }, [moment]);

  const myMove = live ? (waiting ? waiting.mine : myTurn) : room.opening ? state.mulligan.status !== 'DONE' : false;
  useEffect(() => {
    if (!myMove) return;
    playSfx('CLICK');
    const old = document.title;
    document.title = 'Sua vez | PvP';
    return () => {
      document.title = old;
    };
  }, [myMove]);
  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => setError(null), 6000);
    return () => window.clearTimeout(timer);
  }, [error, setError]);

  const act = useCallback(
    (payload: Payload) => {
      setAsk(null);
      setMenu(null);
      setSheet(null);
      void send(payload);
    },
    [send]
  );

  // ===== Using a card: mode, then X, then target, then it goes to the server =====

  const pickTarget = (title: string, targets: ArenaTarget[], optional: boolean, use: (t?: ArenaTarget) => void) => {
    if (targets.length === 0 && optional) use();
    else if (targets.length === 1 && targets[0].face && !optional) use(targets[0]);
    else setAsk({ kind: 'TARGET', title, targets, optional, use });
  };

  const beginSpell = (card: CardDef, cost: string, base: Payload, handId?: string, modeIndex?: number, xValue?: number) => {
    setSheet(null);
    const isSpell = card.type === 'INSTANT' || card.type === 'SORCERY';
    const modes = isSpell && modeIndex === undefined ? getSpellModeChoices(card) : [];
    if (modes.length >= 2) {
      setAsk({ kind: 'MODE', card, modes, use: (i) => beginSpell(card, cost, base, handId, i) });
      return;
    }
    const life = paysLifeX(card);
    if (xValue === undefined && (/\{X\}/i.test(cost) || life)) {
      const max = life ? me.life - 1 : Math.max(0, getSpellMaxX(state, 'PLAYER', card, handId, cost));
      setAsk({ kind: 'X', card, max, life, use: (x) => beginSpell(card, cost, base, handId, modeIndex, x) });
      return;
    }
    const go = (t?: ArenaTarget) => act({ ...base, ...(modeIndex !== undefined ? { modeIndex } : {}), ...(xValue !== undefined ? { xValue } : {}), ...aim(t) });
    const wants = getArenaSpellTargetKind(card, { rulesMode: state.rulesMode, modeIndex });
    if (wants === 'NONE') return go();
    const every: ArenaTarget[] = [
      ...state.seatOrder.flatMap((seatId) => state.seats[seatId].battlefield.map((p) => ({ seatId, permanentId: p.instanceId }))),
      { seatId: 'AI_1', face: true },
      { seatId: 'PLAYER', face: true },
    ];
    const targets = wants === 'SCRIPT' ? getSpellTargets(state, 'PLAYER', card, modeIndex) : every.filter((t) => canCastSpellAtTarget(state, 'PLAYER', card, t, modeIndex));
    pickTarget(`${card.name}: escolha o alvo`, targets, false, go);
  };

  const castCommander = (card: CardDef) => {
    const go = (xValue?: number) => act({ action: 'cast_commander', ...(xValue !== undefined ? { xValue } : {}) });
    if (!/\{X\}/i.test(card.manaCost)) return go();
    setAsk({ kind: 'X', card, max: Math.max(0, getCommanderMaxX(state, 'PLAYER')), life: false, use: go });
  };

  const beginAbility = (card: CardDef, ability: ParsedActivatedAbility, base: Payload, permId?: string, x?: number) => {
    setSheet(null);
    if (x === undefined && /\{X\}/i.test(ability.manaCost)) {
      setAsk({ kind: 'X', card, max: Math.max(0, getAbilityMaxX(state, 'PLAYER', ability)), life: false, use: (v) => beginAbility(card, ability, base, permId, v) });
      return;
    }
    const go = (t?: ArenaTarget) => act({ ...base, abilityId: ability.id, ...(x !== undefined ? { xValue: x } : {}), ...aim(t) });
    if (ability.targetMode === 'NONE') return go();
    const targets = getAbilityTargets(state, 'PLAYER', card, ability, permId ?? '').filter((t) => isLegalAbilityTarget(state, 'PLAYER', card, ability, t, permId, x));
    pickTarget(`${card.name}: escolha o alvo`, targets, Boolean(ability.script?.target?.optional), go);
  };

  const beginLoyalty = (perm: ArenaPermanent, card: CardDef, mode: string, x?: number) => {
    const option = getPlaneswalkerAbilities(card, state.rulesMode).find((a) => a.mode === mode);
    if (!option) return;
    if (option.x && x === undefined) {
      setAsk({ kind: 'X', card, max: perm.counters.loyalty, life: false, use: (v) => beginLoyalty(perm, card, mode, v) });
      return;
    }
    const targets = getLoyaltyAbilityTargets(state, 'PLAYER', perm.instanceId, option.description);
    const go = (t?: ArenaTarget) => act({ action: 'activate_loyalty', permId: perm.instanceId, loyaltyMode: mode, ...(x !== undefined ? { xValue: x } : {}), ...aim(t) });
    if (targets.length === 0) go();
    else pickTarget(`${card.name}: escolha o alvo`, targets, false, go);
  };

  const handOptions = (handId: string): HandPlayOption[] => {
    const card = cardOf(handId);
    if (!card) return [];
    const closed = canAct ? undefined : 'Espere a sua vez.';
    const options: HandPlayOption[] = getHandPlays(state, 'PLAYER', handId).map((play, playIndex) => ({
      key: `${play.kind}_${playIndex}`,
      label: play.label,
      cost: play.cost,
      note: play.note,
      reason: closed ?? getHandPlayBlock(state, 'PLAYER', handId, play),
      use: () => {
        const base = { action: 'play_card', cardInstanceId: handId, playIndex, playLabel: play.label };
        if (play.ability) beginAbility(play.card, play.ability, base);
        else if (play.kind === 'CYCLING' && /\{X\}/i.test(play.cost)) {
          setSheet(null);
          setAsk({ kind: 'X', card: play.card, max: Math.max(0, getHandPlayMaxX(state, 'PLAYER', handId, play)), life: false, use: (x) => act({ ...base, xValue: x }) });
        } else if (play.kind === 'CYCLING' || play.kind === 'SUSPEND') act(base);
        else beginSpell(play.card, play.cost, base, handId);
      },
    }));
    const base = { action: 'play_card', cardInstanceId: handId };
    if (card.type === 'LAND') {
      options.unshift({ key: 'LAND', label: 'Baixar terreno', cost: '{0}', reason: closed ?? handCastBlock(state, 'PLAYER', handId), use: () => act(base) });
    } else if (!hasCastCostChoice(card)) {
      const cost = card.manaCost.split('//')[0].trim();
      options.unshift({
        key: 'NORMAL',
        label: 'Conjurar',
        cost,
        warning: describeCastCost(state, 'PLAYER', card) ?? undefined,
        reason: closed ?? handCastBlock(state, 'PLAYER', handId),
        use: () => beginSpell(card, cost, base, handId),
      });
    }
    return options;
  };

  /** Everything one of my permanents can do now. */
  const permActions = (perm: ArenaPermanent, card: CardDef): AbilityPromptAction[] => {
    if (!canAct) return [];
    const out: AbilityPromptAction[] = [];
    const permId = perm.instanceId;
    const simple = (id: string, title: string, action: string, cost?: string, detail?: string) => out.push({ id, title, cost, detail, run: () => act({ action, permId }) });
    if ((perm.counters?.loyalty ?? 0) > 0 && free && canUseLoyaltyNow(state, perm)) {
      for (const ab of getPlaneswalkerAbilities(card, state.rulesMode)) {
        const poor = ab.costDelta < 0 && perm.counters.loyalty < -ab.costDelta;
        const noTarget = !loyaltyAbilityHasTarget(state, 'PLAYER', permId, ab.description);
        out.push({
          id: ab.mode,
          title: `${ab.costLabel}: ${getLoyaltyTextPt(card, ab.description)}`,
          blocked: poor ? 'Falta lealdade.' : noTarget ? 'Nenhum alvo válido na mesa.' : undefined,
          run: () => beginLoyalty(perm, card, ab.mode),
        });
      }
    }
    if (arenaCanCrewVehicle(state, 'PLAYER', perm)) simple('crew', `Tripular ${crewCost(state, 'PLAYER', card)}`, 'crew', undefined, 'Vira criaturas suas para o veículo atacar ou bloquear.');
    const level = arenaGetNextClassLevel(state, 'PLAYER', perm);
    if (level?.canAfford) simple('class', `Subir para o nível ${level.level}`, 'level_up', level.manaCost);
    const token = perm.isToken ? getActivatableTokenSpec(perm.cardId) : null;
    if (token) simple('token', token.spec.activationLabel ?? 'Usar ficha', 'use_token');
    if (free) {
      const affords = (cost: string) => arenaCanAffordWithAutoTap(state, 'PLAYER', makeCostStub(`pvp_${card.id}`, cost));
      const turn = perm.isTransformed ? null : getTransformActivationCost(card);
      if (turn && affords(turn)) simple('transform', 'Transformar', 'transform', turn);
      if (hasStation(card) && me.battlefield.some((p) => p.instanceId !== permId && !p.tapped && isPermanentCurrentlyCreature(state, p))) {
        simple('station', 'Estacionar', 'station', undefined, 'Vira uma criatura sua para carregar esta nave.');
      }
      for (const { door, name, cost } of lockedDoors(perm.cardId)) {
        if (arenaCanAffordWithAutoTap(state, 'PLAYER', doorCost(cost))) out.push({ id: `unlock_${door}`, title: `Destrancar ${name}`, cost, run: () => act({ action: 'unlock', permId, door }) });
      }
    }
    for (const ab of permanentAbilities(card, perm)) {
      if (ab.script?.ops[0]?.op === 'LEVEL') continue;
      const { cost, title, detail } = getAbilityDisplay(ab);
      out.push({
        id: ab.id,
        cost,
        title,
        detail,
        blocked: arenaCanAffordActivatedAbility(state, 'PLAYER', perm, ab) ? undefined : 'Não dá para usar agora.',
        run: () => beginAbility(card, ab, { action: 'activate_ability', permId }, permId),
      });
    }
    if (isEquipmentCard(card)) {
      const offer = equipOffers(state, 'PLAYER', card, perm)[0];
      const wearers = equipTargets(state, 'PLAYER', permId);
      const blocked = wearers.length > 0
        ? undefined
        : !canEquipNow(state, 'PLAYER')
          ? 'Só na sua fase principal, com a pilha vazia.'
          : 'Nenhuma criatura para equipar, ou falta mana.';
      out.push({
        id: 'equip',
        cost: offer ? describeEquip(offer) : '{0}',
        title: offer?.reconfigure ? 'Reconfigurar' : 'Equipar',
        blocked,
        run: () =>
          pickTarget(`Equipar ${card.name} em qual criatura?`, wearers.map((permanentId) => ({ seatId: 'PLAYER', permanentId })), false, (t) =>
            act({ action: 'equip', permId, targetPermId: t!.permanentId })
          ),
      });
    }
    return out;
  };

  // ===== Table =====

  const picking = ask?.kind === 'TARGET' ? ask : null;
  const targetIds = useMemo(() => new Set(picking?.targets.flatMap((t) => t.permanentId ?? []) ?? []), [picking]);
  const faceTarget = (seat: 'PLAYER' | 'AI_1') => picking?.targets.find((t) => t.face && t.seatId === seat);

  const clickPerm = (perm: ArenaPermanent, card: CardDef, mine: boolean) => {
    const id = perm.instanceId;
    if (picking) {
      const target = picking.targets.find((t) => t.permanentId === id);
      if (target) picking.use(target);
      return;
    }
    if (blocking) {
      if (mine && state.combat.attackers.some((a) => canBlock(perm, a))) {
        setBlocks((prev) => prev.filter((b) => b.blockerId !== id));
        setBlocker((prev) => (prev === id ? null : id));
        return;
      }
      if (!mine && blocker) {
        // Only an attacker can be blocked; a tap beside it doesn't open anything.
        if (!state.combat.attackers.includes(id)) return;
        const by = me.battlefield.find((p) => p.instanceId === blocker);
        if (by && canBlock(by, id)) {
          setBlocks((prev) => [...prev, { attackerId: id, blockerId: blocker }]);
          setBlocker(null);
        }
        return;
      }
    }
    if (attackers && mine && arenaCanAttack(perm, state)) {
      setAttackers(attackers.includes(id) ? attackers.filter((a) => a !== id) : [...attackers, id]);
      return;
    }
    const actions = mine ? permActions(perm, card) : [];
    if (actions.length === 0) setSheet({ kind: 'READ', card, perm, owner: mine ? me.name : them.name });
    else {
      if (isTouch) actions.push({ id: 'read', title: 'Ler a carta', run: () => setSheet({ kind: 'READ', card, perm, owner: me.name }) });
      setMenu({ permId: id, name: card.name, actions: actions.map((a) => ({ ...a, run: () => (setMenu(null), a.run()) })) });
    }
  };
  const canBlock = (perm: ArenaPermanent, attackerId: string) => {
    const attacker = them.battlefield.find((p) => p.instanceId === attackerId);
    return Boolean(attacker && arenaCanBlock(perm, attacker, state));
  };

  const shownBlocks = blocking ? blocks : state.combat.blockers;
  const renderPerm = (perm: ArenaPermanent, mine: boolean, count = 1) => {
    const card = getArenaPermanentCardDef(perm);
    if (!card) return null;
    const id = perm.instanceId;
    const creature = isPermanentCurrentlyCreature(state, perm);
    const usable = mine && canAct && !picking && !attackers && !blocking && card.type !== 'LAND' ? permActions(perm, card).some((a) => !a.blocked) : false;
    return (
      <ArenaPermanentTile
        key={id}
        perm={perm}
        card={card}
        stats={creature ? arenaGetEffectiveStats(state, perm) : undefined}
        stackCount={count}
        facesUp={mine}
        isEnemy={!mine}
        isAttacking={state.combat.attackers.includes(id) || Boolean(attackers?.includes(id))}
        canBlockNow={blocking && mine && !blocks.some((b) => b.blockerId === id) && state.combat.attackers.some((a) => canBlock(perm, a))}
        isSelectedBlocker={blocker === id}
        isAssignedBlocker={shownBlocks.some((b) => b.blockerId === id)}
        isBlockableEnemyAttacker={Boolean(blocker && !mine && state.combat.attackers.includes(id))}
        blockersOnThisAttacker={shownBlocks.filter((b) => b.attackerId === id).length}
        isValidSpellTarget={targetIds.has(id) || Boolean(attackers && mine && !attackers.includes(id) && arenaCanAttack(perm, state))}
        abilityPill={usable ? { text: 'Usar', tone: 'bg-[#5ec2e6] text-[#06222e]' } : null}
        onClick={() => clickPerm(perm, card, mine)}
        onMouseEnter={() => !isTouch && setHover({ card, perm, owner: mine ? me.name : them.name })}
        onMouseLeave={() => setHover(null)}
      />
    );
  };

  const everything = [...me.battlefield, ...them.battlefield];
  const hostOf = (p: ArenaPermanent) => everything.find((h) => h.instanceId === (p.equippedToPermId ?? p.attachedToPermId));
  /** Auras and Equipment sit behind what they are on, whoever controls them. */
  const renderHost = (perm: ArenaPermanent, mine: boolean, count = 1) => {
    const worn = everything.filter((p) => hostOf(p) === perm);
    if (worn.length === 0) return renderPerm(perm, mine, count);
    return (
      <div key={perm.instanceId} className="duel-attached" data-many={worn.length > 2 || undefined}>
        {worn.map((p) => renderPerm(p, me.battlefield.includes(p)))}
        {renderPerm(perm, mine)}
      </div>
    );
  };

  /** Equal lands in the same state share a tile, unless one of them has to be told apart. */
  const renderSide = (mine: boolean) => {
    const battlefield = (mine ? me : them).battlefield.filter((p) => !hostOf(p));
    const front = battlefield.filter((p) => isPermanentCurrentlyCreature(state, p) || (p.counters?.loyalty ?? 0) > 0);
    const back = battlefield.filter((p) => !front.includes(p));
    const piles = new Map<string, ArenaPermanent[]>();
    for (const p of back) {
      const land = getArenaPermanentCardDef(p)?.type === 'LAND';
      const key = land && !everything.some((q) => hostOf(q) === p) ? `${p.cardId}|${p.tapped}|${targetIds.has(p.instanceId)}` : p.instanceId;
      piles.set(key, [...(piles.get(key) ?? []), p]);
    }
    const rows = [
      <div key="back" className="duel-row pvp-back" style={{ '--n': Math.max(piles.size, 6), '--tile': 'var(--tile-back)' } as React.CSSProperties}>
        {[...piles.values()].map((group) => renderHost(group[0], mine, group.length))}
      </div>,
      <div key="front" className="duel-row pvp-front" style={{ '--n': Math.max(front.length, 4), '--tile': 'var(--tile-front)' } as React.CSSProperties}>
        {front.map((p) => renderHost(p, mine))}
      </div>,
    ];
    return <div className="flex min-h-0 flex-1 flex-col justify-around px-3">{mine ? rows.reverse() : rows}</div>;
  };

  const seatStrip = (mine: boolean) => {
    const seat = mine ? me : them;
    const key = mine ? 'PLAYER' : 'AI_1';
    const face = faceTarget(key);
    const active = live && state.activeSeatId === key;
    const count = 'flex min-h-9 items-center gap-1 text-[15px] font-semibold tabular-nums text-slate-100';
    return (
      <div className={`flex items-center gap-x-3 px-3 sm:gap-x-5 ${mine ? '' : 'pr-14'}`}>
        <button
          type="button"
          disabled={!face}
          data-life-orb={key}
          onClick={() => face && picking?.use(face)}
          aria-label={`${seat.name}, ${seat.life} de vida${face ? ', escolher como alvo' : ''}`}
          className={`flex min-w-0 items-center gap-2 rounded-lg border px-2.5 py-1 ${
            face ? 'target-ring relative border-emerald-300 bg-emerald-900/50 ring-2 ring-emerald-300' : active ? 'border-[#d6a954] bg-[#d6a954]/15' : 'border-white/15 bg-black/50'
          }`}
        >
          <Heart className="h-4 w-4 shrink-0 fill-rose-500 text-rose-500" />
          <span className="text-xl font-black tabular-nums text-white">{seat.life}</span>
          <span className="truncate font-display text-base font-bold text-[#fbeecb]">{seat.name}</span>
        </button>
        <span data-opp-hand={mine ? undefined : key} className={count} title="Cartas na mão" aria-label={`${seat.hand.length} cartas na mão`}>
          <Hand className="h-4 w-4 text-slate-300" /> {seat.hand.length}
        </span>
        <span data-deck-pile={key} className={count} title="Grimório" aria-label={`${seat.deck.length} cartas no grimório`}>
          <BookOpen className="h-4 w-4 text-slate-300" /> {seat.deck.length}
        </span>
        <button type="button" className={`${count} hover:text-[#f2cf84]`} title="Cemitério" aria-label={`Cemitério de ${seat.name}, ${seat.graveyard.length} cartas`} onClick={() => setSheet({ kind: 'ZONE', seat: key, zone: 'graveyard' })}>
          <Skull className="h-4 w-4 text-slate-300" /> {seat.graveyard.length}
        </button>
        {seat.exile.length > 0 && (
          <button type="button" className={`${count} max-sm:hidden hover:text-[#f2cf84]`} title="Exílio" aria-label={`Exílio de ${seat.name}, ${seat.exile.length} cartas`} onClick={() => setSheet({ kind: 'ZONE', seat: key, zone: 'exile' })}>
            <X className="h-4 w-4 text-slate-300" /> {seat.exile.length}
          </button>
        )}
        {seat.commanderCardId && seat.commanderInZone && (
          <button
            type="button"
            onClick={() => {
              const card = cardOf(seat.commanderCardId!);
              if (mine && canAct && card && canCastCommanderSmart(state, 'PLAYER')) castCommander(card);
              else if (card) setSheet({ kind: 'READ', card, owner: 'Comandante' });
            }}
            className={`${count} ${mine && canAct && canCastCommanderSmart(state, 'PLAYER') ? 'rounded-lg border border-[#5ec2e6] px-2 text-[#bfe9fa]' : ''}`}
          >
            <Crown className="h-4 w-4 text-[#f2cf84]" /> <span className="max-sm:sr-only">Comandante</span>
          </button>
        )}
      </div>
    );
  };

  // ===== What the table waits for =====

  const top = state.stack[state.stack.length - 1];
  const walkers = them.battlefield.filter((p) => (p.counters?.loyalty ?? 0) > 0);
  const canSwing = free && state.stack.length === 0 && (state.phase === 'MAIN_1' || state.phase === 'COMBAT_DECLARE_ATTACKERS') && me.battlefield.some((p) => arenaCanAttack(p, state));
  const away = presence?.theirAwaySec ?? 0;

  let message: string;
  let buttons: React.ReactNode = null;
  if (picking) {
    message = picking.title;
    buttons = (
      <>
        {picking.optional && <GameButton onClick={() => picking.use()}>Sem alvo</GameButton>}
        <GameButton variant="ghost" onClick={() => setAsk(null)}>
          Cancelar
        </GameButton>
      </>
    );
  } else if (attackers) {
    message = attackers.length === 0 ? 'Escolha quem ataca' : `${attackers.length} atacando`;
    const swing = (planeswalkerId?: string) => act({ action: 'attack', attackerIds: attackers, planeswalkerId });
    buttons = (
      <>
        {attackers.length === 0 ? (
          <GameButton onClick={() => setAttackers(me.battlefield.filter((p) => arenaCanAttack(p, state)).map((p) => p.instanceId))}>Todas</GameButton>
        ) : (
          <>
            <GameButton variant="primary" disabled={busy} onClick={() => swing()}>
              <Swords className="h-4 w-4" /> Atacar {them.name}
            </GameButton>
            {walkers.map((w) => (
              <GameButton key={w.instanceId} disabled={busy} onClick={() => swing(w.instanceId)}>
                Atacar {getArenaPermanentCardDef(w)?.name}
              </GameButton>
            ))}
          </>
        )}
        <GameButton variant="ghost" onClick={() => setAttackers(null)}>
          Cancelar
        </GameButton>
      </>
    );
  } else if (choice) {
    message = 'Faça a sua escolha';
    buttons = choiceHidden && (
      <GameButton variant="primary" onClick={() => setChoiceHidden(false)}>
        Voltar à escolha
      </GameButton>
    );
  } else if (waiting?.mine) {
    if (waiting.kind === 'BLOCK') {
      message = blocker ? 'Toque no atacante que ela bloqueia' : `${them.name} ataca. Toque na sua criatura para bloquear`;
      buttons = (
        <GameButton variant="primary" disabled={busy} onClick={() => act({ action: 'block', blockers: blocks })}>
          <Shield className="h-4 w-4" /> {blocks.length > 0 ? `Confirmar ${blocks.length} ${blocks.length === 1 ? 'bloqueio' : 'bloqueios'}` : 'Não bloquear'}
        </GameButton>
      );
    } else {
      message = waiting.kind === 'STACK' ? `${them.name}: ${top?.cardName ?? 'mágica'}. Quer responder?` : waiting.kind === 'TRICK' ? 'Antes do dano: quer usar algo?' : `${them.name} vai passar o turno. Quer usar algo?`;
      buttons = (
        <GameButton variant="primary" disabled={busy} onClick={() => act({ action: 'pass' })}>
          {waiting.kind === 'STACK' ? 'Deixar resolver' : waiting.kind === 'TRICK' ? 'Ir para o dano' : 'Passar'}
        </GameButton>
      );
    }
  } else if (waiting) {
    message = waiting.kind === 'BLOCK' ? `${rival} escolhe os bloqueios` : waiting.kind === 'CHOICE' ? `${rival} está escolhendo` : `${rival} pode responder`;
    buttons = presence?.canForce && (
      <GameButton disabled={busy} onClick={() => act({ action: 'pass' })}>
        Seguir sem esperar
      </GameButton>
    );
  } else if (myTurn) {
    message = state.phase === 'COMBAT_DECLARE_ATTACKERS' ? 'Outro combate' : 'Sua vez';
    buttons = (
      <>
        {canSwing && (
          <GameButton disabled={busy} onClick={() => setAttackers([])}>
            <Swords className="h-4 w-4" /> Atacar
          </GameButton>
        )}
        {state.phase === 'COMBAT_DECLARE_ATTACKERS' && (
          <GameButton disabled={busy} onClick={() => act({ action: 'skip_attack' })}>
            Não atacar
          </GameButton>
        )}
        <GameButton variant="primary" disabled={busy} onClick={() => act({ action: 'end_turn' })}>
          Passar turno
        </GameButton>
      </>
    );
  } else message = `Vez de ${rival}`;

  const notice = offline ? 'Sem conexão. Tentando voltar' : away > 20 && room.status !== 'FINISHED' ? `${rival} está sem conexão há ${away < 120 ? `${away} s` : `${Math.floor(away / 60)} min`}` : null;
  const won = state.winnerTeam === me.teamId;
  const emote = room.lastEmote && Date.now() - room.lastEmote.at < 7000 ? room.lastEmote : null;
  const iconButton = 'flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-black/60 text-slate-200 hover:border-[#c99a45] hover:text-[#f2cf84]';

  return (
    <TokenArtsProvider state={state}>
    <div ref={stageRef} className="pvp-table">
      <SeatGround battlefield={them.battlefield} mine={false} />
      <SeatGround battlefield={me.battlefield} mine />
      {!room.opening && <CombatStageFx key={room.currentGame} containerRef={stageRef} eventQueue={state.eventQueue} speed="1x" skipFirst />}
      <div ref={layerRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-[35] overflow-hidden" />
      {live && <TurnBanner key={`${room.currentGame}-${state.turn}-${state.activeSeatId}`} turn={state.turn} name={them.name} isPlayer={myTurn} isAlly={myTurn} />}
      {/* Rival */}
      <div className="pt-2">{seatStrip(false)}</div>
      {renderSide(false)}

      {/* The line between both sides: what is happening and what can be done. */}
      <div className="relative z-30 flex min-h-14 flex-wrap items-center justify-center gap-x-4 gap-y-1.5 border-y border-[#c99a45]/35 bg-black/65 px-3 py-1.5" role="status">
        <p className="text-center font-display text-[17px] font-bold leading-tight text-[#fbeecb]">
          {message}
          {notice && <span className="block font-sans text-sm font-normal text-amber-200">{notice}</span>}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {buttons}
          {presence?.canClaim && (
            <GameButton variant="primary" disabled={busy} onClick={() => act({ action: 'claim_win' })}>
              Ficar com a vitória
            </GameButton>
          )}
        </div>
      </div>

      {renderSide(true)}
      <div className="pb-1">{seatStrip(true)}</div>

      {/* Hand */}
      <div className="duel-hand" style={{ '--n': me.hand.length + (me.adventureReady?.length ?? 0) + yardLands(state, 'PLAYER').length + (topPlay ? 1 : 0) } as React.CSSProperties}>
        {me.hand.map((handId, i) => {
          const card = cardOf(handId);
          if (!card) return null;
          const options = handOptions(handId);
          const playable = live && options.some((o) => !o.reason);
          return (
            <button
              key={handId}
              type="button"
              aria-label={card.name}
              data-hand-card={card.id}
              data-hand-id={handId}
              data-playable={playable || undefined}
              onMouseEnter={() => !isTouch && setHover({ card, owner: 'Sua mão' })}
              onMouseLeave={() => setHover(null)}
              onClick={() => {
                setHover(null);
                const ready = options.filter((o) => !o.reason);
                if (isTouch) setSheet({ kind: 'READ', card, owner: 'Sua mão', handId });
                else if (options.length === 1 && ready.length === 1 && !ready[0].warning) ready[0].use();
                else setSheet({ kind: 'HAND', handId });
              }}
              style={{ '--fan': i - (me.hand.length - 1) / 2 } as React.CSSProperties}
              className={`duel-hand-card shrink-0 rounded-[7px] ${playable ? 'is-playable shadow-[0_0_18px_rgba(56,189,248,0.75)] ring-2 ring-[#38bdf8]' : ''}`}
            >
              <RealMtgCard card={card} size="normal" disableHoverZoom />
            </button>
          );
        })}
        {(me.adventureReady ?? []).map((cardId, i) => {
          const card = cardOf(cardId);
          const ready = canAct && canCastAdventurer(state, 'PLAYER', cardId);
          return card ? (
            <button
              key={`adv_${cardId}_${i}`}
              type="button"
              aria-label={`${card.name}, no exílio depois da Aventura`}
              onClick={() => (ready ? act({ action: 'cast_adventurer', cardId }) : setSheet({ kind: 'READ', card, owner: 'Exílio, depois da Aventura' }))}
              style={{ '--fan': (me.hand.length + 1) / 2 + i } as React.CSSProperties}
              className={`duel-hand-card shrink-0 rounded-[7px] ${ready ? 'is-playable ring-2 ring-[#f2cf84]' : 'opacity-60'}`}
            >
              <RealMtgCard card={card} size="normal" disableHoverZoom />
            </button>
          ) : null;
        })}
        {topPlay && (
          <button
            type="button"
            aria-label={topPlay.cost === null ? `${topPlay.card.name}, no topo do grimório` : `Jogar ${topPlay.card.name} do topo do grimório`}
            onClick={() => {
              const { card, cost } = topPlay;
              const base = { action: 'play_graveyard', fromTop: true, cardId: card.id };
              if (cost === null || !canAct) setSheet({ kind: 'READ', card, owner: 'Topo do seu grimório' });
              else if (card.type === 'LAND') act(base);
              else beginSpell(card, cost, base);
            }}
            style={{ '--fan': (me.hand.length + 1) / 2 + (me.adventureReady?.length ?? 0) + yardLands(state, 'PLAYER').length } as React.CSSProperties}
            className={`duel-hand-card relative shrink-0 rounded-[7px] ${topPlay.cost !== null && canAct ? 'is-playable ring-2 ring-[#f2cf84]' : 'opacity-60'}`}
          >
            <RealMtgCard card={topPlay.card} size="normal" disableHoverZoom />
            <span className="absolute inset-x-1 top-6 rounded bg-sky-800 px-1 py-0.5 text-center text-[11px] font-bold text-white">Topo do grimório</span>
          </button>
        )}
        {yardLands(state, 'PLAYER').map((cardId, i) => {
          const card = cardOf(cardId);
          const ready = canAct && canPlayYardLand(state, 'PLAYER', cardId);
          return card ? (
            <button
              key={`yard_${cardId}`}
              type="button"
              aria-label={`Jogar ${card.name} do cemitério`}
              onClick={() => (ready ? act({ action: 'play_yard_land', cardId }) : setSheet({ kind: 'READ', card, owner: 'Seu cemitério' }))}
              style={{ '--fan': (me.hand.length + 1) / 2 + (me.adventureReady?.length ?? 0) + i } as React.CSSProperties}
              className={`duel-hand-card shrink-0 rounded-[7px] ${ready ? 'is-playable ring-2 ring-[#f2cf84]' : 'opacity-60'}`}
            >
              <RealMtgCard card={card} size="normal" disableHoverZoom />
              <span className="absolute inset-x-1 top-6 rounded bg-emerald-800 px-1 py-0.5 text-center text-[11px] font-bold text-white">No cemitério</span>
            </button>
          ) : null;
        })}
      </div>

      {/* Tools */}
      <div className="absolute right-2 top-1.5 z-40 flex flex-col items-end gap-1.5">
        <button type="button" aria-label="Conversa e opções" aria-expanded={emotes} onClick={() => setEmotes(!emotes)} className={iconButton}>
          <MessageCircle className="h-5 w-5" />
        </button>
        {emotes && (
          <div className="w-52 space-y-1.5 rounded-xl border border-[#c99a45]/60 bg-panel p-2.5 shadow-2xl">
            <p className="px-1 text-sm text-slate-300">
              Turno {state.turn}. Jogo {room.currentGame}: {room.myWins} a {room.theirWins}
            </p>
            {EMOTES.map((text) => (
              <button
                key={text}
                type="button"
                onClick={() => {
                  setEmotes(false);
                  void send({ action: 'emote', emote: text });
                }}
                className="block min-h-10 w-full rounded-lg px-3 text-left text-[15px] text-white hover:bg-white/10"
              >
                {text}
              </button>
            ))}
            <div className="flex gap-1.5 border-t border-white/10 pt-2">
              <button type="button" aria-label="Histórico da partida" onClick={() => (setEmotes(false), setSheet({ kind: 'LOG' }))} className={`${iconButton} flex-1`}>
                <ScrollText className="h-5 w-5" />
              </button>
              <button type="button" aria-label="Desistir" onClick={() => (setEmotes(false), setSheet({ kind: 'CONCEDE' }))} className={`${iconButton} flex-1 hover:!border-rose-400 hover:!text-rose-300`}>
                <Flag className="h-5 w-5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {emote && (
        <p className={`pointer-events-none absolute left-1/2 z-40 -translate-x-1/2 rounded-full border border-[#f2cf84]/70 bg-panel px-4 py-1.5 text-base font-semibold text-white shadow-xl ${emote.from === room.myName ? 'bottom-[30%]' : 'top-16'}`}>
          {emote.from}: {emote.text}
        </p>
      )}

      {/* Stack */}
      {state.stack.length > 0 && (
        <ol className="absolute right-2 top-1/2 z-40 flex -translate-y-1/2 flex-col-reverse gap-1.5" aria-label="Pilha">
          {state.stack.slice(-4).map((item, i, list) => {
            const card = cardOf(item.cardId);
            return (
              <li key={item.id} className={`flex w-40 items-center gap-2 rounded-lg border bg-panel/95 p-1.5 shadow-xl sm:w-56 ${i === list.length - 1 ? 'border-[#f2cf84]' : 'border-white/15 opacity-75'}`}>
                {card && (
                  <button type="button" aria-label={`Ler ${item.cardName}`} onClick={() => setSheet({ kind: 'READ', card, owner: state.seats[item.controller].name })} className="w-11 shrink-0 sm:w-14">
                    <RealMtgCard card={card} size="small" disableHoverZoom />
                  </button>
                )}
                <span className="min-w-0 text-sm leading-tight text-slate-200">
                  <strong className="block truncate text-white">{item.cardName}</strong>
                  {item.controller === 'PLAYER' ? 'Você' : state.seats[item.controller].name}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {error && (
        <p role="alert" className="absolute bottom-[26%] left-1/2 z-50 w-max max-w-[92vw] -translate-x-1/2 rounded-lg border border-rose-400/60 bg-rose-950 px-4 py-2 text-[15px] text-rose-50 shadow-xl">
          {error}
        </p>
      )}

      {/* Questions and reading */}
      {choice && !choiceHidden && <ChoiceDialog key={state.pendingHandReveal?.id ?? state.pendingScry?.id} state={state} busy={busy} onAnswer={(answer) => act({ action: 'answer', ...answer })} onHide={() => setChoiceHidden(true)} onRead={(card) => setSheet({ kind: 'READ', card, owner: 'Escolha' })} />}
      {menu && <AbilityActionMenu cardName={menu.name} actions={menu.actions} permId={menu.permId} onClose={() => setMenu(null)} />}
      {hover && !sheet && !ask && !menu && !room.opening && (
        <ArenaInspectOverlay narrow card={hover.card} seatName={hover.owner} stats={hover.perm && isPermanentCurrentlyCreature(state, hover.perm) ? arenaGetEffectiveStats(state, hover.perm) : undefined} counters={hover.perm?.counters} isToken={hover.perm?.isToken} tokenArts={tokenArtsOf(state, hover.perm)} />
      )}
      {sheet?.kind === 'READ' && (
        <ArenaInspectOverlay
          touch
          card={sheet.card}
          seatName={sheet.owner}
          stats={sheet.perm && isPermanentCurrentlyCreature(state, sheet.perm) ? arenaGetEffectiveStats(state, sheet.perm) : undefined}
          counters={sheet.perm?.counters}
          isToken={sheet.perm?.isToken}
          tokenArts={tokenArtsOf(state, sheet.perm)}
          onCloseMobile={() => setSheet(null)}
          action={(() => {
            if (!sheet.handId || !me.hand.includes(sheet.handId) || room.opening) return undefined;
            const handId = sheet.handId;
            const options = handOptions(handId);
            const ready = options.filter((o) => !o.reason);
            return {
              label: sheet.card.type === 'LAND' ? 'Baixar terreno' : 'Jogar carta',
              reason: ready.length === 0 ? options[0]?.reason : undefined,
              play: () => (options.length === 1 && !options[0].warning ? options[0].use() : setSheet({ kind: 'HAND', handId })),
            };
          })()}
        />
      )}
      {sheet?.kind === 'HAND' && cardOf(sheet.handId) && <HandPlaySheet card={cardOf(sheet.handId)!} options={handOptions(sheet.handId)} onClose={() => setSheet(null)} />}
      {ask?.kind === 'X' && <XValuePicker cardName={ask.card.name} max={ask.max} life={ask.life} onPick={ask.use} onClose={() => setAsk(null)} />}
      {ask?.kind === 'MODE' && (
        <Dialog title={ask.card.name} onClose={() => setAsk(null)}>
          <p className="text-[15px] text-slate-300">Escolha um.</p>
          {ask.modes.map((m, i) => {
            const blocked = !canCastSpellAtTarget(state, 'PLAYER', ask.card, undefined, i);
            return (
              <button key={`${m.label}_${i}`} type="button" disabled={blocked} onClick={() => ask.use(i)} className="w-full rounded-lg border border-white/20 bg-white/5 px-3 py-2.5 text-left text-[15px] text-white hover:border-[#d6a954] disabled:opacity-45">
                {m.text || m.label}
                {blocked && <span className="block text-sm text-rose-200">Sem alvo agora.</span>}
              </button>
            );
          })}
        </Dialog>
      )}
      {sheet?.kind === 'ZONE' && <Zone state={state} seat={sheet.seat} zone={sheet.zone} canAct={canAct} onClose={() => setSheet(null)} onRead={(card) => setSheet({ kind: 'READ', card, owner: state.seats[sheet.seat].name })} onPlay={(base) => { setSheet(null); act(base); }} onSpell={beginSpell} onAbility={beginAbility} />}
      {sheet?.kind === 'LOG' && (
        <Dialog title="Histórico" onClose={() => setSheet(null)}>
          <ol className="max-h-[60dvh] space-y-1.5 overflow-y-auto text-[15px] leading-snug text-slate-200">
            {[...state.log].reverse().map((line, i) => (
              <li key={i} className={line.startsWith('---') ? 'pt-1 font-bold text-[#f2cf84]' : ''}>
                {line.replace(/^-+\s*|\s*-+$/g, '')}
              </li>
            ))}
          </ol>
        </Dialog>
      )}
      {sheet?.kind === 'CONCEDE' && (
        <Dialog title="Desistir deste jogo?" onClose={() => setSheet(null)}>
          <p className="text-[15px] text-slate-200">{rival} fica com a vitória.</p>
          <div className="flex gap-2">
            <GameButton variant="danger" className="flex-1 justify-center" onClick={() => act({ action: 'concede' })}>
              Desistir
            </GameButton>
            <GameButton variant="ghost" className="flex-1 justify-center" onClick={() => setSheet(null)}>
              Continuar
            </GameButton>
          </div>
        </Dialog>
      )}

      {/* Before and after */}
      {room.opening && room.status === 'PLAYING' &&
        (state.mulligan.status === 'DONE' ? (
          <div className="pregame-stage">
            <div className="text-center">
              <p className="font-display text-2xl font-extrabold text-[#fbeecb]">Esperando {rival} escolher a mão</p>
              {notice && <p className="mt-2 text-base text-amber-200">{notice}</p>}
              {presence?.canClaim && (
                <GameButton variant="primary" className="mx-auto mt-4" onClick={() => act({ action: 'claim_win' })}>
                  Ficar com a vitória
                </GameButton>
              )}
            </div>
          </div>
        ) : (
          <MulliganOverlay
            arena={choosingBottom ? { ...state, mulligan: { ...state.mulligan, status: 'PLAYER_BOTTOM' } } : state}
            picked={bottom}
            onPick={(id) => setBottom((prev) => (prev.includes(id) ? prev.filter((b) => b !== id) : prev.length < state.mulligan.cardsToBottom ? [...prev, id] : prev))}
            onMulligan={() => {
              setBottom([]);
              act({ action: 'mulligan' });
            }}
            onKeep={(ids) => {
              if (!ids && state.mulligan.cardsToBottom > 0) {
                setChoosingBottom(true);
                return;
              }
              setChoosingBottom(false);
              setBottom([]);
              act({ action: 'keep', bottomIds: ids ?? [] });
            }}
            onRead={(card, side) => (card ? (side ? setHover({ card, side }) : setSheet({ kind: 'READ', card, owner: 'Sua mão' })) : setHover(null))}
            onPointerDown={() => undefined}
            isTouch={isTouch}
            shouldIgnoreClick={() => false}
          />
        ))}
      {room.opening && hover?.side && !isTouch && <ArenaInspectOverlay card={hover.card} textSide={hover.side} />}

      {room.status === 'SIDEBOARDING' && (
        <SideboardModal
          key={room.currentGame}
          seriesFormat={room.seriesFormat}
          nextGameNumber={room.currentGame + 1}
          playerWins={room.myWins}
          opponentWins={room.theirWins}
          opponentName={rival}
          initialMainIds={room.myMainDeck}
          initialSideboardIds={room.mySideboard}
          waitingForRival={room.iAmReady}
          onConfirm={(nextMainIds) => act({ action: 'sideboard', nextMainIds })}
        />
      )}
      {room.status === 'SIDEBOARDING' && presence?.canClaim && (
        <div className="fixed inset-x-0 bottom-4 z-[90] flex justify-center">
          <GameButton variant="primary" onClick={() => act({ action: 'claim_win' })}>
            {rival} saiu: ficar com a vitória
          </GameButton>
        </div>
      )}
      {room.status === 'FINISHED' && sheet?.kind !== 'LOG' && <Result room={room} won={won} state={state} away={away > 20} busy={busy} onRematch={() => act({ action: 'rematch' })} onLog={() => setSheet({ kind: 'LOG' })} onLeave={() => void leave()} />}
    </div>
    </TokenArtsProvider>
  );
}

function Dialog({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[84] flex items-center justify-center bg-black/75 p-4" onClick={onClose}>
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className="max-h-[90dvh] w-full max-w-md space-y-3 overflow-y-auto rounded-2xl border border-[#c99a45]/70 bg-panel p-5 shadow-2xl outline-none">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-xl font-extrabold text-[#fbeecb]">{title}</h2>
          <button type="button" aria-label="Fechar" onClick={onClose} className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Graveyard or exile; from my own graveyard, what can be used from there. */
function Zone({
  state,
  seat,
  zone,
  canAct,
  onClose,
  onRead,
  onPlay,
  onSpell,
  onAbility,
}: {
  state: ArenaDuelState;
  seat: 'PLAYER' | 'AI_1';
  zone: 'graveyard' | 'exile';
  canAct: boolean;
  onClose: () => void;
  onRead: (card: CardDef) => void;
  /** Lands: nothing else to ask. */
  onPlay: (base: Payload) => void;
  onSpell: (card: CardDef, cost: string, base: Payload) => void;
  onAbility: (card: CardDef, ability: ParsedActivatedAbility, base: Payload) => void;
}) {
  const ids = state.seats[seat][zone];
  const button = 'min-h-10 w-full rounded-lg border border-[#5ec2e6]/60 bg-[#0f3344] px-2 text-sm font-bold text-[#d8f3ff] disabled:border-white/10 disabled:bg-white/5 disabled:text-slate-400';
  return (
    <Dialog title={`${zone === 'graveyard' ? 'Cemitério' : 'Exílio'} de ${state.seats[seat].name}`} onClose={onClose}>
      {ids.length === 0 && <p className="text-[15px] text-slate-300">Vazio.</p>}
      <ul className="grid grid-cols-3 gap-2.5">
        {ids
          .map((id, index) => ({ id, index }))
          .reverse()
          .map(({ id, index }) => {
            const card = cardOf(id);
            if (!card) return null;
            const own = seat === 'PLAYER' && zone === 'graveyard';
            const base = { action: 'play_graveyard', graveyardIndex: index, cardId: card.id };
            const flashback = own ? getFlashbackCost(state, 'PLAYER', card) : null;
            const escape = own ? getEscapeCost(state, 'PLAYER', card)?.manaCost : null;
            const cast = getYardCard(card);
            return (
              <li key={`${id}_${index}`} className="space-y-1.5">
                <button type="button" aria-label={`Ler ${card.name}`} onClick={() => onRead(card)} className="block w-full">
                  <RealMtgCard card={card} size="small" disableHoverZoom />
                </button>
                {flashback && (
                  <button type="button" className={button} disabled={!canAct || !arenaCanAffordWithAutoTap(state, 'PLAYER', { ...cast, manaCost: flashback })} onClick={() => onSpell(cast, flashback, base)}>
                    {cast === card ? 'Conjurar daqui' : `Conjurar ${cast.name}`}
                  </button>
                )}
                {typeof escape === 'string' && (
                  <button type="button" className={button} disabled={!canAct || !arenaCanAffordWithAutoTap(state, 'PLAYER', { ...card, manaCost: escape })} onClick={() => (card.type === 'LAND' ? onPlay({ ...base, yardKind: 'ESCAPE' }) : onSpell(card, escape, { ...base, yardKind: 'ESCAPE' }))}>
                    {card.type === 'LAND' ? 'Jogar daqui' : flashback ? 'Escapar' : 'Conjurar daqui'}
                  </button>
                )}
                {(own ? getZoneAbilities(card) : [])
                  .filter((ab) => ab.zone !== 'HAND')
                  .map((ab) => (
                    <button key={ab.id} type="button" className={button} title={getAbilityDisplay(ab).detail} disabled={!canAct || Boolean(zoneAbilityBlock(state, 'PLAYER', id, ab))} onClick={() => onAbility(card, ab, base)}>
                      {getAbilityDisplay(ab).title}
                    </button>
                  ))}
              </li>
            );
          })}
      </ul>
    </Dialog>
  );
}

function Result({ room, won, state, away, busy, onRematch, onLog, onLeave }: { room: PvpRoomView; won: boolean; state: ArenaDuelState; away: boolean; busy: boolean; onRematch: () => void; onLog: () => void; onLeave: () => void }) {
  useEffect(() => playSfx(won ? 'VICTORY' : 'DEFEAT'), [won]);
  const { PLAYER: me, AI_1: them } = state.seats;
  const left = state.log.findLast((l) => /saiu da partida|desistiu/.test(l));
  return (
    <DuelResult
      won={won}
      title={won ? 'Você venceu' : 'Você perdeu'}
      subtitle={left ?? (room.counted ? 'O resultado entrou no placar dos dois.' : room.career ? '' : 'Só partidas entre duas contas contam no placar.')}
      mana={getColorsMana([...new Set(me.battlefield.flatMap((p) => getFxCard(p.cardId)?.colors ?? []))])}
      me={{ name: room.myName, portrait: me.portraitUrl }}
      rival={{ name: room.theirName ?? 'Visitante', portrait: them.portraitUrl }}
      facts={[
        { label: 'jogos', value: `${room.myWins} a ${room.theirWins}` },
        { label: state.turn === 1 ? 'turno' : 'turnos', value: state.turn },
        { label: 'sua vida', value: Math.max(0, me.life) },
      ]}
      actions={
        <GameButton variant="primary" size="lg" disabled={busy || room.iAmReady || away} onClick={onRematch}>
          {away ? `${room.theirName} saiu` : room.iAmReady ? `Esperando ${room.theirName}` : room.theyAreReady ? 'Aceitar revanche' : 'Pedir revanche'}
        </GameButton>
      }
      tools={
        <>
          <GameButton variant="ghost" onClick={onLog}>
            <Layers className="h-4 w-4" /> Histórico
          </GameButton>
          <GameButton variant="ghost" onClick={onLeave}>
            Sair
          </GameButton>
        </>
      }
    >
      {room.career && <CareerPvpPrize key={room.career.matchId} match={{ ...room.career, won, turns: state.turn, rivalName: room.theirName ?? 'Visitante' }} />}
    </DuelResult>
  );
}
