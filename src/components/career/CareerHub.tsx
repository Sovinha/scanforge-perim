'use client';

import { useState } from 'react';

import {
  Coins,
  Flame,
  Layers,
  PackageOpen,
  Recycle,
  Store,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { MTG_FORMATS_BY_ID } from '@/engine/formats';
import {
  CAREER_BOOSTER_COST,
  CAREER_DAILY_WIN_BONUS,
  getCareerDayKey,
  type CareerEventType,
  type CareerSave,
} from '@/engine/career';
import { playSfx } from '@/engine/sfx';
import { CareerSeasonPanel } from './CareerSeasonPanel';
import { claimCareerEmailReward } from '@/engine/career';
import { GameButton, GamePanel } from '@/components/ui/GameControls';

interface CareerHubProps {
  save: CareerSave;
  onStartEvent: (eventId: string) => void;
  onStakeDecision: (accept: boolean) => void;
  onClaimEmail: (emailId: string) => void;
  onOpenBooster: () => void;
  onReset: () => void;
  onNavigate: (tab: 'CIRCUIT' | 'DECK' | 'MARKET') => void;
}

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

export function CareerHub({
  save,
  onStartEvent,
  onStakeDecision,
  onClaimEmail,
  onOpenBooster,
  onReset,
  onNavigate,
}: CareerHubProps) {
  const [showInbox, setShowInbox] = useState(false);
  const format = MTG_FORMATS_BY_ID.get(save.formatId);
  const collectionCount = Object.keys(save.collection).length;
  const lastResult = save.history[0];
  const dailyBonusAvailable = save.lastDailyBonusDate !== getCareerDayKey();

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
              {collectionCount} cartas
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

      <button
        type='button'
        onClick={() => setShowInbox(true)}
        className='rounded-[7px] border border-sky-400/50 bg-sky-950/40 px-3 py-2 font-mono text-[11px] text-sky-200 hover:bg-sky-900/40'
      >
        E-mail ({(save.inbox ?? []).filter((m) => !m.read).length} novos)
      </button>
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
                  {save.pendingMatch.preEvent && (
            <div className="mt-1 border-t border-amber-400/30 pt-1 text-left">
              <p>
                <strong>{save.pendingMatch.preEvent.label}</strong> -
                {save.pendingMatch.preEvent.description}
              </p>
              {save.pendingMatch.preEvent.kind === 'GOLD_GIFT' && (
                <p className="text-emerald-300">
                  +{save.pendingMatch.preEvent.goldDelta}G recebidos na entrada.
                </p>
              )}
              {save.pendingMatch.preEvent.kind === 'STAKE_CHOICE' &&
                !save.pendingMatch.stakeSettled && (
                <div className="mt-1 flex gap-2">
                  <button
                    type="button"
                    onClick={() => onStakeDecision(true)}
                    className="rounded border border-emerald-400/60 bg-emerald-950/60 px-2 py-0.5 font-bold text-emerald-200 hover:bg-emerald-900/60"
                  >
                    Apostar {save.pendingMatch.preEvent.stakeAmount}G (dobro se vencer)
                  </button>
                  <button
                    type="button"
                    onClick={() => onStakeDecision(false)}
                    className="rounded border border-white/25 bg-black/50 px-2 py-0.5 font-bold text-slate-300 hover:bg-white/10"
                  >
                    Recusar
                  </button>
                </div>
              )}
              {save.pendingMatch.preEvent.kind === 'STAKE_CHOICE' &&
                save.pendingMatch.stakeSettled && (
                <p>
                  {save.pendingMatch.stake
                    ? 'Aposta ativa: vencer paga o DOBRO de volta!'
                    : 'Aposta recusada.'}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {dailyBonusAvailable && !save.pendingMatch && (
        <div className="rounded-[7px] border border-emerald-400/45 bg-emerald-950/35 px-3 py-2 font-mono text-[11px] text-emerald-200">
          🎁 Bônus de 1ª vitória do dia disponível: <strong>+{CAREER_DAILY_WIN_BONUS}G</strong> na
          próxima vitória (vale na Mesa de Loja grátis).
        </div>
      )}

      <CareerSeasonPanel save={save} />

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
            Taxa -{lastResult.goldSpent}G · Prêmio +{lastResult.goldGained}G
            {lastResult.dailyBonus ? (
              <span className="text-emerald-300">
                {' '}
                (inclui +{lastResult.dailyBonus}G diário)
              </span>
            ) : null}{' '}
            · {lastResult.turns} turnos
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

      {showInbox && (
        <div
          className='fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4'
          onClick={() => setShowInbox(false)}
        >
          <div
            className='max-h-[80vh] w-full max-w-lg overflow-y-auto rounded-[10px] border border-sky-400/40 bg-[#0a0d13] p-4'
            onClick={(e) => e.stopPropagation()}
          >
            <p className='mb-3 font-display text-sm font-extrabold text-sky-200'>
              Caixa de Entrada
            </p>
            {(save.inbox ?? []).length === 0 && (
              <p className='text-xs text-slate-500'>Nenhum e-mail ainda.</p>
            )}
            {(save.inbox ?? []).map((mail) => (
              <div
                key={mail.id}
                className='mb-2 rounded border border-white/10 bg-black/40 p-2.5'
              >
                <p className='font-mono text-[10px] text-slate-400'>
                  {mail.from}
                  {!mail.read ? (
                    <span className='text-amber-300'> NOVO</span>
                  ) : null}
                </p>
                <p className='font-display text-[12px] font-bold text-white'> {mail.subject}</p>
                <p className='text-[11px] text-slate-300'>{mail.body}</p>
                {mail.rewardGold && !mail.claimed && (
                  <button
                    type='button'
                    onClick={() => onClaimEmail(mail.id)}
                    className='mt-1 rounded border border-emerald-400/60 bg-emerald-950/50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-200'
                  >
                    Coletar +{mail.rewardGold}G
                    {mail.rewardBooster ? ' + booster' : null}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
