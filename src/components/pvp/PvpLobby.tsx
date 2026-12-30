'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Copy, Link2, MessageCircle, Share2, Swords, Users } from 'lucide-react';
import { GameButton, GamePanel } from '@/components/ui/GameControls';
import { NamePlate } from '@/components/ui/ManaPentagon';
import { PageHero } from '@/components/ui/PageHero';
import { getDynamicCardRecord, isBuiltInCard } from '@/engine/dynamicCards';
import { getDeckFormatIssue, MTG_FORMATS, MTG_FORMATS_BY_ID, type MtgFormatId } from '@/engine/formats';
import { getLoanDeck, hasSpells, LOAN_DECKS } from '@/engine/loanDecks';
import { expandMainDeckIds, expandSideboardEntries, type MatchSeriesFormat } from '@/engine/matchSeries';
import type { PvpInvite, PvpLobbyRoom, PvpRoomView } from '@/engine/pvpPlay';
import { useAccount } from '@/store/useAccount';
import { useGameStore } from '@/store/useGameStore';

export const NAME_KEY = 'scanforge-pvp-name-v1';
const SERIES: Array<{ id: MatchSeriesFormat; label: string }> = [
  { id: 'BO1', label: 'Uma partida' },
  { id: 'BO3', label: 'Melhor de 3' },
  { id: 'BO5', label: 'Melhor de 5' },
];
const seriesLabel = (id: MatchSeriesFormat) => SERIES.find((s) => s.id === id)!.label;
export const FIELD = 'h-12 w-full rounded-lg border border-white/20 bg-black/50 px-3.5 text-base text-white placeholder:text-slate-400 focus:border-[#d6a954] focus:outline-none';
export const waited = (sec: number) => (sec < 60 ? 'agora mesmo' : `há ${Math.floor(sec / 60)} min`);

/** Who is waiting now, asked again every few seconds. */
export function useOpenRooms(): { rooms: PvpLobbyRoom[]; playing: number } | null {
  const [lobby, setLobby] = useState<{ rooms: PvpLobbyRoom[]; playing: number } | null>(null);
  useEffect(() => {
    const load = async () => {
      if (document.visibilityState !== 'visible') return;
      const res = await fetch('/api/pvp-room?lobby=1', { cache: 'no-store' }).catch(() => null);
      if (res?.ok) setLobby((await res.json()) as { rooms: PvpLobbyRoom[]; playing: number });
    };
    void load();
    const timer = window.setInterval(() => void load(), 5000);
    return () => window.clearInterval(timer);
  }, []);
  return lobby;
}

/** Account name, or a field for visitors. */
export function PlayerName({ name, onChange, reason }: { name: string; onChange: (name: string) => void; reason: string }) {
  const { user, open: openAccount, status } = useAccount();
  if (user) {
    return (
      <p className="text-base text-slate-200">
        Jogando como <strong className="text-white">{user.displayName}</strong>. PvP: {user.pvp.wins}V {user.pvp.losses}D
      </p>
    );
  }
  return (
    <div className="space-y-1.5">
      <input value={name} onChange={(e) => onChange(e.target.value)} maxLength={24} placeholder="Seu nome" aria-label="Seu nome" className={FIELD} />
      {status !== 'LOADING' && (
        <p className="text-sm text-slate-300">
          <button type="button" onClick={() => openAccount('login')} className="min-h-9 font-semibold text-[#f2cf84] hover:underline">
            Entre na conta
          </button>{' '}
          {reason}
        </p>
      )}
    </div>
  );
}

