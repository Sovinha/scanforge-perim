'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { X } from 'lucide-react';
import { getCareerEdition, getCareerBoosterPayment, getCareerBoosterPrice, type CareerBoosterOutcome, type CareerBoosterPull, type CareerSave } from '@/engine/career';
import { dynamicPersistFailed } from '@/engine/dynamicCards';
import { getScryfallCardImageUrl } from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import { loadWithArtCopy } from '@/components/ui/ArtFallback';
import { GameButton } from '@/components/ui/GameControls';
import { BoosterPack } from './BoosterPack';
import { Gold, isBigRarity, RARITY_COLOR, RARITY_LABEL } from './careerUi';

interface CareerBoosterOpeningProps {
  save: CareerSave;
  setCode: string;
  /** Rolls and pays for one pack. Nothing is charged when it fails. */
  onOpenPack: (setCode: string) => Promise<{ ok: boolean; error?: string; outcome?: CareerBoosterOutcome }>;
  onClose: () => void;
}

type Stage = 'PREPARING' | 'SEALED' | 'TEARING' | 'REVEAL' | 'ERROR';

const RARITY_RANK: Record<string, number> = { COMMON: 0, UNCOMMON: 1, RARE: 2, MYTHIC: 3, RELIC: 3 };

const cardImage = (pull: CareerBoosterPull) => pull.imageUrl ?? getScryfallCardImageUrl(pull.cardId, 'normal') ?? '';

/** Resolves when the image is ready, failed, or simply took too long. */
function preload(url: string): Promise<void> {
  return new Promise((resolve) => {
    if (!url) return resolve();
    const img = new Image();
    // First in line for errors, so a failure tries the copy before giving up.
    loadWithArtCopy(img, url);
    img.onload = img.onerror = () => resolve();
    window.setTimeout(resolve, 5000);
  });
}

