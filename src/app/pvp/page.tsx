'use client';

import { PageHero } from '@/components/ui/PageHero';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Check,
  Copy,
  Crown,
  Flag,
  Layers,
  Link2,
  Shield,
  Sparkles,
  Swords,
  Users,
  Zap,
} from 'lucide-react';
import { CARDS_BY_ID } from '@/engine/catalog';
import { extractCardId } from '@/engine/duelTypes';
import { permanentAbilities } from '@/engine/activatedAbilities';
import {
  arenaCanAttack,
  arenaGetEffectiveStats,
  canUseLoyaltyNow,
  getPlaneswalkerAbilities,
  type ArenaDuelState,
  type SeatId,
} from '@/engine/arenaDuel';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { PvpAbilityButtons } from '@/components/pvp/PvpAbilityButtons';
import { SideboardModal } from '@/components/duel/SideboardModal';
import { NamePlate } from '@/components/ui/ManaPentagon';
import { GameButton, GamePanel } from '@/components/ui/GameControls';
import {
  expandSideboardEntries,
  type MatchSeriesFormat,
} from '@/engine/matchSeries';
import { getDeckFormatIssue, MTG_FORMATS, MTG_FORMATS_BY_ID, type MtgFormatId } from '@/engine/formats';
import { useGameStore } from '@/store/useGameStore';

interface PvpRoomView {
  code: string;
  status: 'WAITING' | 'PLAYING' | 'SIDEBOARDING' | 'FINISHED';
  formatId: MtgFormatId;
  formatLabel: string;
  seriesFormat: MatchSeriesFormat;
  winsNeeded: number;
  currentGame: number;
  hostWins: number;
  guestWins: number;
  hostSideboardReady: boolean;
  guestSideboardReady: boolean;
  myMainDeck: string[];
  mySideboard: string[];
  version: number;
  hostName: string;
  guestName: string | null;
  lastEmote: { from: string; text: string; at: number } | null;
  state: ArenaDuelState | null;
}

const EMOTES = ['Boa jogada!', 'Na pilha! ⚡', 'Pensando...', 'GG! 🤝'];