export function PvpLobby({
  invite,
  busy,
  error,
  onEnter,
}: {
  /** The room of the link, when it came from one. */
  invite: PvpInvite | null;
  busy: boolean;
  error: string | null;
  onEnter: (payload: Record<string, unknown>) => void;
}) {
  const decks = useGameStore((s) => s.decks);
  const activeDeckId = useGameStore((s) => s.activeDeckId);
  const [deckId, setDeckId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [pickedFormat, setPickedFormat] = useState<MtgFormatId | null>(invite?.open ? invite.formatId : null);
  const [series, setSeries] = useState<MatchSeriesFormat>('BO1');
  const [code, setCode] = useState('');
  const lobby = useOpenRooms();
  // Career decks only meet each other.
  const rooms = lobby?.rooms.filter((r) => r.careerPower === null) ?? [];
  const careers = (lobby?.rooms.length ?? 0) - rooms.length;

  useEffect(() => setName(localStorage.getItem(NAME_KEY) ?? ''), []);

  // Whoever has no deck to play with yet starts with a borrowed one.
  const favourite = decks.find((d) => d.id === activeDeckId) ?? decks[0];
  const usable = hasSpells(favourite) && !(invite?.open && getDeckFormatIssue(favourite.entries, invite.formatId, favourite.commanderCardId));
  const chosenId = deckId ?? (usable ? favourite.id : LOAN_DECKS[0].id);
  const own = decks.find((d) => d.id === chosenId);
  const issues = useMemo(() => new Map(MTG_FORMATS.map((f) => [f.id, own ? getDeckFormatIssue(own.entries, f.id, own.commanderCardId) : undefined])), [own]);
  const formatId = pickedFormat ?? MTG_FORMATS.find((f) => !issues.get(f.id))?.id ?? 'STANDARD';
  const issue = issues.get(formatId);

  const enter = (payload: Record<string, unknown>, playIn: MtgFormatId = formatId) => {
    const deck = own ?? getLoanDeck(chosenId, playIn);
    const deckCardIds = expandMainDeckIds(deck);
    const sideboardCardIds = expandSideboardEntries(deck?.sideboard);
    const imported = [...new Set([...deckCardIds, ...sideboardCardIds, ...(deck?.commanderCardId ? [deck.commanderCardId] : [])])].filter((id) => id.startsWith('sf_') && !isBuiltInCard(id));
    localStorage.setItem(NAME_KEY, name);
    onEnter({
      playerName: name,
      deckCardIds,
      sideboardCardIds,
      commanderCardId: deck?.commanderCardId,
      tokenArts: deck?.tokenArts,
      cardNames: Object.fromEntries(imported.map((id) => [id, getDynamicCardRecord(id)?.exactName])),
      ...payload,
    });
  };
  const chip = (on: boolean) => `min-h-11 flex-1 rounded-lg border px-3 text-sm font-bold ${on ? 'border-[#d6a954] bg-[#d6a954]/20 text-[#f5d58d]' : 'border-white/15 bg-black/40 text-slate-300 hover:border-white/35'}`;

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-8">
      <PageHero art="Lightning Bolt" title="PvP online" description="Jogue contra outras pessoas, com quem estiver no site ou com um amigo.">
        <p className="inline-flex items-center gap-2 text-sm font-semibold text-slate-100">
          <Users className="h-4 w-4 text-[#f2cf84]" />
          {lobby ? `${rooms.length} esperando, ${lobby.playing} ${lobby.playing === 1 ? 'partida' : 'partidas'} em andamento` : 'Procurando salas'}
        </p>
      </PageHero>

      {error && (
        <p role="alert" className="rounded-lg border border-rose-400/50 bg-rose-950/50 px-4 py-2.5 text-sm text-rose-100">
          {error}
        </p>
      )}

      {invite && !invite.open && <p className="rounded-lg border border-amber-300/40 bg-amber-950/40 px-4 py-2.5 text-base text-amber-100">O convite de {invite.hostName} já foi usado. Peça um novo link ou jogue com quem estiver no site.</p>}
      {invite?.open && (
        <GamePanel className="flex flex-wrap items-center justify-between gap-4 border-[#d6a954]/70 p-5">
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-extrabold text-[#fbeecb]">{invite.hostName} te chamou para um duelo</h2>
            <p className="text-base text-slate-200">
              {invite.formatLabel}, {seriesLabel(invite.seriesFormat).toLowerCase()}. {own ? `Você joga com ${own.name}.` : 'Você joga com um deck emprestado; troque abaixo se quiser.'}
            </p>
            {issues.get(invite.formatId) && <p className="text-sm text-amber-200">Seu deck não vale neste formato: escolha outro abaixo.</p>}
          </div>
          <GameButton variant="primary" size="lg" disabled={busy || Boolean(issues.get(invite.formatId))} onClick={() => enter({ action: 'join', code: invite.code }, invite.formatId)}>
            <Swords className="h-5 w-5" /> Aceitar o duelo
          </GameButton>
        </GamePanel>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <GamePanel className="space-y-4 p-5">
          <NamePlate>Você</NamePlate>
          <PlayerName name={name} onChange={setName} reason="para suas vitórias contarem no placar." />
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-slate-200">Deck</span>
            <select value={chosenId} onChange={(e) => setDeckId(e.target.value)} className={FIELD}>
              {decks.filter(hasSpells).length > 0 && (
                <optgroup label="Seus decks">
                  {decks.filter(hasSpells).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Decks emprestados, prontos para jogar">
                {LOAN_DECKS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </label>
          <div className="space-y-1.5">
            <span className="text-sm font-semibold text-slate-200">Formato</span>
            <div role="group" aria-label="Formato" className="flex flex-wrap gap-1.5">
              {MTG_FORMATS.map((f) => (
                <button key={f.id} type="button" aria-pressed={formatId === f.id} onClick={() => setPickedFormat(f.id)} className={chip(formatId === f.id)}>
                  {f.shortLabel}
                </button>
              ))}
            </div>
            <p className={`text-sm leading-snug ${issue ? 'text-amber-200' : 'text-slate-300'}`}>
              {issue ? (
                <>
                  Seu deck não vale neste formato. {issue}{' '}
                  <Link href="/deckbuilder" className="font-semibold text-[#f2cf84] hover:text-white">
                    Ajustar o deck
                  </Link>
                </>
              ) : (
                MTG_FORMATS_BY_ID.get(formatId)?.rulesSummary
              )}
            </p>
          </div>
        </GamePanel>

        <GamePanel className="flex flex-col gap-4 p-5">
          <NamePlate>Encontrar partida</NamePlate>
          <div role="group" aria-label="Duração" className="grid grid-cols-3 gap-1.5">
            {SERIES.map((s) => (
              <button key={s.id} type="button" aria-pressed={series === s.id} onClick={() => setSeries(s.id)} className={chip(series === s.id)}>
                {s.label}
              </button>
            ))}
          </div>
          <GameButton variant="primary" size="lg" disabled={busy || Boolean(issue)} onClick={() => enter({ action: 'quick', formatId, seriesFormat: series })} className="w-full justify-center">
            <Swords className="h-5 w-5" /> Jogar agora
          </GameButton>
          <p className="text-sm text-slate-300">Você entra com quem já espera neste formato ou fica na lista até alguém chegar.</p>
          <div className="mt-auto space-y-2.5 border-t border-white/10 pt-4">
            <GameButton disabled={busy || Boolean(issue)} onClick={() => enter({ action: 'create', formatId, seriesFormat: series })} className="w-full justify-center">
              <Users className="h-4 w-4" /> Criar sala para um amigo
            </GameButton>
            <div className="flex gap-2">
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="Código da sala"
                aria-label="Código da sala"
                maxLength={6}
                autoCapitalize="characters"
                className={`${FIELD} min-w-0 flex-1 uppercase tracking-widest placeholder:normal-case placeholder:tracking-normal`}
              />
              <GameButton disabled={busy || code.trim().length !== 6} onClick={() => enter({ action: 'join', code: code.trim() })}>
                <Link2 className="h-4 w-4" /> Entrar
              </GameButton>
            </div>
          </div>
        </GamePanel>
      </div>

      <Link href="/pvp?career=1" className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg bg-panel px-5 py-3 text-base text-slate-200 ring-1 ring-white/10 hover:ring-[#f2cf84]/60">
        <span>
          <strong className="font-display text-[#fbeecb]">Duelos de carreira:</strong> jogue com o deck da sua carreira e ganhe Gold nela.
        </span>
        <span className="font-semibold text-[#f2cf84]">{careers > 0 ? `${careers} esperando` : 'Abrir'}</span>
      </Link>

      <GamePanel className="p-5">
        <NamePlate>Esperando adversário</NamePlate>
        {rooms.length === 0 ? (
          <p className="mt-3 text-base text-slate-300">{lobby ? 'Ninguém esperando agora. Toque em Jogar agora e seja o primeiro da lista.' : 'Procurando salas.'}</p>
        ) : (
          <ul className="mt-2 divide-y divide-white/10">
            {rooms.map((r) => {
              const blocked = issues.get(r.formatId);
              return (
                <li key={r.code} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="truncate font-display text-lg font-bold text-white">
                      {r.hostName}
                      <span className="ml-2 font-sans text-sm font-normal text-slate-300">{r.hostRecord ? `${r.hostRecord.wins}V ${r.hostRecord.losses}D` : 'visitante'}</span>
                    </p>
                    <p className="text-sm text-slate-300">
                      {r.formatLabel}, {seriesLabel(r.seriesFormat).toLowerCase()}, {waited(r.waitingSec)}
                    </p>
                    {blocked && <p className="text-sm text-amber-200">Seu deck não vale neste formato.</p>}
                  </div>
                  <GameButton disabled={busy || Boolean(blocked)} onClick={() => enter({ action: 'join', code: r.code }, r.formatId)}>
                    <Swords className="h-4 w-4" /> Jogar
                  </GameButton>
                </li>
              );
            })}
          </ul>
        )}
      </GamePanel>
    </div>
  );
}

export function PvpWaitingRoom({ room, onLeave }: { room: PvpRoomView; onLeave: () => void }) {
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}/pvp?room=${room.code}`;
  const message = room.career
    ? `Minha carreira contra a sua no ScanForge, em ${room.formatLabel}. Aceita o duelo? ${link}`
    : `Te desafio para um duelo de Magic no ScanForge. Não precisa de deck, é só abrir: ${link}`;
  const canShare = typeof navigator.share === 'function';
  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <GamePanel className="space-y-5 p-6 text-center">
        <h1 className="font-display text-3xl font-extrabold text-[#fbeecb]">{room.isPublic ? 'Procurando adversário' : 'Esperando seu amigo'}</h1>
        <p className="text-base text-slate-200">
          {room.isPublic
            ? 'Você está na lista de quem espera. A partida começa sozinha quando alguém entrar, com um aviso sonoro.'
            : 'Mande o link. A partida começa sozinha quando ele entrar, com um aviso sonoro.'}
        </p>
        <p className="text-sm text-slate-300">
          {room.career ? `Duelo de carreira em ${room.formatLabel}. Seu amigo joga com a carreira dele, no mesmo formato.` : `${room.formatLabel}, ${seriesLabel(room.seriesFormat).toLowerCase()}`}
        </p>
        <p className="rounded-xl border border-[#d6a954]/50 bg-black/60 py-4 font-mono text-3xl font-black tracking-[0.3em] text-[#f5d58d]">{room.code}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#1f7a4d] px-4 font-display text-base font-bold text-white hover:bg-[#25935d]"
          >
            <MessageCircle className="h-4 w-4" /> Mandar no WhatsApp
          </a>
          {canShare && (
            <GameButton onClick={() => void navigator.share({ title: 'Duelo no ScanForge', text: message }).catch(() => undefined)}>
              <Share2 className="h-4 w-4" /> Compartilhar
            </GameButton>
          )}
          <GameButton variant="primary" onClick={() => void navigator.clipboard?.writeText(link).then(() => setCopied(true))}>
            <Copy className="h-4 w-4" /> {copied ? 'Link copiado' : 'Copiar link'}
          </GameButton>
          <GameButton variant="ghost" onClick={onLeave}>
            Cancelar
          </GameButton>
        </div>
      </GamePanel>
    </div>
  );
}
