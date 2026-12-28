'use client';

import { memo, useState } from 'react';
import {
  Crosshair,
  Eye,
  Flame,
  Heart,
  RotateCw,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Wind,
  Zap,
} from 'lucide-react';
import type { AttackerMatchupPreview } from '@/engine/arenaAutomation';
import type { ArenaPermanent } from '@/engine/arenaDuel';
import {
  resolveCardKeywordEntries,
  type KeywordIconId,
} from '@/engine/keywordGlossary';
import {
  formatRomanChapter,
  getPermanentSubtype,
  getSagaMaxChapter,
} from '@/engine/permanentTypes';
import {
  getStationThreshold,
  isRoomCard,
  isVorinclexTransformCard,
} from '@/engine/mtgAdvancedMechanics';
import { getScryfallCardImageUrl } from '@/engine/scryfallArt';
import { getTokenArtUrl } from '@/engine/tokenArt';
import type { CardDef, ManaColor } from '@/engine/types';
import { ManaText } from './ManaText';
import { MtgManaIcon } from './MtgManaIcon';

export function KeywordSvgIcon({
  id,
  className = 'h-3 w-3',
}: {
  id: KeywordIconId;
  className?: string;
}) {
  switch (id) {
    case 'FLYING':
      return <Wind className={className} />;
    case 'REACH':
      return <Crosshair className={className} />;
    case 'TRAMPLE':
      return <Swords className={className} />;
    case 'FIRST_STRIKE':
      return <Zap className={className} />;
    case 'VIGILANCE':
      return <Eye className={className} />;
    case 'DEATHTOUCH':
      return <Skull className={className} />;
    case 'LIFELINK':
      return <Heart className={className} />;
    case 'HASTE':
      return <Flame className={className} />;
    case 'SHIELD':
    case 'INDESTRUCTIBLE':
    case 'DEFENDER':
      return <Shield className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}

function getArenaFrameGradient(card: CardDef): string {
  if (card.type === 'LAND') {
    if (card.rulesId === 'LAND_ADD_W') return 'from-[#ebe3cf] to-[#b5a789] border-[#e8dec5]';
    if (card.rulesId === 'LAND_ADD_U') return 'from-[#367cb8] to-[#1a4369] border-[#5aa7e3]';
    if (card.rulesId === 'LAND_ADD_B') return 'from-[#4c4654] to-[#231f28] border-[#786e85]';
    if (card.rulesId === 'LAND_ADD_R') return 'from-[#b5472f] to-[#6e2415] border-[#df6e52]';
    if (card.rulesId === 'LAND_ADD_G') return 'from-[#2e7c4d] to-[#18472b] border-[#4eb876]';
    return 'from-[#8a7c68] to-[#4d453a] border-[#b5a68e]';
  }
  if (card.type === 'ARTIFACT') {
    return 'from-[#7f8c9a] to-[#3f4854] border-[#a8b6c4]';
  }
  if (card.colors.length >= 2) {
    return 'from-[#c9a34c] to-[#7a5d1f] border-[#e6c46e]';
  }
  switch (card.colors[0]) {
    case 'W':
      return 'from-[#e8e1cc] to-[#b5aa8d] border-[#f2ecd9]';
    case 'U':
      return 'from-[#2c79b8] to-[#163f66] border-[#58aef0]';
    case 'B':
      return 'from-[#4b4354] to-[#1f1b24] border-[#7d718c]';
    case 'R':
      return 'from-[#bf462a] to-[#6e2112] border-[#ec6c4e]';
    case 'G':
      return 'from-[#2c7a48] to-[#164527] border-[#4bb572]';
    default:
      return 'from-[#7d8896] to-[#3c434f] border-[#a4b0bf]';
  }
}

export interface ArenaPermanentTileProps {
  perm: ArenaPermanent;
  card: CardDef;
  stats?: { power: number; toughness: number };
  /** Bottom-half seats: attackers step up toward the centre line instead of down. */
  facesUp?: boolean;
  stackCount?: number;
  /** Every permanent shown by this tile when it stands for a pile of copies. */
  memberIds?: string;
  isAttacking?: boolean;
  isEnemy?: boolean;
  canTapMana?: boolean;
  canBlockNow?: boolean;
  isAssignedBlocker?: boolean;
  isSelectedBlocker?: boolean;
  isBlockableEnemyAttacker?: boolean;
  blockersOnThisAttacker?: number;
  isValidSpellTarget?: boolean;
  isFxHighlighted?: boolean;
  matchupPreview?: AttackerMatchupPreview;
  abilityPill?: { text: string; tone: string } | null;
  loyaltyQuickActions?: Array<{
    mode: string;
    costLabel: string;
    canPay: boolean;
    title: string;
    onActivate: () => void;
  }>;
  equippedLabel?: string | null;
  onClick?: () => void;
  onPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

/**
 * Authentic MTG Arena Battlefield Permanent Tile:
 * - Square/landscape art-crop focus (zero cramped micro-text!)
 * - Crisp top title strip, bottom-right bold P/T box, bottom-left keyword icons
 * - Subtle Arena tapped angle (~9 deg) + curved tap arrow (never ugly 90 deg overlap!)
 * - Glowing cyan blocker aura, fiery attack chevron, circular counter badge & tight land stack
 */
export const ArenaPermanentTile = memo(function ArenaPermanentTile({
  perm,
  card,
  stats,
  facesUp,
  stackCount = 1,
  memberIds,
  isAttacking = false,
  isEnemy = false,
  canTapMana = false,
  canBlockNow = false,
  isAssignedBlocker = false,
  isSelectedBlocker = false,
  isBlockableEnemyAttacker = false,
  blockersOnThisAttacker = 0,
  isValidSpellTarget = false,
  isFxHighlighted = false,
  matchupPreview,
  abilityPill = null,
  loyaltyQuickActions,
  equippedLabel = null,
  onClick,
  onPointerDown,
  onMouseEnter,
  onMouseLeave,
}: ArenaPermanentTileProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [fullCardFailed, setFullCardFailed] = useState(false);
  const [tokenArtFailed, setTokenArtFailed] = useState(false);
  const isToken = Boolean(perm.isToken || card.id.startsWith('token-'));
  // MTG Arena style: battlefield permanents show their art in a coloured frame; the
  // full card face is one hover away and only stands in when the art is unavailable.
  const fullCardUrl =
    !isToken && card.type !== 'LAND' && imgFailed && !fullCardFailed
      ? getScryfallCardImageUrl(card.id, 'small')
      : null;
  const tokenArtUrl =
    isToken && !tokenArtFailed
      ? (getTokenArtUrl(card)?.replace('/normal/', '/art_crop/') ?? null)
      : null;
  const faceUrl = fullCardUrl;
  const artUrl =
    !isToken && !imgFailed ? getScryfallCardImageUrl(card.id, 'art_crop') : null;
  const isLand = card.type === 'LAND';
  const subtype = isToken ? 'NONE' : getPermanentSubtype(card);
  const isCrewedVehicle = subtype === 'VEHICLE' && Boolean(perm.isCrewedThisTurn);
  const isPlaneswalker =
    (perm.counters?.loyalty ?? 0) > 0 ||
    card.keywords.some((k) => k.toLowerCase() === 'planeswalker');
  const isNonCreaturePw =
    isPlaneswalker && card.id !== 'gideon-blackblade';
  const isCreature = (card.type === 'CREATURE' && !isNonCreaturePw) || isCrewedVehicle;
  const frameCls = getArenaFrameGradient(card);

  const tokenVisual = (() => {
    const n = card.name.toLowerCase();
    if (n.includes('anjo') || n.includes('angel')) {
      return { bg: 'from-amber-200/35 via-amber-500/20 to-slate-950', emoji: '🪽', accent: 'text-amber-200' };
    }
    if (n.includes('zumbi') || n.includes('zombie')) {
      return { bg: 'from-purple-700/45 via-slate-900 to-black', emoji: '💀', accent: 'text-purple-200' };
    }
    if (n.includes('besta') || n.includes('beast')) {
      return { bg: 'from-emerald-600/45 via-emerald-950 to-black', emoji: '🐾', accent: 'text-emerald-200' };
    }
    if (n.includes('vorme') || n.includes('wurm')) {
      return { bg: 'from-slate-500/45 via-zinc-900 to-black', emoji: '⚙️', accent: 'text-slate-200' };
    }
    if (n.includes('soldado') || n.includes('soldier')) {
      return { bg: 'from-amber-100/30 via-slate-800 to-slate-950', emoji: '🛡️', accent: 'text-amber-100' };
    }
    return { bg: 'from-sky-500/35 via-slate-900 to-black', emoji: '✨', accent: 'text-sky-200' };
  })();

  const kwEntries = resolveCardKeywordEntries(card.keywords, {
    hasShieldCounter: (perm.counters?.shield ?? 0) > 0,
    rulesId: card.rulesId,
  });

  const baseP = card.power ?? 0;
  const baseT = card.toughness ?? 0;
  const effP = stats?.power ?? baseP;
  const effT = stats?.toughness ?? baseT;
  const isBuffed = isCreature && (effP > baseP || effT > baseT);
  const isDamaged = isCreature && effT < baseT;

  const plusCounters = perm.counters?.plusOne ?? 0;
  const minusCounters = perm.counters?.minusOne ?? 0;
  const shieldCounters = perm.counters?.shield ?? 0;
  const loyaltyCounters = perm.counters?.loyalty ?? 0;
  const chargeCounters = perm.counters?.charge ?? 0;
  const stunCounters = perm.counters?.stun ?? 0;
  const hasTempHexproof = Boolean(
    perm.tempKeywords?.some((k) => k.toLowerCase() === 'hexproof')
  );

  // Planeswalker ultimate readiness (costLabel <= -6 and canPay)
  const hasReadyUltimate = Boolean(
    loyaltyQuickActions &&
      loyaltyQuickActions.some((act) => {
        const isPlus = act.costLabel.startsWith('+');
        const absCost = Math.abs(Number.parseInt(act.costLabel, 10) || 0);
        return !isPlus && absCost >= 6 && act.canPay;
      })
  );

  const pointsUp = facesUp ?? !isEnemy;

  const hasLoyaltyActions = Boolean(
    loyaltyQuickActions && loyaltyQuickActions.length > 0
  );
  const showAbilityPill = Boolean(abilityPill && !hasLoyaltyActions);

  // Visual ring / aura priority (exact MTG Arena visual cues)
  const auraClass = isValidSpellTarget
    ? 'ring-2 ring-emerald-300 shadow-[0_0_22px_rgba(52,211,153,0.9)] animate-pulse'
    : isBlockableEnemyAttacker
      ? 'ring-2 ring-emerald-300 shadow-[0_0_22px_rgba(52,211,153,0.9)] animate-pulse'
      : isSelectedBlocker
        ? 'ring-2 ring-amber-300 shadow-[0_0_26px_rgba(251,191,36,0.95)] -translate-y-2'
        : isAssignedBlocker
          ? 'ring-2 ring-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.85)]'
          : canBlockNow
            ? 'ring-2 ring-sky-300 shadow-[0_0_20px_rgba(56,189,248,0.85)]'
            : isAttacking
              ? 'ring-2 ring-amber-400 shadow-[0_0_22px_rgba(251,191,36,0.85)]'
              : isFxHighlighted
                ? 'ring-2 ring-[#d6a954] shadow-[0_0_20px_rgba(214,169,84,0.85)]'
                : hasReadyUltimate
                  ? 'ring-2 ring-fuchsia-400 shadow-[0_0_22px_rgba(232,121,249,0.9)] animate-pulse'
                  : showAbilityPill
                    ? 'ring-2 ring-[#5ec2e6] shadow-[0_0_16px_rgba(94,194,230,0.7)]'
                    : canTapMana
                      ? 'ring-1 ring-[#5ec2e6]/70 shadow-[0_0_10px_rgba(94,194,230,0.45)]'
                      : '';

  return (
    <div
      data-perm-id={perm.instanceId}
      data-member-ids={memberIds}
      onClick={onClick}
      data-target-ok={isValidSpellTarget || undefined}
      onPointerDown={onPointerDown}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={`duel-tile group relative shrink-0 select-none cursor-pointer touch-manipulation ${
        perm.tapped ? 'rotate-[9deg]' : ''
      } ${
        isAttacking
          ? pointsUp
            ? '-translate-y-[14%] z-20'
            : 'translate-y-[14%] z-20'
          : perm.tapped
            ? 'translate-y-0.5'
            : 'hover:-translate-y-1.5 hover:z-30'
      } ${isFxHighlighted ? 'animate-[perm-hit_420ms_ease-out]' : ''}`}
    >
      {/* Fanned back layers for stacked identical lands (like Floresta x3 in MTG Arena) */}
      {stackCount >= 3 && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -left-2 -top-1 h-full w-full rounded-[10px] border bg-gradient-to-b ${frameCls} opacity-70 shadow`}
        />
      )}
      {stackCount >= 2 && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -left-1 -top-0.5 h-full w-full rounded-[10px] border bg-gradient-to-b ${frameCls} opacity-85 shadow`}
        />
      )}

      {/* Main MTG Arena Full-Card Face (vertical 5:7 like the real Arena battlefield) */}
      <div
        className={`relative z-10 aspect-[5/5.6] w-full overflow-hidden shadow-[0_10px_22px_rgba(0,0,0,0.75)] [container-type:inline-size] transition-shadow duration-200 ${
          faceUrl
            ? 'rounded-[7%] bg-black'
            : `rounded-[10px] border-[2px] bg-gradient-to-b p-[2px] ${frameCls}`
        } ${auraClass}`}
      >
        {/* Inner Bezel + Full-Bleed Art */}
        <div
          className={`relative h-full w-full overflow-hidden bg-[#0b0f17] ${
            faceUrl ? 'rounded-[7%]' : 'rounded-[6px]'
          }`}
        >
          {fullCardUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={fullCardUrl}
              alt={card.name}
              loading="lazy"
              decoding="async"
              draggable={false}
              onError={() => setFullCardFailed(true)}
              className={`h-full w-full object-cover transition-[filter] duration-200 ease-out ${
                perm.tapped ? 'brightness-[0.62] saturate-[0.8]' : 'brightness-100'
              }`}
            />
          ) : tokenArtUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={tokenArtUrl}
              alt={card.name}
              loading="lazy"
              decoding="async"
              draggable={false}
              onError={() => setTokenArtFailed(true)}
              className={`h-full w-full object-cover transition-[filter] duration-200 ease-out ${
                perm.tapped ? 'brightness-[0.62] saturate-[0.8]' : 'brightness-100'
              }`}
            />
          ) : artUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={artUrl}
              alt={card.name}
              loading="lazy"
              onError={() => setImgFailed(true)}
              draggable={false}
              decoding="async"
              className={`h-full w-full object-cover transition-[filter] duration-300 ${
                isCreature ? 'object-[center_30%]' : 'object-center'
              } ${
                perm.tapped ? 'brightness-[0.64] saturate-[0.75]' : ''
              }`}
            />
          ) : isToken ? (
            <div
              className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br ${tokenVisual.bg} px-1 text-center ${
                perm.tapped ? 'opacity-50' : 'opacity-100'
              }`}
            >
              <span className="text-2xl sm:text-3xl drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
                {tokenVisual.emoji}
              </span>
              <span className={`mt-0.5 font-mono text-[8px] font-black uppercase tracking-widest ${tokenVisual.accent}`}>
                FICHA
              </span>
            </div>
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1b2333] to-[#0a0d13] px-1 text-center font-display text-[10px] font-bold text-slate-300">
              {card.name}
            </div>
          )}

          {faceUrl && (
            <>
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 rounded-[7%] ring-1 ring-inset ring-white/25"
              />
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 rounded-[7%] bg-[linear-gradient(135deg,rgba(255,255,255,0.14)_0%,transparent_38%)] opacity-60 mix-blend-overlay"
              />
            </>
          )}

          {/* Top Crisp Nameplate — fallback tiles only (full card already shows its title) */}
          {!faceUrl && (
            <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/88 via-black/60 to-transparent px-1.5 pb-2.5 pt-0.5">
              <p className="truncate font-display text-[clamp(8px,10cqi,13px)] font-bold leading-tight text-white drop-shadow">
                {card.name}
              </p>
            </div>
          )}

          {/* Token / Equipment / Permanent Subtype Status Tag */}
          {(() => {
            let tagText: string | null = null;
            let tagTone = 'border border-amber-300/60 bg-amber-950/85 text-amber-200';
            if (equippedLabel) {
              tagText = `⚔️ ${equippedLabel}`;
              tagTone = 'border border-sky-300/70 bg-sky-950/90 text-sky-200';
            } else if (perm.isTransformed && isVorinclexTransformCard(card)) {
              const curCh = Math.max(1, chargeCounters || 1);
              tagText = `📖 Grande Evol. ${formatRomanChapter(curCh)}/III`;
              tagTone = 'border border-emerald-300/80 bg-emerald-950/92 text-emerald-100';
            } else if (isToken) {
              tagText = 'FICHA';
            } else if (subtype === 'SAGA') {
              const curCh = Math.max(1, chargeCounters || 1);
              const maxCh = getSagaMaxChapter(card);
              tagText = `📖 Cap. ${formatRomanChapter(curCh)}/${formatRomanChapter(maxCh)}`;
              tagTone = 'border border-amber-300/80 bg-amber-950/92 text-amber-100';
            } else if (subtype === 'CLASS') {
              tagText = `🎓 Nv. ${Math.max(1, chargeCounters || 1)}`;
              tagTone = 'border border-indigo-300/80 bg-indigo-950/92 text-indigo-100';
            } else if (subtype === 'VEHICLE') {
              tagText = isCrewedVehicle ? '🚗 Tripulado' : '🚗 Veículo';
              tagTone = isCrewedVehicle
                ? 'border border-emerald-300/80 bg-emerald-950/92 text-emerald-200'
                : 'border border-slate-300/60 bg-slate-900/90 text-slate-200';
            } else if (getStationThreshold(card) !== null) {
              tagText = `🛸 ${chargeCounters}/${getStationThreshold(card)}`;
              tagTone = 'border border-cyan-300/80 bg-cyan-950/92 text-cyan-100';
            } else if (isRoomCard(card)) {
              tagText = perm.isRoomUnlocked ? '🚪 Sala Aberta' : '🚪 Sala (1/2)';
              tagTone = 'border border-violet-300/80 bg-violet-950/92 text-violet-100';
            } else if (subtype === 'AURA') {
              tagText = '✨ Aura';
              tagTone = 'border border-fuchsia-300/70 bg-fuchsia-950/90 text-fuchsia-200';
            } else if (subtype === 'BATTLE') {
              tagText = `⚔️ Batalha`;
              tagTone = 'border border-rose-300/70 bg-rose-950/90 text-rose-200';
            }
            if (!tagText) return null;
            return (
              <span
                className={`pointer-events-none absolute left-1 ${
                  faceUrl ? 'top-1' : 'top-[19cqi]'
                } z-10 max-w-[88%] truncate rounded px-1 py-0.5 font-mono text-[7.5px] font-black uppercase shadow ${tagTone}`}
              >
                {tagText}
              </span>
            );
          })()}

          {/* Authentic MTG Arena Curved Tap Arrow Overlay when Tapped */}
          {perm.tapped && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="flex h-[min(34cqi,32px)] w-[min(34cqi,32px)] items-center justify-center rounded-full bg-black/55 text-white/80">
                <RotateCw className="h-3/5 w-3/5 stroke-[2.6]" />
              </div>
            </div>
          )}

          {/* MTG Arena Full-Bleed Land: authentic mana symbol badge (no text frame) */}
          {isLand && artUrl && (
            (() => {
              const rulesIdMap: Record<string, ManaColor> = {
                LAND_ADD_W: 'W',
                LAND_ADD_U: 'U',
                LAND_ADD_B: 'B',
                LAND_ADD_R: 'R',
                LAND_ADD_G: 'G',
              };
              const sym = rulesIdMap[card.rulesId] ?? 'C';
              return (
                <span
                  title={`${card.name} — adiciona {${sym}}`}
                  className="pointer-events-none absolute bottom-1 right-1 z-10 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]"
                >
                  <MtgManaIcon color={sym} size="md" />
                </span>
              );
            })()
          )}

          {/* Summoning Sickness subtle mist indicator */}
          {!perm.tapped && perm.summoningSickness && isCreature && (
            <span
              title="Enjoo de invocação: não pode atacar nem ativar {T} neste turno"
              className="pointer-events-none absolute right-1 top-[18cqi] z-20 rounded-full bg-black/75 px-1.5 py-0.5 font-mono text-[8px] font-bold text-slate-200 shadow"
            >
              ZZZ
            </span>
          )}

          {/* Bottom-Left Keyword Icon Strip (MTG Arena style) */}
          <div className="pointer-events-none absolute bottom-1 left-1 flex items-center gap-0.5">
            {canTapMana && !isLand && (
              <span className="flex h-4 w-4 items-center justify-center rounded bg-black/85 text-slate-100 border border-white/25">
                <RotateCw className="h-2.5 w-2.5" />
              </span>
            )}
            {kwEntries.slice(0, 3).map((kw) => (
              <span
                key={kw.id}
                title={kw.labelPt}
                className="flex h-4 w-4 items-center justify-center rounded bg-black/85 text-white border border-white/25 shadow"
              >
                <KeywordSvgIcon id={kw.id} className="h-2.5 w-2.5" />
              </span>
            ))}
          </div>

          {/* Bottom-Right Crisp P/T Box or Authentic MTG Arena Planeswalker Loyalty Shield */}
          {isPlaneswalker && loyaltyCounters > 0 && isNonCreaturePw ? (
            <div
              title={`Lealdade: ${loyaltyCounters}`}
              className="pointer-events-none absolute bottom-1 right-1 z-20 flex flex-col items-center"
            >
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-[42%_42%_50%_50%/34%_34%_72%_72%] border-2 font-display text-[13px] font-black leading-none text-white shadow-[0_3px_10px_rgba(0,0,0,0.85)] tabular-nums ${
                  hasReadyUltimate
                    ? 'animate-pulse border-amber-200 bg-gradient-to-b from-amber-400 via-rose-600 to-rose-950 ring-2 ring-amber-300/80'
                    : 'border-amber-200/90 bg-gradient-to-b from-rose-600 via-rose-800 to-[#1a0308]'
                }`}
              >
                {loyaltyCounters}
              </span>
            </div>
          ) : (
            isCreature && (
              <div
                className={`pointer-events-none absolute bottom-0 right-0 rounded-tl-[8px] border-l border-t px-[5cqi] py-[3cqi] font-display text-[clamp(11px,16cqi,22px)] font-black leading-none shadow-[0_2px_6px_rgba(0,0,0,0.7)] tabular-nums ${
                  isDamaged
                    ? 'border-rose-300 bg-rose-900/95 text-rose-100'
                    : isBuffed
                      ? 'border-emerald-300 bg-emerald-800/95 text-emerald-50'
                      : 'border-white/45 bg-black/85 text-white'
                }`}
              >
                {effP}/{effT}
              </div>
            )
          )}

          {/* MTG Arena Stack Count Badge (xN, top-left corner of the pile) */}
          {stackCount > 1 && (
            <span className="pointer-events-none absolute bottom-0 left-0 z-10 rounded-tr-[8px] bg-black/85 px-1.5 py-1 font-display text-[clamp(10px,18cqi,16px)] font-black leading-none text-white shadow tabular-nums">
              x{stackCount}
            </span>
          )}
        </div>
      </div>

      {/* Top-Right Active Counter Pills (+1/+1, -1/-1, Shield, Charge, Loyalty when also creature) */}
      {(plusCounters > 0 ||
        minusCounters > 0 ||
        shieldCounters > 0 ||
        chargeCounters > 0 ||
        stunCounters > 0 ||
        hasTempHexproof ||
        (loyaltyCounters > 0 && !isNonCreaturePw)) && (
        <div className="pointer-events-none absolute -right-1.5 -top-1.5 z-20 flex flex-col items-end gap-0.5">
          {plusCounters > 0 && (
            <span
              title={`${plusCounters} marcador(es) +1/+1`}
              className="flex h-5 items-center justify-center rounded-full border border-emerald-200 bg-gradient-to-b from-emerald-500 to-teal-700 px-1.5 font-mono text-[9.5px] font-black text-white shadow-lg tabular-nums"
            >
              +{plusCounters}/+{plusCounters}
            </span>
          )}
          {minusCounters > 0 && (
            <span
              title={`${minusCounters} marcador(es) -1/-1`}
              className="flex h-5 items-center justify-center rounded-full border border-purple-200 bg-purple-700 px-1.5 font-mono text-[9.5px] font-black text-white shadow-lg tabular-nums"
            >
              -{minusCounters}/-{minusCounters}
            </span>
          )}
          {shieldCounters > 0 && (
            <span
              title={`${shieldCounters} marcador(es) de Escudo`}
              className="flex h-5 items-center justify-center rounded-full border border-amber-100 bg-[#d6a954] px-1.5 font-mono text-[9px] font-black text-[#0a0d13] shadow-lg tabular-nums"
            >
              🛡️{shieldCounters}
            </span>
          )}
          {chargeCounters > 0 && subtype !== 'SAGA' && subtype !== 'CLASS' && (
            <span
              title={`${chargeCounters} marcador(es) de Carga`}
              className="flex h-5 items-center justify-center rounded-full border border-sky-200 bg-sky-600 px-1.5 font-mono text-[9px] font-black text-white shadow-lg tabular-nums"
            >
              ⚡{chargeCounters}
            </span>
          )}
          {stunCounters > 0 && (
            <span
              title={`${stunCounters} marcador(es) de Atordoamento (não desvira)`}
              className="flex h-5 items-center justify-center rounded-full border border-cyan-200 bg-cyan-700 px-1.5 font-mono text-[9px] font-black text-white shadow-lg tabular-nums"
            >
              💫{stunCounters}
            </span>
          )}
          {hasTempHexproof && (
            <span
              title="Resistência a Magia até o fim do turno"
              className="flex h-5 items-center justify-center rounded-full border border-emerald-200 bg-emerald-800 px-1.5 font-mono text-[8.5px] font-black text-emerald-100 shadow-lg"
            >
              HEX
            </span>
          )}
          {loyaltyCounters > 0 && !isNonCreaturePw && (
            <span
              title={`Lealdade: ${loyaltyCounters}`}
              className="flex h-5 items-center justify-center rounded-full border border-amber-200 bg-rose-800 px-1.5 font-mono text-[9px] font-black text-white shadow-lg tabular-nums"
            >
              ◈{loyaltyCounters}
            </span>
          )}
        </div>
      )}

      {/* Attacking Combat Chevron (Orange arrow pointing toward defender, just like MTG Arena!) */}
      {isAttacking && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 ${
            pointsUp ? '-top-2.5' : '-bottom-2.5'
          }`}
        >
          <div
            className={`h-0 w-0 border-x-[8px] border-x-transparent drop-shadow-[0_0_8px_rgba(251,146,60,0.95)] ${
              pointsUp
                ? 'border-b-[9px] border-b-orange-400'
                : 'border-t-[9px] border-t-orange-400'
            }`}
          />
        </div>
      )}

      {/* Combat Matchup Outcome Badge (Sobrevive / Troca / Morre / Fatal / Escudo) */}
      {matchupPreview && (
        <span
          className={`pointer-events-none absolute -top-2.5 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[8px] font-black uppercase shadow-lg animate-[pill-in_220ms_ease-out] ${
            matchupPreview.outcome === 'LETHAL'
              ? 'bg-rose-600 text-white'
              : matchupPreview.outcome === 'TRADE'
                ? 'bg-amber-500 text-[#0a0d13]'
                : matchupPreview.outcome === 'DIES'
                  ? 'bg-rose-950 text-rose-200 border border-rose-500/60'
                  : matchupPreview.outcome === 'SHIELD_SAVED'
                    ? 'bg-[#d6a954] text-[#0a0d13]'
                    : 'bg-emerald-500 text-[#041811]'
          }`}
        >
          {matchupPreview.firstStrikeKill && '⚡ '}
          {matchupPreview.outcome === 'LETHAL'
            ? 'Fatal'
            : matchupPreview.outcome === 'TRADE'
              ? 'Troca'
              : matchupPreview.outcome === 'DIES'
                ? 'Morre'
                : matchupPreview.outcome === 'SHIELD_SAVED'
                  ? 'Escudo'
                  : 'Sobrevive'}
        </span>
      )}

      {/* Blocker Status / Prompt Pill */}
      {canBlockNow && (
        <span
          className={`pointer-events-none absolute -bottom-2.5 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[8px] font-black uppercase shadow-lg animate-[pill-in_220ms_ease-out] ${
            isAssignedBlocker
              ? 'bg-amber-400 text-[#041811]'
              : isSelectedBlocker
                ? 'bg-amber-300 text-[#0a0d13]'
                : 'bg-[#0b2740]/95 text-[#bae6fd] border border-[#38bdf8]/80'
          }`}
        >
          {isAssignedBlocker
            ? 'Bloqueando'
            : isSelectedBlocker
              ? 'Escolha alvo'
              : 'Bloquear'}
        </span>
      )}

      {isBlockableEnemyAttacker && (
        <span className="pointer-events-none absolute -bottom-3 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-full bg-emerald-400 px-2 py-0.5 font-mono text-[8px] font-black uppercase text-[#041811] shadow-lg">
          Bloquear este
        </span>
      )}

      {!isBlockableEnemyAttacker && blockersOnThisAttacker > 0 && (
        <span className="pointer-events-none absolute -bottom-2.5 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-full bg-emerald-500 px-2 py-0.5 font-mono text-[8px] font-black text-[#041811] shadow-lg">
          🛡️ ×{blockersOnThisAttacker}
        </span>
      )}

      {/* MTG Arena style Planeswalker Loyalty Buttons: compact vertical stack on the
          left edge (hover-reveal on desktop, always visible on touch/ultimate ready).
          Never overlaps the bottom-right loyalty shield. */}
      {hasLoyaltyActions && (
        <div
          className={`absolute left-1 top-1/2 z-30 flex -translate-y-1/2 flex-col items-center gap-1 transition-opacity duration-150 ${
            hasReadyUltimate
              ? 'opacity-100'
              : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100 max-sm:opacity-100'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {loyaltyQuickActions!.map((act) => {
            const isPlus = act.costLabel.startsWith('+');
            const absCost = Math.abs(Number.parseInt(act.costLabel, 10) || 0);
            const isUltReady = !isPlus && absCost >= 6 && act.canPay;
            return (
              <button
                key={act.costLabel}
                type="button"
                title={isUltReady ? `⭐ ULTIMATE PRONTO! ${act.title}` : act.title}
                disabled={!act.canPay}
                onClick={(e) => {
                  e.stopPropagation();
                  act.onActivate();
                }}
                className={`min-h-[26px] min-w-[30px] rounded-lg border px-1.5 py-0.5 font-display text-[11px] font-black leading-none shadow-[0_3px_8px_rgba(0,0,0,0.8)] transition-transform duration-150 ease-out hover:scale-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 touch-manipulation ${
                  isPlus
                    ? 'border-emerald-200/90 bg-gradient-to-b from-emerald-500 to-emerald-800 text-white'
                    : isUltReady
                      ? 'animate-pulse border-amber-200 bg-gradient-to-b from-amber-400 to-rose-600 text-[#0a0d13] ring-2 ring-amber-300'
                      : 'border-rose-200/90 bg-gradient-to-b from-rose-500 to-rose-800 text-white'
                }`}
              >
                {isUltReady ? `★${act.costLabel}` : act.costLabel}
              </button>
            );
          })}
        </div>
      )}

      {/* Activated Ability Action Pill */}
      {showAbilityPill &&
        abilityPill &&
        !matchupPreview &&
        !canBlockNow &&
        !isAttacking && (
        <span
          className={`pointer-events-none absolute -bottom-5 left-1/2 z-30 flex min-h-[26px] w-max max-w-[max(118%,150px)] -translate-x-1/2 items-center justify-center rounded-[9px] border border-white/25 px-2 py-0.5 text-center font-readable text-[11.5px] font-bold leading-tight shadow-[0_4px_12px_rgba(0,0,0,0.7)] animate-[pill-in_220ms_ease-out] ${abilityPill.tone}`}
        >
          <span className="line-clamp-2">
            <ManaText text={abilityPill.text} />
          </span>
        </span>
      )}
    </div>
  );
});
