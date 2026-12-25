'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Heart,
  RefreshCw,
  Swords,
  Trophy,
  Users,
  Wifi,
} from 'lucide-react';
import type { PvpRoomState } from '@/app/api/pvp-room/route';
import { CARDS_BY_ID } from '@/engine/catalog';
import { playSfx } from '@/engine/sfx';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { GameButton } from '@/components/ui/GameControls';
import { useGameStore } from '@/store/useGameStore';

export default function PvpLanPage() {
  const decks = useGameStore((s) => s.decks);
  const activeDeckId = useGameStore((s) => s.activeDeckId);
  const activeDeck = useMemo(
    () => decks.find((d) => d.id === activeDeckId) ?? decks[0] ?? null,
    [decks, activeDeckId]
  );

  const [playerName, setPlayerName] = useState('Planeswalker');
  const [startingLife, setStartingLife] = useState<20 | 40>(20);
  const [joinCode, setJoinCode] = useState('');
  const [mySlot, setMySlot] = useState<1 | 2 | null>(null);
  const [room, setRoom] = useState<PvpRoomState | null>(null);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeDeckCardIds = useMemo(() => {
    if (!activeDeck) return [];
    return activeDeck.entries.flatMap((e) =>
      Array.from({ length: e.qty }, () => e.cardId)
    );
  }, [activeDeck]);

  // Poll room state every 1.2s while in a PvP match
  useEffect(() => {
    if (!room?.code) return;
    const code = room.code;
    const interval = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/pvp-room?code=${encodeURIComponent(code)}`);
        if (res.ok) {
          const data = (await res.json()) as PvpRoomState;
          setRoom(data);
        }
      } catch {
        // ignore transient poll error
      }
    }, 1200);
    return () => window.clearInterval(interval);
  }, [room?.code]);

  const sendAction = async (payload: Record<string, unknown>) => {
    setErrorMsg(null);
    const res = await fetch('/api/pvp-room', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error ?? 'Erro na sala PvP.');
      return null;
    }
    setRoom(data as PvpRoomState);
    return data as PvpRoomState;
  };

  if (!room || !mySlot) {
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <section className="game-surface-gold space-y-4 rounded-xl p-6">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded border border-emerald-400/50 bg-emerald-950/60 px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase text-emerald-200">
              <Wifi className="h-3.5 w-3.5" />
              Multiplayer Rede Local (PC ↔ Celular)
            </span>
            <h1 className="font-display text-2xl font-extrabold text-[#f6e4ba]">
              Duelo PvP 1v1 por Código de Sala
            </h1>
            <p className="font-readable text-xs text-slate-300">
              Crie uma sala no PC ou celular e passe o código (ex.:{' '}
              <code className="text-[#f2cf84]">PERIM-4821</code>) para um amigo
              na mesma rede Wi-Fi/cabo entrar com o deck dele!
            </p>
          </div>

          <div className="space-y-2">
            <label className="block font-display text-xs font-bold uppercase text-slate-300">
              Seu Nome na Mesa
            </label>
            <input
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              className="w-full rounded-lg border border-[#6f5322]/80 bg-[#090c12] px-3 py-2 text-sm text-white focus:border-[#f2cf84] focus:outline-none"
            />
            <p className="font-mono text-[11px] text-slate-400">
              Deck ativo selecionado: {activeDeck?.name ?? 'Inicial'} (
              {activeDeckCardIds.length} cartas)
            </p>
          </div>

          {errorMsg && (
            <p className="rounded border border-rose-500/50 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
              {errorMsg}
            </p>
          )}

          <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
            <div className="rounded-xl border border-[#f2cf84]/45 bg-black/45 p-4 space-y-3">
              <h2 className="font-display text-sm font-bold text-[#f6e4ba]">
                Criar Nova Sala
              </h2>
              <div className="flex gap-1.5">
                {([20, 40] as const).map((hp) => (
                  <button
                    key={hp}
                    type="button"
                    onClick={() => setStartingLife(hp)}
                    className={`flex-1 rounded border py-1 font-mono text-[10.5px] font-bold ${
                      startingLife === hp
                        ? 'border-[#f2cf84] bg-[#2e2310] text-[#f6dc9c]'
                        : 'border-white/15 bg-black/50 text-slate-400'
                    }`}
                  >
                    {hp === 20 ? '20 HP (Padrão)' : '40 HP (Commander)'}
                  </button>
                ))}
              </div>
              <GameButton
                variant="primary"
                size="md"
                className="w-full"
                onClick={async () => {
                  playSfx('PORTAL');
                  const created = await sendAction({
                    action: 'CREATE',
                    playerName,
                    startingLife,
                    deckCardIds: activeDeckCardIds,
                  });
                  if (created) setMySlot(1);
                }}
              >
                <Users className="h-4 w-4" />
                Criar Sala PvP
              </GameButton>
            </div>

            <div className="rounded-xl border border-sky-400/45 bg-black/45 p-4 space-y-3">
              <h2 className="font-display text-sm font-bold text-sky-200">
                Entrar com Código
              </h2>
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Ex: PERIM-4821"
                className="w-full rounded-md border border-sky-400/40 bg-[#090c12] px-3 py-1.5 font-mono text-xs font-bold uppercase text-white"
              />
              <GameButton
                variant="arcane"
                size="md"
                className="w-full"
                disabled={joinCode.trim().length < 5}
                onClick={async () => {
                  playSfx('PORTAL');
                  const joined = await sendAction({
                    action: 'JOIN',
                    code: joinCode,
                    playerName,
                    deckCardIds: activeDeckCardIds,
                  });
                  if (joined) setMySlot(2);
                }}
              >
                <Swords className="h-4 w-4" />
                Entrar na Sala
              </GameButton>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const me = mySlot === 1 ? room.p1 : room.p2;
  const opp = mySlot === 1 ? room.p2 : room.p1;
  const isMyTurn = room.status === 'PLAYING' && room.activeSlot === mySlot;

  return (
    <div className="space-y-4">
      {/* Room HUD */}
      <header className="game-surface-gold flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded border border-[#f2cf84]/60 bg-[#2e2310] px-2.5 py-1 font-mono text-xs font-black text-[#f6dc9c]">
            SALA {room.code}
          </span>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(room.code);
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            className="inline-flex items-center gap-1 rounded border border-white/15 bg-black/50 px-2 py-1 font-mono text-[10px] text-slate-200 hover:border-[#f2cf84]"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            {copied ? 'Copiado!' : 'Copiar Código'}
          </button>
          <span className="font-mono text-xs text-slate-300">
            Turno {room.turn} ·{' '}
            {room.status === 'WAITING'
              ? 'Aguardando Jogador 2...'
              : room.status === 'FINISHED'
                ? 'Partida Encerrada'
                : isMyTurn
                  ? 'SUA VEZ'
                  : `Vez de ${opp?.name ?? 'Oponente'}`}
          </span>
        </div>

        <GameButton
          variant="danger"
          size="sm"
          onClick={() => {
            setRoom(null);
            setMySlot(null);
          }}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Sair da Sala
        </GameButton>
      </header>

      {room.status === 'WAITING' && (
        <section className="game-surface rounded-xl p-8 text-center space-y-2">
          <p className="font-display text-lg font-bold text-[#f6e4ba]">
            Compartilhe o código <span className="font-mono text-sky-300">{room.code}</span>
          </p>
          <p className="text-xs text-slate-300">
            Seu amigo pode abrir <strong>/pvp</strong> no celular pela rede local e
            entrar instantaneamente!
          </p>
        </section>
      )}

      {room.status !== 'WAITING' && me && opp && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Battlefield Column */}
          <div className="space-y-3 lg:col-span-9">
            {/* Opponent Board */}
            <section className="game-surface rounded-xl p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-display text-sm font-bold text-rose-200">
                  {opp.name} (Mão: {opp.hand.length})
                </span>
                <span className="inline-flex items-center gap-1 rounded bg-rose-950/70 px-2.5 py-0.5 font-mono text-sm font-black text-rose-200">
                  <Heart className="h-3.5 w-3.5 fill-rose-400 text-rose-400" />
                  {opp.life}
                </span>
              </div>
              <div className="flex min-h-[104px] flex-wrap gap-2">
                {opp.battlefield.map((p) => {
                  const def = CARDS_BY_ID.get(p.cardId);
                  return (
                    <div
                      key={p.uid}
                      className={`w-[74px] transition ${p.tapped ? 'rotate-6 opacity-70' : ''}`}
                    >
                      {def ? <RealMtgCard card={def} size="small" /> : null}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Your Board */}
            <section className="game-surface-gold rounded-xl p-3.5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-sm font-bold text-[#f6e4ba]">
                  {me.name} (Você)
                </span>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-950/70 px-2.5 py-0.5 font-mono text-sm font-black text-emerald-200">
                    <Heart className="h-3.5 w-3.5 fill-emerald-400 text-emerald-400" />
                    {me.life}
                  </span>
                  <GameButton
                    variant="primary"
                    size="sm"
                    disabled={!isMyTurn}
                    onClick={() => {
                      playSfx('ATTACK');
                      void sendAction({
                        action: 'ATTACK_ALL',
                        code: room.code,
                        slot: mySlot,
                      });
                    }}
                  >
                    <Swords className="h-3.5 w-3.5" />
                    Atacar
                  </GameButton>
                  <GameButton
                    variant="arcane"
                    size="sm"
                    disabled={!isMyTurn}
                    onClick={() => {
                      playSfx('CLICK');
                      void sendAction({
                        action: 'PASS_TURN',
                        code: room.code,
                        slot: mySlot,
                      });
                    }}
                  >
                    Passar Turno
                  </GameButton>
                </div>
              </div>

              <div className="flex min-h-[104px] flex-wrap gap-2">
                {me.battlefield.map((p) => {
                  const def = CARDS_BY_ID.get(p.cardId);
                  return (
                    <button
                      key={p.uid}
                      type="button"
                      title={
                        p.type === 'CREATURE' && !p.tapped
                          ? 'Clique para ativar/desativar Postura de Bloqueio'
                          : p.name
                      }
                      onClick={() => {
                        if (p.type === 'CREATURE' && !p.tapped) {
                          playSfx('CLICK');
                          void sendAction({
                            action: 'TOGGLE_GUARD',
                            code: room.code,
                            slot: mySlot,
                            uid: p.uid,
                          });
                        }
                      }}
                      className={`relative w-[74px] transition ${
                        p.tapped ? 'rotate-6 opacity-70' : ''
                      } ${p.guarding ? 'ring-2 ring-sky-400 rounded-[5px]' : ''}`}
                    >
                      {def ? <RealMtgCard card={def} size="small" /> : null}
                      {p.guarding && (
                        <span className="absolute inset-x-0 bottom-0 rounded-b bg-sky-600/95 text-center font-mono text-[8.5px] font-black text-white">
                          🛡️ BLOQ
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Quick MTG Arena Emotes */}
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2">
                <span className="font-mono text-[10px] text-slate-400">
                  Emotes:
                </span>
                {['Olá!', 'Boa jogada!', 'Pensando...', 'Oops!', 'Bom jogo!'].map(
                  (em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => {
                        playSfx('CLICK');
                        void sendAction({
                          action: 'EMOTE',
                          code: room.code,
                          slot: mySlot,
                          text: em,
                        });
                      }}
                      className="rounded-full border border-white/15 bg-black/50 px-2 py-0.5 font-display text-[10px] font-semibold text-slate-200 hover:border-[#f2cf84] hover:text-[#f2cf84]"
                    >
                      {em}
                    </button>
                  )
                )}
                {room.lastEmote && (
                  <span className="ml-auto rounded border border-[#f2cf84]/45 bg-[#2e2310]/80 px-2 py-0.5 font-display text-[10.5px] font-bold text-[#f6dc9c]">
                    💬 {room.lastEmote.name}: &ldquo;{room.lastEmote.text}&rdquo;
                  </span>
                )}
              </div>

              {/* Your Hand */}
              <div className="mt-3 border-t border-white/10 pt-3">
                <p className="mb-2 font-mono text-[10.5px] uppercase text-slate-400">
                  Sua Mão ({me.hand.length}) — clique para jogar no seu turno
                </p>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {me.hand.map((cid, idx) => {
                    const def = CARDS_BY_ID.get(cid);
                    if (!def) return null;
                    return (
                      <button
                        key={`${cid}-${idx}`}
                        type="button"
                        disabled={!isMyTurn}
                        onClick={() => {
                          playSfx(def.type === 'LAND' ? 'LAND' : 'SPELL');
                          void sendAction({
                            action: 'PLAY_CARD',
                            code: room.code,
                            slot: mySlot,
                            handIndex: idx,
                          });
                        }}
                        className="w-[92px] shrink-0 transition hover:-translate-y-1.5 disabled:opacity-60"
                      >
                        <RealMtgCard card={def} size="small" />
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>

          {/* Live Shared Log */}
          <aside className="game-surface flex max-h-[65vh] flex-col rounded-xl p-3 lg:col-span-3">
            <h3 className="mb-2 font-display text-xs font-bold uppercase text-[#f2cf84]">
              Log Compartilhado
            </h3>
            <div className="flex-1 space-y-1 overflow-y-auto font-readable text-[11px] text-slate-300">
              {room.log.map((line, i) => (
                <p key={i} className="border-b border-white/[0.05] pb-1">
                  {line}
                </p>
              ))}
            </div>
            {room.winnerSlot && (
              <div className="mt-3 rounded-lg border border-[#f2cf84] bg-[#2e2310] p-2.5 text-center">
                <Trophy className="mx-auto h-5 w-5 text-[#f2cf84]" />
                <p className="mt-1 font-display text-xs font-extrabold text-white">
                  {room.winnerSlot === mySlot ? 'VITÓRIA PVP!' : 'DERROTA PVP'}
                </p>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