export function CareerBoosterOpening({ save, setCode, onOpenPack, onClose }: CareerBoosterOpeningProps) {
  const entry = getCareerEdition(setCode);
  const [stage, setStage] = useState<Stage>('PREPARING');
  const [outcome, setOutcome] = useState<CareerBoosterOutcome | null>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<ReadonlySet<number>>(new Set());
  const [zoom, setZoom] = useState<CareerBoosterPull | null>(null);
  const requested = useRef(false);
  const mounted = useRef(true);

  const prepare = useCallback(async () => {
    setStage('PREPARING');
    setOutcome(null);
    setOpen(new Set());
    const res = await onOpenPack(setCode);
    if (!mounted.current) return;
    if (!res.ok || !res.outcome) {
      playSfx('SCAN_ALERT');
      setError(res.error ?? 'Não foi possível abrir este booster. Nada foi cobrado.');
      setStage('ERROR');
      return;
    }
    // Commons first, the good stuff last.
    const pulls = [...res.outcome.pulls].sort((a, b) => RARITY_RANK[a.rarity] - RARITY_RANK[b.rarity]);
    await Promise.all(pulls.map((p) => preload(cardImage(p))));
    if (!mounted.current) return;
    setOutcome({ ...res.outcome, pulls });
    setStage('SEALED');
  }, [onOpenPack, setCode]);

  useEffect(() => {
    mounted.current = true;
    // Strict Mode runs effects twice; a pack must only be bought once.
    if (!requested.current) {
      requested.current = true;
      void prepare();
    }
    return () => {
      mounted.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (stage !== 'TEARING') return;
    const timer = window.setTimeout(() => setStage('REVEAL'), 820);
    return () => window.clearTimeout(timer);
  }, [stage]);

  // Commons and uncommons turn over by themselves; rares wait for the player.
  useEffect(() => {
    if (stage !== 'REVEAL' || !outcome) return;
    const timers = outcome.pulls.flatMap((pull, i) =>
      isBigRarity(pull.rarity)
        ? []
        : [window.setTimeout(() => setOpen((prev) => new Set(prev).add(i)), 420 + i * 90)]
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [stage, outcome]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (zoom) setZoom(null);
      else if (stage !== 'PREPARING') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoom, stage, onClose]);

  const allOpen = Boolean(outcome) && open.size >= (outcome?.pulls.length ?? 0);
  const fresh = useMemo(() => outcome?.pulls.filter((p) => p.isNew).length ?? 0, [outcome]);
  const payment = getCareerBoosterPayment(save, setCode);
  if (!entry) return null;

  const clickCard = (pull: CareerBoosterPull, i: number) => {
    if (open.has(i)) {
      setZoom(pull);
      return;
    }
    playSfx(pull.rarity === 'RARE' ? 'QUEST_CLAIM' : isBigRarity(pull.rarity) ? 'VICTORY' : 'CLICK');
    setOpen((prev) => new Set(prev).add(i));
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={`Booster de ${entry.name}`} className="fixed inset-0 z-[70] overflow-y-auto overflow-x-hidden bg-[radial-gradient(ellipse_at_50%_30%,#1d2636_0%,#080a0f_65%)]">
      {stage !== 'PREPARING' && (
        <button type="button" onClick={onClose} aria-label="Fechar" className="fixed right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-lg bg-black/70 text-slate-200 hover:text-white">
          <X className="h-5 w-5" />
        </button>
      )}

      {stage !== 'REVEAL' && (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-8 p-6 text-center">
          <button
            type="button"
            disabled={stage !== 'SEALED'}
            onClick={() => {
              playSfx('BOOSTER');
              setStage('TEARING');
            }}
            aria-label={`Rasgar o booster de ${entry.name}`}
            className="relative rounded-xl focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-[#f2cf84]"
          >
            <span className={`block drop-shadow-[0_30px_50px_rgba(0,0,0,0.9)] transition duration-500 ${stage === 'PREPARING' ? 'opacity-70 saturate-50' : ''} ${stage === 'TEARING' ? '' : 'pack-float'}`}>
              <BoosterPack entry={entry} tearing={stage === 'TEARING'} className="w-56 sm:w-72" />
            </span>
          </button>
          <div role="status" className="min-h-20">
            {stage === 'PREPARING' && <p className="font-display text-lg text-slate-200">Separando as cartas de {entry.name}…</p>}
            {stage === 'SEALED' && <p className="font-display text-xl font-bold text-[#fbeecb]">Toque no booster para rasgar</p>}
            {stage === 'ERROR' && (
              <div className="space-y-4">
                <p className="max-w-md text-base text-slate-100">{error}</p>
                <div className="flex justify-center gap-3">
                  <GameButton variant="primary" onClick={() => void prepare()}>Tentar de novo</GameButton>
                  <GameButton variant="ghost" onClick={onClose}>Escolher outra</GameButton>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {stage === 'REVEAL' && outcome && (
        <div className="mx-auto flex min-h-dvh max-w-6xl flex-col justify-center gap-4 px-4 py-10">
          <ul className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            {outcome.pulls.map((pull, i) => {
              const isOpen = open.has(i);
              const big = isBigRarity(pull.rarity);
              const glow = { '--rarity-glow': RARITY_COLOR[pull.rarity] } as CSSProperties;
              return (
                <li key={`${pull.cardId}-${i}`} className={`booster-card-deal ${big ? 'w-36 sm:w-44' : 'w-[88px] sm:w-[116px]'}`} style={{ animationDelay: `${i * 45}ms` }}>
                  <button
                    type="button"
                    onClick={() => clickCard(pull, i)}
                    aria-label={isOpen ? `Ampliar ${pull.name}` : 'Virar carta'}
                    className={`booster-flip-scene block aspect-[5/7] w-full ${big && !isOpen ? 'rarity-back' : ''}`}
                    style={glow}
                  >
                    <span className={`booster-flip-inner block ${isOpen ? 'is-open' : ''}`}>
                      <span className="booster-flip-face !rounded-[5%] bg-[#2a1c10] bg-[url(/mtg-card-back.webp)] bg-cover bg-center" />
                      <span
                        className="booster-flip-face booster-flip-front !rounded-[5%] bg-panel"
                        style={big ? { boxShadow: `0 0 26px ${RARITY_COLOR[pull.rarity]}` } : undefined}
                      >
                        {cardImage(pull) ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={cardImage(pull)} alt={pull.name} className="h-full w-full object-cover" />
                        ) : (
                          <span className="flex h-full items-center justify-center p-2 text-sm font-bold">{pull.name}</span>
                        )}
                        {pull.foil && <span aria-hidden="true" className="prismatic-glow pointer-events-none absolute inset-0 opacity-45 mix-blend-screen" />}
                      </span>
                    </span>
                  </button>
                  <p className={`mt-1.5 h-5 truncate text-center text-xs font-semibold transition-opacity sm:text-[13px] ${isOpen ? '' : 'opacity-0'}`}>
                    {pull.recycled ? (
                      <span className="text-slate-300">Repetida <Gold value={pull.recycledGold} /></span>
                    ) : pull.isNew ? (
                      <span className="text-emerald-300">Nova{pull.foil ? ', foil' : ''}</span>
                    ) : (
                      <span className="text-slate-400">{pull.foil ? 'Foil' : 'Mais uma'}</span>
                    )}
                  </p>
                </li>
              );
            })}
          </ul>

          <div className="flex min-h-24 flex-col items-center gap-4 text-center">
            {allOpen ? (
              <>
                <p className="rise-in text-base text-slate-100">
                  {fresh === 0 ? 'Nenhuma carta nova desta vez.' : fresh === 1 ? '1 carta nova na coleção.' : `${fresh} cartas novas na coleção.`}
                  {outcome.goldGained > 0 && <> Repetidas renderam <Gold value={outcome.goldGained} />.</>}
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  <GameButton variant={payment ? 'primary' : 'secondary'} disabled={!payment} onClick={() => void prepare()}>
                    {payment === 'GOLD' ? `Abrir outro por ${getCareerBoosterPrice(setCode)}` : payment ? 'Abrir outro grátis' : 'Sem Gold para outro'}
                  </GameButton>
                  <GameButton variant="ghost" onClick={onClose}>Concluir</GameButton>
                </div>
              </>
            ) : (
              <GameButton
                variant="arcane"
                onClick={() => {
                  playSfx('QUEST_CLAIM');
                  setOpen(new Set(outcome.pulls.map((_, i) => i)));
                }}
              >
                Revelar tudo
              </GameButton>
            )}
            {dynamicPersistFailed() && (
              <p className="max-w-md text-sm text-amber-200">O armazenamento do navegador está cheio, e as cartas novas podem não ficar salvas.</p>
            )}
          </div>
        </div>
      )}

      {zoom && (
        <button type="button" onClick={() => setZoom(null)} aria-label="Fechar carta ampliada" className="fixed inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/85 p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cardImage(zoom)} alt={zoom.name} className="reward-pop max-h-[80dvh] rounded-[4.5%] shadow-2xl" />
          <span className="font-display text-lg font-bold" style={{ color: RARITY_COLOR[zoom.rarity] }}>
            {RARITY_LABEL[zoom.rarity]}{zoom.foil ? ', foil' : ''}
          </span>
        </button>
      )}
    </div>
  );
}