function PvpArenaContent() {
  const searchParams = useSearchParams();
  const initialRoomParam = (searchParams.get('room') ?? '').trim().toUpperCase();

  const savedDecks = useGameStore((s) => s.decks);
  const activeDeckId = useGameStore((s) => s.activeDeckId);

  const activeDeckObj = useMemo(
    () => savedDecks.find((d) => d.id === activeDeckId) ?? savedDecks[0],
    [savedDecks, activeDeckId]
  );

  const activeDeckCardIds = useMemo(() => {
    if (!activeDeckObj) return [];
    const out: string[] = [];
    for (const entry of activeDeckObj.entries) {
      for (let i = 0; i < entry.qty; i += 1) {
        out.push(entry.cardId);
      }
    }
    return out;
  }, [activeDeckObj]);

  const activeSideboardIds = useMemo(
    () => expandSideboardEntries(activeDeckObj?.sideboard),
    [activeDeckObj]
  );

  const [playerName, setPlayerName] = useState('Planeswalker');
  const formatIssues = useMemo(
    () =>
      new Map(
        MTG_FORMATS.map((f) => [f.id, getDeckFormatIssue(activeDeckObj?.entries ?? [], f.id, activeDeckObj?.commanderCardId)])
      ),
    [activeDeckObj]
  );
  const [pickedFormat, setPickedFormat] = useState<MtgFormatId | null>(null);
  const formatId = pickedFormat ?? MTG_FORMATS.find((f) => !formatIssues.get(f.id))?.id ?? 'STANDARD';
  const formatIssue = formatIssues.get(formatId);
  const [seriesFormat, setSeriesFormat] = useState<MatchSeriesFormat>('BO3');
  const [joinCode, setJoinCode] = useState(initialRoomParam);
  const [room, setRoom] = useState<PvpRoomView | null>(null);
  const [slot, setSlot] = useState<1 | 2 | null>(null);
  /** Secret that proves which seat is ours; without it the server refuses every action. */
  const [seatToken, setSeatToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Interactive selections for targeting, attacking, blocking
  const [selectedTargetPermId, setSelectedTargetPermId] = useState<string | null>(
    null
  );
  const [selectedAttackers, setSelectedAttackers] = useState<string[]>([]);
  const [pendingBlockerId, setPendingBlockerId] = useState<string | null>(null);
  const [blockPairs, setBlockPairs] = useState<
    Array<{ attackerId: string; blockerId: string }>
  >([]);

  const mySeatId: SeatId | null =
    slot === 1 ? 'PLAYER' : slot === 2 ? 'AI_1' : null;
  const oppSeatId: SeatId | null =
    slot === 1 ? 'AI_1' : slot === 2 ? 'PLAYER' : null;

  const pollRoom = useCallback(async () => {
    if (!room?.code || !slot || !seatToken) return;
    try {
      const res = await fetch(
        `/api/pvp-room?code=${encodeURIComponent(room.code)}`,
        { cache: 'no-store', headers: { 'x-seat-token': seatToken } }
      );
      if (res.ok) {
        const data = (await res.json()) as { room: PvpRoomView };
        setRoom((prev) =>
          !prev || data.room.version >= prev.version ? data.room : prev
        );
      }
    } catch {
      // Ignore transient poll errors
    }
  }, [room?.code, slot, seatToken]);

  useEffect(() => {
    if (!room?.code || !slot) return;
    const timer = setInterval(() => void pollRoom(), 1500);
    return () => clearInterval(timer);
  }, [room?.code, slot, pollRoom]);

  const sendAction = async (payload: Record<string, unknown>) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/pvp-room', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: room?.code,
          token: seatToken ?? undefined,
          ...payload,
        }),
      });
      const data = (await res.json()) as {
        room?: PvpRoomView;
        slot?: 1 | 2;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.room) {
        setErrorMsg(data.error ?? 'Ação não permitida agora.');
      } else {
        setRoom(data.room);
        if (data.slot) setSlot(data.slot);
        if (data.token) setSeatToken(data.token);
        setSelectedAttackers([]);
        setBlockPairs([]);
        setPendingBlockerId(null);
      }
    } catch {
      setErrorMsg('Erro de rede ao conectar à sala.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyInvite = () => {
    if (!room?.code) return;
    const url = `${window.location.origin}/pvp?room=${room.code}`;
    void navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // ===================== LOBBY =====================
  if (!room || !slot) {
    return (
      <div className="mx-auto max-w-5xl space-y-5 pb-8">
        <PageHero
          art="Lightning Bolt"
          title="PvP online"
          description="Crie uma sala, mande o código para um amigo e joguem um contra o outro em tempo real."
        >
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Users className="h-4 w-4 text-[#f2cf84]" /> {activeDeckObj?.name ?? 'Nenhum deck'}, {activeDeckCardIds.length} cartas
          </p>
        </PageHero>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <GamePanel className="space-y-3 p-5">
            <NamePlate>Criar uma sala</NamePlate>
            <input
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Seu nome de Planeswalker"
              aria-label="Seu nome"
              className="h-12 w-full rounded-lg border border-white/15 bg-black/50 px-3.5 text-base text-white"
            />
            <div role="group" aria-label="Formato" className="flex flex-wrap gap-1.5">
              {MTG_FORMATS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={formatId === f.id}
                  onClick={() => setPickedFormat(f.id)}
                  className={`min-h-11 flex-1 rounded-lg border px-3 text-sm font-bold ${
                    formatId === f.id
                      ? 'border-[#d6a954] bg-[#d6a954]/20 text-[#f5d58d]'
                      : 'border-white/15 bg-black/40 text-slate-300'
                  }`}
                >
                  {f.shortLabel}
                </button>
              ))}
            </div>
            <p className={`text-[13px] leading-snug ${formatIssue ? 'text-amber-200' : 'text-slate-300'}`}>
              {formatIssue ? (
                <>
                  Seu deck não vale neste formato. {formatIssue}{' '}
                  <Link href="/deckbuilder" className="font-semibold text-[#f2cf84] hover:text-white">
                    Ajustar o deck
                  </Link>
                </>
              ) : (
                MTG_FORMATS_BY_ID.get(formatId)?.rulesSummary
              )}
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'BO1' as MatchSeriesFormat, label: 'Uma partida' },
                  { id: 'BO3' as MatchSeriesFormat, label: 'Melhor de 3' },
                  { id: 'BO5' as MatchSeriesFormat, label: 'Melhor de 5' },
                ] as const
              ).map((sf) => (
                <button
                  key={sf.id}
                  type="button"
                  onClick={() => setSeriesFormat(sf.id)}
                  className={`min-h-11 rounded-lg border px-2 text-sm font-bold ${
                    seriesFormat === sf.id
                      ? 'border-[#d6a954] bg-[#d6a954]/20 text-[#f5d58d]'
                      : 'border-white/15 bg-black/40 text-slate-300'
                  }`}
                >
                  {sf.label}
                </button>
              ))}
            </div>
            <GameButton
              variant="primary"
              disabled={busy || Boolean(formatIssue)}
              onClick={() =>
                void sendAction({
                  action: 'create',
                  playerName,
                  formatId,
                  commanderCardId: activeDeckObj?.commanderCardId,
                  seriesFormat,
                  deckCardIds: activeDeckCardIds,
                  sideboardCardIds: activeSideboardIds,
                })
              }
              className="w-full justify-center"
            >
              <Swords className="h-4 w-4" /> Criar sala
            </GameButton>
          </GamePanel>

          <GamePanel className="space-y-3 p-5">
            <NamePlate>Entrar com um código</NamePlate>
            <input
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Seu nome de Planeswalker"
              aria-label="Seu nome"
              className="h-12 w-full rounded-lg border border-white/15 bg-black/50 px-3.5 text-base text-white"
            />
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="Código da sala (ex: X7K2PQ)"
              maxLength={8}
              className="w-full rounded-lg border border-white/15 bg-black/50 px-3.5 py-2.5 text-base uppercase tracking-widest text-white"
            />
            <GameButton
              variant="secondary"
              disabled={busy || joinCode.trim().length < 4}
              onClick={() =>
                void sendAction({
                  action: 'join',
                  code: joinCode.trim().toUpperCase(),
                  playerName,
                  commanderCardId: activeDeckObj?.commanderCardId,
                  deckCardIds: activeDeckCardIds,
                  sideboardCardIds: activeSideboardIds,
                })
              }
              className="w-full justify-center"
            >
              <Link2 className="h-4 w-4" /> Entrar na mesa
            </GameButton>
          </GamePanel>
        </div>

        {errorMsg && (
          <p className="rounded-lg border border-rose-400/50 bg-rose-950/50 px-4 py-2 text-xs text-rose-200">
            {errorMsg}
          </p>
        )}
      </div>
    );
  }

  // ===================== WAITING ROOM =====================
  if (room.status === 'WAITING' || !room.state || !mySeatId || !oppSeatId) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <GamePanel className="space-y-4 p-6 text-center">
          <Sparkles className="mx-auto h-10 w-10 text-[#f0c76b]" />
          <h2 className="font-display text-xl font-bold text-white">
            Aguardando Oponente...
          </h2>
          <p className="text-xs text-slate-300">
            Envie o código ou link de convite abaixo para seu amigo entrar na
            mesa:
          </p>
          <div className="rounded-xl border border-[#d6a954]/50 bg-black/60 py-4 font-mono text-3xl font-black tracking-[0.3em] text-[#f5d58d]">
            {room.code}
          </div>
          <div className="flex justify-center gap-2">
            <GameButton variant="primary" onClick={handleCopyInvite}>
              {copiedLink ? (
                <>
                  <Check className="h-4 w-4" /> Link Copiado!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" /> Copiar Link de Convite
                </>
              )}
            </GameButton>
          </div>
        </GamePanel>
      </div>
    );
  }

  // ===================== LIVE OFFICIAL ARENA DUEL =====================
  const duel = room.state;
  const me = duel.seats[mySeatId];
  const opp = duel.seats[oppSeatId];
  const isMyTurn = duel.activeSeatId === mySeatId;
  const isBlockingPhase =
    duel.phase === 'COMBAT_DECLARE_BLOCKERS' &&
    duel.combat.defenderSeatId === mySeatId;

  const myLands = me.battlefield.filter(
    (p) => CARDS_BY_ID.get(extractCardId(p.cardId))?.type === 'LAND'
  );
  // Lands only show up when there is something to do with them.
  const myNonLands = me.battlefield.filter((p) => {
    const card = CARDS_BY_ID.get(extractCardId(p.cardId));
    return card?.type !== 'LAND' || permanentAbilities(card, p).length > 0;
  });
  const oppLands = opp.battlefield.filter(
    (p) => CARDS_BY_ID.get(extractCardId(p.cardId))?.type === 'LAND'
  );
  const oppNonLands = opp.battlefield.filter(
    (p) => CARDS_BY_ID.get(extractCardId(p.cardId))?.type !== 'LAND'
  );

  const toggleAttacker = (permId: string) => {
    setSelectedAttackers((prev) =>
      prev.includes(permId)
        ? prev.filter((id) => id !== permId)
        : [...prev, permId]
    );
  };

  const assignBlockToAttacker = (attackerId: string) => {
    if (!pendingBlockerId) return;
    setBlockPairs((prev) => [
      ...prev.filter((b) => b.blockerId !== pendingBlockerId),
      { attackerId, blockerId: pendingBlockerId },
    ]);
    setPendingBlockerId(null);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-3 p-3 md:p-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0d121f]/90 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <span className="rounded bg-[#d6a954]/20 px-2 py-0.5 font-mono text-xs font-bold text-[#f5d58d]">
            SALA {room.code}
          </span>
          <span className="rounded bg-cyan-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-cyan-200">
            {room.formatLabel} · {room.seriesFormat} · J{room.currentGame} ({room.hostWins}×{room.guestWins})
          </span>
          <span className="font-mono text-xs text-slate-300">
            Turno {duel.turn} ·{' '}
            <strong className={isMyTurn ? 'text-emerald-300' : 'text-amber-300'}>
              {isMyTurn ? 'SUA VEZ' : `VEZ DE ${opp.name}`}
            </strong>{' '}
            ({duel.phase})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {EMOTES.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => void sendAction({ action: 'emote', emote: em })}
              className="rounded border border-white/10 bg-white/5 px-2 py-1 text-[10px] text-slate-300 hover:bg-white/15"
            >
              {em}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void sendAction({ action: 'concede' })}
            className="inline-flex items-center gap-1 rounded border border-rose-500/40 bg-rose-950/40 px-2 py-1 text-[10px] font-bold text-rose-200 hover:bg-rose-900/50"
          >
            <Flag className="h-3 w-3" /> Conceder
          </button>
        </div>
      </div>

      {room.lastEmote && Date.now() - room.lastEmote.at < 8000 && (
        <div className="rounded-lg border border-cyan-400/40 bg-cyan-950/40 px-3 py-1.5 text-center text-xs text-cyan-200">
          💬 <strong>{room.lastEmote.from}:</strong> {room.lastEmote.text}
        </div>
      )}

      {duel.winnerTeam && (
        <GamePanel className="border-amber-400/60 bg-amber-950/35 p-4 text-center">
          <p className="font-display text-xl font-black text-[#f5d58d]">
            🏆{' '}
            {duel.winnerTeam === me.teamId
              ? 'VITÓRIA! VOCÊ VENCEU O DUELO ONLINE!'
              : `DERROTA — ${opp.name} VENCEU A PARTIDA!`}
          </p>
        </GamePanel>
      )}

      {/* Opponent Zone */}
      <GamePanel className="space-y-2 border-rose-400/20 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-3">
            <span className="font-display text-sm font-bold text-rose-200">
              {opp.name}
            </span>
            <span className="rounded bg-rose-500/20 px-2 py-0.5 font-mono font-bold text-rose-200">
              ❤️ {opp.life} HP
            </span>
            <span className="text-slate-400">
              Mão: {opp.hand.length} · Grimório: {opp.deck.length} · Cem:{' '}
              {opp.graveyard.length} · Terrenos: {oppLands.length}
            </span>
          </div>
          {selectedTargetPermId && (
            <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[11px] text-amber-200">
              🎯 Alvo selecionado (clique para trocar)
            </span>
          )}
        </div>

        <div className="flex min-h-[76px] flex-wrap gap-2">
          {oppNonLands.length === 0 ? (
            <span className="self-center text-xs text-slate-500">
              Sem criaturas/artefatos inimigos em campo
            </span>
          ) : (
            oppNonLands.map((p) => {
              const card = CARDS_BY_ID.get(extractCardId(p.cardId));
              const st = arenaGetEffectiveStats(duel, p);
              const isAttacking = duel.combat.attackers.includes(p.instanceId);
              const isTargeted = selectedTargetPermId === p.instanceId;
              return (
                <button
                  key={p.instanceId}
                  type="button"
                  onClick={() => {
                    if (isBlockingPhase && isAttacking && pendingBlockerId) {
                      assignBlockToAttacker(p.instanceId);
                    } else {
                      setSelectedTargetPermId((prev) =>
                        prev === p.instanceId ? null : p.instanceId
                      );
                    }
                  }}
                  className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                    isTargeted
                      ? 'border-amber-400 bg-amber-500/20'
                      : isAttacking
                        ? 'border-rose-400 bg-rose-950/50 ring-2 ring-rose-400/50'
                        : 'border-white/15 bg-black/50 hover:border-white/30'
                  } ${p.tapped ? 'opacity-70' : ''}`}
                >
                  <p className="font-bold text-white">
                    {p.tokenName ?? card?.name ?? p.cardId}
                  </p>
                  <p className="font-mono text-[11px] text-slate-300">
                    {card?.type === 'CREATURE' ? `${st.power}/${st.toughness}` : card?.type}
                    {p.tapped ? ' · Virada' : ''}
                    {isAttacking ? ' · ⚔️ ATACANDO' : ''}
                  </p>
                </button>
              );
            })
          )}
        </div>
      </GamePanel>

      {/* Center: LIFO Stack & Combat Bar */}
      {(duel.stack.length > 0 || isBlockingPhase) && (
        <GamePanel className="border-cyan-400/50 bg-cyan-950/30 p-3">
          {duel.stack.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-cyan-100">
                <Layers className="h-4 w-4 text-cyan-300" />
                <strong>A Pilha ({duel.stack.length}):</strong>
                <span>
                  {duel.stack[duel.stack.length - 1].description} (por{' '}
                  {duel.seats[duel.stack[duel.stack.length - 1].controller].name})
                </span>
              </div>
              <GameButton
                variant="primary"
                disabled={busy}
                onClick={() => void sendAction({ action: 'resolve_stack' })}
                className="text-xs"
              >
                <Zap className="h-3.5 w-3.5" /> Resolver Topo da Pilha
              </GameButton>
            </div>
          )}

          {isBlockingPhase && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
              <p className="text-xs text-amber-200">
                🛡️ <strong>Combate!</strong> Clique em sua criatura desvirada e
                depois no atacante inimigo para bloquear ({blockPairs.length}{' '}
                bloqueio(s) definido(s)).
              </p>
              <GameButton
                variant="primary"
                disabled={busy}
                onClick={() =>
                  void sendAction({
                    action: 'assign_blockers',
                    blockers: blockPairs,
                  })
                }
                className="text-xs"
              >
                <Shield className="h-3.5 w-3.5" /> Confirmar Bloqueios & Resolver
              </GameButton>
            </div>
          )}
        </GamePanel>
      )}

      {/* My Battlefield */}
      <GamePanel className="space-y-2 border-emerald-400/20 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-3">
            <span className="font-display text-sm font-bold text-emerald-200">
              {me.name} (Você)
            </span>
            <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono font-bold text-emerald-200">
              ❤️ {me.life} HP
            </span>
            <span className="text-slate-400">
              Terrenos: {myLands.length} (
              {myLands.filter((l) => !l.tapped).length} livres) · Grimório:{' '}
              {me.deck.length}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {me.commanderCardId && me.commanderInZone && isMyTurn && (
              <GameButton
                variant="secondary"
                disabled={busy}
                onClick={() => void sendAction({ action: 'cast_commander' })}
                className="text-xs"
              >
                <Crown className="h-3.5 w-3.5" /> Comandante
              </GameButton>
            )}
            {isMyTurn && selectedAttackers.length > 0 && (
              <GameButton
                variant="primary"
                disabled={busy}
                onClick={() =>
                  void sendAction({
                    action: 'declare_attackers',
                    attackerIds: selectedAttackers,
                  })
                }
                className="text-xs"
              >
                <Swords className="h-3.5 w-3.5" /> Atacar ({selectedAttackers.length})
              </GameButton>
            )}
            {isMyTurn && (
              <GameButton
                variant="secondary"
                disabled={busy}
                onClick={() => void sendAction({ action: 'end_turn' })}
                className="text-xs"
              >
                Passar Turno →
              </GameButton>
            )}
          </div>
        </div>

        <div className="flex min-h-[76px] flex-wrap gap-2">
          {myNonLands.length === 0 ? (
            <span className="self-center text-xs text-slate-500">
              Jogue terrenos e conjure criaturas da sua mão abaixo
            </span>
          ) : (
            myNonLands.map((p) => {
              const card = CARDS_BY_ID.get(extractCardId(p.cardId));
              const st = arenaGetEffectiveStats(duel, p);
              const canAtk = isMyTurn && arenaCanAttack(p, duel);
              const isAtkSel = selectedAttackers.includes(p.instanceId);
              const isBlkSel = pendingBlockerId === p.instanceId;
              const isPw = (p.counters?.loyalty ?? 0) > 0;
              return (
                <div
                  key={p.instanceId}
                  className={`rounded-lg border px-3 py-2 text-xs transition ${
                    isAtkSel
                      ? 'border-amber-400 bg-amber-500/20'
                      : isBlkSel
                        ? 'border-cyan-400 bg-cyan-500/20'
                        : 'border-white/15 bg-black/50'
                  } ${p.tapped ? 'opacity-70' : ''}`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (isBlockingPhase && !p.tapped && card?.type === 'CREATURE') {
                        setPendingBlockerId(p.instanceId);
                      } else if (canAtk) {
                        toggleAttacker(p.instanceId);
                      }
                    }}
                    className="text-left"
                  >
                    <p className="font-bold text-white">
                      {p.tokenName ?? card?.name ?? p.cardId}
                    </p>
                    <p className="font-mono text-[11px] text-slate-300">
                      {card?.type === 'CREATURE'
                        ? `${st.power}/${st.toughness}`
                        : card?.type}
                      {p.summoningSickness ? ' · Enjoo' : ''}
                      {isPw ? ` · 🌟 ${p.counters.loyalty} Lealdade` : ''}
                    </p>
                  </button>
                  {isPw && isMyTurn && canUseLoyaltyNow(duel, p) && card && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {getPlaneswalkerAbilities(card, duel.rulesMode).map((ab) => {
                        const canPay =
                          ab.costDelta >= 0 ||
                          (p.counters.loyalty ?? 0) >= Math.abs(ab.costDelta);
                        return (
                          <button
                            key={ab.mode}
                            type="button"
                            disabled={!canPay}
                            title={ab.title}
                            onClick={() =>
                              void sendAction({
                                action: 'activate_loyalty',
                                pwPermId: p.instanceId,
                                loyaltyMode: ab.mode,
                                targetPermId: selectedTargetPermId ?? undefined,
                              })
                            }
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold disabled:opacity-40 ${
                              ab.costDelta >= 0
                                ? 'bg-emerald-600/30 text-emerald-200'
                                : 'bg-amber-600/30 text-amber-200'
                            }`}
                          >
                            {ab.costLabel}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <PvpAbilityButtons
                    duel={duel}
                    perm={p}
                    seatId={mySeatId}
                    disabled={busy || Boolean(duel.winnerTeam)}
                    onUse={(use) => void sendAction({ action: 'activate_ability', ...use })}
                    onEquip={(permId, targetPermId) => void sendAction({ action: 'equip', permId, targetPermId })}
                  />
                </div>
              );
            })
          )}
        </div>
      </GamePanel>

      {/* Hand + Match Log */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <GamePanel className="lg:col-span-8 p-3">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-300">
            Sua Mão ({me.hand.length}) — clique para baixar terreno ou conjurar
            na Pilha
          </p>
          <div className="flex flex-nowrap gap-2 overflow-x-auto pb-2 sm:flex-wrap sm:overflow-visible [scrollbar-width:none]">
            {me.hand.map((hid) => {
              const card = CARDS_BY_ID.get(extractCardId(hid));
              if (!card) return null;
              return (
                <button
                  key={hid}
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void sendAction({
                      action: card.type === 'LAND' ? 'play_land' : 'cast_spell',
                      cardInstanceId: hid,
                      targetSeatId: oppSeatId,
                      targetPermId: selectedTargetPermId ?? undefined,
                    })
                  }
                  className="w-[88px] shrink-0 text-left transition active:scale-95 hover:-translate-y-1.5 sm:w-[108px]"
                >
                  <RealMtgCard card={card} />
                </button>
              );
            })}
          </div>
        </GamePanel>

        <GamePanel className="lg:col-span-4 p-3">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-300">
            Log Oficial da Partida
          </p>
          <div className="max-h-48 space-y-1 overflow-y-auto font-mono text-[11px] text-slate-300">
            {[...duel.log].reverse().slice(0, 25).map((line, i) => (
              <p key={i} className="border-b border-white/5 pb-1">
                {line}
              </p>
            ))}
          </div>
        </GamePanel>
      </div>

      {errorMsg && (
        <p className="rounded-lg border border-rose-400/50 bg-rose-950/50 px-3 py-1.5 text-xs text-rose-200">
          {errorMsg}
        </p>
      )}

      {room.status === 'SIDEBOARDING' && (
        <SideboardModal
          seriesFormat={room.seriesFormat}
          nextGameNumber={room.currentGame + 1}
          playerWins={slot === 1 ? room.hostWins : room.guestWins}
          opponentWins={slot === 1 ? room.guestWins : room.hostWins}
          opponentName={opp.name}
          initialMainIds={room.myMainDeck}
          initialSideboardIds={room.mySideboard}
          waitingForRival={
            slot === 1 ? room.hostSideboardReady : room.guestSideboardReady
          }
          onConfirm={(nextMainIds) =>
            void sendAction({
              action: 'submit_sideboard',
              nextMainIds,
            })
          }
        />
      )}
    </div>
  );
}

export default function PvpPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-slate-400">
          Carregando Arena PvP Online...
        </div>
      }
    >
      <PvpArenaContent />
    </Suspense>
  );
}
