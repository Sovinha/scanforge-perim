'use client';

import { useMemo } from 'react';
import {
  Coins,
  Flame,
  Layers,
  Minus,
  PackageOpen,
  Plus,
  Recycle,
  ShieldAlert,
  Store,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { CARDS_BY_ID } from '@/engine/catalog';
import { isBasicLandId } from '@/engine/collection';
import { MTG_FORMATS_BY_ID, validateDeckForFormat } from '@/engine/formats';
import {
  CAREER_BOOSTER_COST,
  type CareerDeckState,
  type CareerEventType,
  type CareerSave,
} from '@/engine/career';
import { playSfx } from '@/engine/sfx';
import { GameButton, GamePanel } from '@/components/ui/GameControls';
import type { CardDef } from '@/engine/types';

interface CareerHubProps {
  save: CareerSave;
  onStartEvent: (eventId: string) => void;
  onOpenBooster: () => void;
  onUpdateDeck: (deck: CareerDeckState) => void;
  onReset: () => void;
  onNavigate: (tab: 'CIRCUIT' | 'DECK' | 'MARKET') => void;
}

const BASIC_LANDS = ['plains', 'island', 'swamp', 'mountain', 'forest'];

const EVENT_META: Record<
  CareerEventType,
  { label: string; icon: typeof Swords; accent: string }
> = {
  SHOP_TABLE: {
    label: 'Mesa de Loja · Grátis',
    icon: Store,
    accent: 'border-emerald-400/55 bg-emerald-950/40 text-emerald-200',
  },
  DUEL_1V1: {
    label: '1v1',
    icon: Swords,
    accent: 'border-sky-400/55 bg-sky-950/40 text-sky-200',
  },
  DUEL_2V2: {
    label: '2v2',
    icon: Users,
    accent: 'border-violet-400/55 bg-violet-950/40 text-violet-200',
  },
  DUEL_FFA4: {
    label: 'FFA4',
    icon: Flame,
    accent: 'border-orange-400/55 bg-orange-950/40 text-orange-200',
  },
};

function getDeckQty(deck: CareerDeckState, cardId: string): number {
  return deck.entries.find((e) => e.cardId === cardId)?.qty ?? 0;
}

function cardName(cardId: string): string {
  return CARDS_BY_ID.get(cardId)?.name ?? cardId;
}

export function CareerHub({
  save,
  onStartEvent,
  onOpenBooster,
  onUpdateDeck,
  onReset,
  onNavigate,
}: CareerHubProps) {
  const format = MTG_FORMATS_BY_ID.get(save.formatId);
  const maxCopies = format?.maxCopies ?? 4;
  const deckSizeTarget = format?.hasCommanderZone ? 99 : 60;
  const deckTotal = save.deck.entries.reduce((sum, e) => sum + e.qty, 0);
  const collectionEntries = useMemo(
    () =>
      Object.entries(save.collection)
        .filter(([, qty]) => qty > 0)
        .sort((a, b) => cardName(a[0]).localeCompare(cardName(b[0]))),
    [save.collection]
  );
  const sortedDeckEntries = useMemo(
    () =>
      [...save.deck.entries].sort(
        (a, b) =>
          (CARDS_BY_ID.get(a.cardId)?.cmc ?? 0) -
            (CARDS_BY_ID.get(b.cardId)?.cmc ?? 0) ||
          cardName(a.cardId).localeCompare(cardName(b.cardId))
      ),
    [save.deck.entries]
  );
  const legality = useMemo(
    () => validateDeckForFormat(save.deck.entries, save.formatId),
    [save.deck.entries, save.formatId]
  );
  const lastResult = save.history[0];

  const addToDeck = (cardId: string) => {
    const current = getDeckQty(save.deck, cardId);
    const basic = isBasicLandId(cardId);
    const owned = basic ? 24 : (save.collection[cardId] ?? 0);
    const limit = basic ? 24 : Math.min(maxCopies, owned);
    if (current >= limit) return;
    playSfx('CLICK');
    onUpdateDeck({
      ...save.deck,
      entries: save.deck.entries.some((e) => e.cardId === cardId)
        ? save.deck.entries.map((e) =>
            e.cardId === cardId ? { ...e, qty: e.qty + 1 } : e
          )
        : [...save.deck.entries, { cardId, qty: 1 }],
    });
  };

  const removeFromDeck = (cardId: string) => {
    const current = getDeckQty(save.deck, cardId);
    if (current <= 0) return;
    playSfx('CLICK');
    onUpdateDeck({
      ...save.deck,
      entries:
        current <= 1
          ? save.deck.entries.filter((e) => e.cardId !== cardId)
          : save.deck.entries.map((e) =>
              e.cardId === cardId ? { ...e, qty: e.qty - 1 } : e
            ),
    });
  };

  const renderCollectionCard = (cardId: string, owned: number) => {
    const card: CardDef | undefined = CARDS_BY_ID.get(cardId);
    const inDeck = getDeckQty(save.deck, cardId);
    const basic = isBasicLandId(cardId);
    const limit = basic ? 24 : Math.min(maxCopies, owned);
    const canAdd = inDeck < limit;
    return (
      <div
        key={cardId}
        className="flex items-center justify-between gap-2 rounded-[6px] border border-[#6f5322]/45 bg-black/45 px-2.5 py-1.5"
      >
        <div className="min-w-0">
          <p className="truncate font-display text-[11.5px] font-bold text-[#f6e4ba]">
            {card?.name ?? cardId}
          </p>
          <p className="font-mono text-[9.5px] text-slate-400">
            {basic ? 'Ilimitado' : `Possui ${owned} · Deck ${inDeck}/${limit}`}
            {card ? ` · CMC ${card.cmc}` : ''}
          </p>
        </div>
        <button
          type="button"
          disabled={!canAdd}
          onClick={() => addToDeck(cardId)}
          title={canAdd ? 'Adicionar ao deck' : 'Limite atingido'}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-emerald-400/50 bg-emerald-950/50 text-emerald-200 transition hover:bg-emerald-900/60 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  };

  return (
    <div className="mx-auto flex max-w-[1500px] flex-col gap-3">
      {/* PRO CIRCUIT HEADER */}
      <GamePanel
        tone="gold"
        className="flex flex-wrap items-center justify-between gap-3 p-3.5"
      >
        <div className="flex items-center gap-3">
          <div className="game-chamfer-sm flex h-11 w-11 items-center justify-center border border-[#c99a45]/80 bg-gradient-to-b from-[#3d2d12] to-[#1a1409] text-[#f2cf84]">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-lg font-extrabold tracking-wide text-[#f6e4ba]">
              Circuito Pro · Carreira
            </h1>
            <p className="font-mono text-[10.5px] text-slate-300">
              Formato: <strong className="text-[#f2cf84]">{format?.label ?? save.formatId}</strong>{' '}
              · {save.basicDeckId} · Banlist ativa
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-3 rounded-lg border border-[#c99a45]/45 bg-black/50 px-3 py-1.5 font-mono text-[11px]">
            <span className="inline-flex items-center gap-1 text-[#f2cf84]">
              <Coins className="h-3.5 w-3.5" />
              <strong className="text-base">{save.gold}</strong> Gold
            </span>
            <span className="text-slate-300">
              <strong className="text-base text-emerald-300">{save.streak}</strong> streak
            </span>
            <span className="text-slate-300">
              {save.wins}V · {save.losses}D
            </span>
            <span className="text-slate-400">
              {collectionEntries.length} cartas
            </span>
          </div>

          <GameButton
            variant="primary"
            size="sm"
            disabled={save.gold < CAREER_BOOSTER_COST || Boolean(save.pendingMatch)}
            onClick={() => {
              playSfx('BOOSTER');
              onOpenBooster();
            }}
          >
            <PackageOpen className="h-3.5 w-3.5" />
            Abrir Booster ({CAREER_BOOSTER_COST}G)
          </GameButton>

          <GameButton
            variant="arcane"
            size="sm"
            onClick={() => {
              playSfx('CLICK');
              onNavigate('DECK');
            }}
          >
            <Layers className="h-3.5 w-3.5" />
            Editor de Deck
          </GameButton>

          <GameButton
            variant="secondary"
            size="sm"
            onClick={() => {
              playSfx('CLICK');
              onNavigate('MARKET');
            }}
          >
            <Store className="h-3.5 w-3.5" />
            Mercado
          </GameButton>

          <GameButton
            variant="ghost"
            size="sm"
            onClick={() => {
              if (window.confirm('Reiniciar a carreira apagará banca, coleção e troféus. Continuar?')) {
                onReset();
              }
            }}
          >
            Reiniciar
          </GameButton>
        </div>
      </GamePanel>

      {save.pendingMatch && (
        <div className="rounded-[7px] border border-amber-400/50 bg-amber-950/40 px-3 py-2 font-mono text-[11px] text-amber-200">
          ⏳ Partida pendente: <strong>{save.pendingMatch.label}</strong>. Conclua o
          duelo na Mesa para liberar novos eventos.
          <a
            href="/duel?careerMode=1&autostart=1"
            className="ml-2 underline decoration-amber-300/70 hover:text-amber-100"
          >
            Continuar na Mesa
          </a>
        </div>
      )}

      {lastResult && (
        <GamePanel
          tone="obsidian"
          className={`flex flex-wrap items-center justify-between gap-2 border-l-4 px-3 py-2 text-[11px] ${
            lastResult.won
              ? 'border-l-emerald-400'
              : 'border-l-rose-500'
          }`}
        >
          <span className="font-display font-bold text-[#f6e4ba]">
            {lastResult.won ? '🏆' : '💀'} Última partida: {lastResult.label}
            {lastResult.arenaFormat ? ` (${lastResult.arenaFormat})` : ''} —{' '}
            <span className={lastResult.won ? 'text-emerald-300' : 'text-rose-300'}>
              {lastResult.won ? 'Vitória' : 'Derrota'}
            </span>
            {lastResult.postMatchEvent ? (
              <span className="ml-2 font-mono text-[10px] font-normal text-slate-400">
                · {lastResult.postMatchEvent.label}
                {lastResult.postMatchEvent.goldDelta > 0
                  ? ` (+${lastResult.postMatchEvent.goldDelta}G)`
                  : ''}
              </span>
            ) : null}
          </span>
          <span className="font-mono text-slate-400">
            Taxa -{lastResult.goldSpent}G · Prêmio +{lastResult.goldGained}G ·{' '}
            {lastResult.turns} turnos
          </span>
        </GamePanel>
      )}

      {/* EVENT POSTER GRID */}
      <GamePanel tone="obsidian" className="space-y-3 p-4">
        <div className="flex items-center gap-2">
          <Swords className="h-4 w-4 text-[#f2cf84]" />
          <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#f6e4ba]">
            Eventos do Circuito
          </h2>
          <span className="font-mono text-[10px] text-slate-400">
            Semana {save.weekKey} · prêmios sorteados por RNG
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {save.events.map((event) => {
            const meta = EVENT_META[event.type];
            const Icon = meta.icon;
            const canEnter =
              !save.pendingMatch && save.gold >= event.entryCost;
            return (
              <div
                key={event.id}
                className="relative flex flex-col justify-between gap-2 overflow-hidden rounded-[8px] border border-[#6f5322]/55 bg-gradient-to-b from-[#141a26] to-[#0a0d13] p-3 shadow-[0_8px_18px_rgba(0,0,0,0.45)]"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${meta.accent}`}
                    >
                      <Icon className="h-3 w-3" />
                      {meta.label}
                    </span>
                    <span className="font-mono text-[10px] text-amber-300">
                      {'★'.repeat(event.difficulty)}
                    </span>
                  </div>
                  <h3 className="font-display text-sm font-extrabold text-[#f6e4ba]">
                    {event.label}
                  </h3>
                  <p className="text-[11px] leading-snug text-slate-400">
                    {event.description}
                  </p>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between font-mono text-[10.5px]">
                    <span className="text-slate-300">
                      Taxa: {event.entryCost === 0 ? 'Grátis' : `${event.entryCost}G`}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[#f2cf84]">
                      <Coins className="h-3 w-3" /> +{event.rewardGold}G
                    </span>
                  </div>
                  <GameButton
                    variant={canEnter ? 'primary' : 'secondary'}
                    size="sm"
                    disabled={!canEnter}
                    className="w-full"
                    onClick={() => {
                      playSfx('CLICK');
                      onStartEvent(event.id);
                    }}
                  >
                    {save.pendingMatch
                      ? 'Partida pendente'
                      : save.gold < event.entryCost
                        ? 'Gold insuficiente'
                        : 'Entrar no evento'}
                  </GameButton>
                </div>
              </div>
            );
          })}
        </div>
        <p className="font-mono text-[10px] text-slate-500">
          Derrota não concede prêmio. A Mesa de Loja é grátis e funciona como
          resgate anti-softlock.
        </p>
      </GamePanel>

      {/* DECK + COLLECTION */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <GamePanel tone="obsidian" className="flex flex-col gap-2 p-3.5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#f2cf84]" />
              <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#f6e4ba]">
                Minha Coleção
              </h2>
            </div>
            <span className="font-mono text-[10px] text-slate-400">
              {collectionEntries.length} única(s) · isolada do catálogo global
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[10px] text-slate-400">
              Terrenos Básicos:
            </span>
            {BASIC_LANDS.map((landId) => (
              <button
                key={landId}
                type="button"
                onClick={() => addToDeck(landId)}
                className="inline-flex items-center gap-1 rounded border border-emerald-400/45 bg-emerald-950/40 px-2 py-1 font-mono text-[10px] font-bold text-emerald-200 transition hover:bg-emerald-900/60"
              >
                <Plus className="h-3 w-3" />
                {cardName(landId)}
              </button>
            ))}
          </div>

          <div className="max-h-[320px] overflow-y-auto pr-1">
            {collectionEntries.length === 0 ? (
              <p className="rounded border border-dashed border-white/15 py-6 text-center text-[11px] text-slate-400">
                Sua coleção está vazia. Abra boosters para conseguir cartas.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {collectionEntries.map(([cardId, qty]) =>
                  renderCollectionCard(cardId, qty)
                )}
              </div>
            )}
          </div>
        </GamePanel>

        <GamePanel tone="gold" className="flex flex-col gap-2 p-3.5 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-[#f2cf84]" />
              <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#f6e4ba]">
                Seu Deck
              </h2>
            </div>
            <span
              className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
                deckTotal === deckSizeTarget
                  ? 'border-emerald-400/50 bg-emerald-950/50 text-emerald-200'
                  : 'border-amber-400/50 bg-amber-950/50 text-amber-200'
              }`}
            >
              {deckTotal}/{deckSizeTarget} cartas
            </span>
          </div>

          {legality.violations.length > 0 && (
            <p className="rounded border border-rose-500/45 bg-rose-950/50 px-2 py-1 text-[10px] text-rose-200">
              ⚠ {legality.violations[0].reasonPt}
              {legality.violations.length > 1
                ? ` (+${legality.violations.length - 1} outra(s))`
                : ''}
            </p>
          )}

          {save.deck.commanderCardId && (
            <div className="rounded border border-[#c99a45]/45 bg-[#2a2112]/70 px-2.5 py-1.5 font-mono text-[10px] text-[#f6dc9c]">
              👑 Comandante: <strong>{cardName(save.deck.commanderCardId)}</strong>
            </div>
          )}

          <div className="max-h-[360px] flex-1 overflow-y-auto pr-1">
            {sortedDeckEntries.length === 0 ? (
              <p className="rounded border border-dashed border-white/15 py-6 text-center text-[11px] text-slate-400">
                Adicione cartas da sua coleção à esquerda.
              </p>
            ) : (
              <div className="flex flex-col gap-1.5">
                {sortedDeckEntries.map((entry) => {
                  const card = CARDS_BY_ID.get(entry.cardId);
                  return (
                    <div
                      key={entry.cardId}
                      className="flex items-center justify-between gap-2 rounded-[6px] border border-[#c99a45]/35 bg-black/45 px-2.5 py-1.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-display text-[11.5px] font-bold text-[#f6e4ba]">
                          {card?.name ?? entry.cardId}
                        </p>
                        <p className="font-mono text-[9.5px] text-slate-400">
                          {card?.type ?? 'CARTA'} · CMC {card?.cmc ?? 0}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => removeFromDeck(entry.cardId)}
                          className="flex h-7 w-7 items-center justify-center rounded border border-rose-400/45 bg-rose-950/40 text-rose-200 transition hover:bg-rose-900/60"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-7 text-center font-mono text-[11px] font-bold text-[#f2cf84]">
                          ×{entry.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => addToDeck(entry.cardId)}
                          className="flex h-7 w-7 items-center justify-center rounded border border-emerald-400/45 bg-emerald-950/40 text-emerald-200 transition hover:bg-emerald-900/60"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <p className="font-mono text-[10px] text-slate-500">
            Limite: {maxCopies} cópia(s) por carta
            {format?.hasCommanderZone ? ' · Commander singleton + comandante' : ''}.
          </p>
        </GamePanel>
      </div>

      {/* TROPHY SHELF */}
      <GamePanel tone="obsidian" className="space-y-2 p-3.5">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-[#f2cf84]" />
          <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#f6e4ba]">
            Estante de Troféus e Histórico
          </h2>
          <span className="font-mono text-[10px] text-slate-400">
            Melhor streak: {save.bestStreak} · {save.played} partida(s)
          </span>
        </div>
        {save.trophies.length === 0 ? (
          <p className="rounded border border-dashed border-white/15 py-5 text-center text-[11px] text-slate-400">
            Nenhum troféu ainda. Vença eventos pagos para começar a estante.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {[...save.trophies].reverse().slice(0, 12).map((trophy) => (
              <span
                key={trophy.id}
                className="inline-flex items-center gap-1.5 rounded border border-[#c99a45]/50 bg-[#2a2112]/80 px-2.5 py-1 font-mono text-[10px] font-bold text-[#f6dc9c]"
                title={new Date(trophy.earnedAt).toLocaleString('pt-BR')}
              >
                <Trophy className="h-3 w-3" />
                {trophy.label}
              </span>
            ))}
          </div>
        )}
        {save.recycledGold > 0 && (
          <p className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-400">
            <Recycle className="h-3 w-3" /> {save.recycledGold} Gold já reciclado de
            duplicatas
          </p>
        )}
      </GamePanel>
    </div>
  );
}
