'use client';

import { useEffect, useState } from 'react';
import { Check, Gavel, X } from 'lucide-react';
import { CARDS_BY_ID } from '@/engine/catalog';
import {
  AUCTION_PLAYER,
  bidAuction,
  getAuctionBlock,
  getAuctionLot,
  getAuctionNextBid,
  getAuctionRivalName,
  getAuctionShopPrice,
  getAuctionStep,
  getCareerAlbum,
  getCareerEdition,
  getCareerWeekend,
  leaveAuctionLot,
  openAuctionLot,
  type CareerAuctionLot,
  type CareerSave,
} from '@/engine/career';
import { getCharacterPortraitUrl, getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import type { CardDef } from '@/engine/types';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { GameButton } from '@/components/ui/GameControls';
import { BoosterPack } from './BoosterPack';
import { Gold, SectionTitle } from './careerUi';

interface CareerAuctionProps {
  save: CareerSave;
  onSave: (next: CareerSave) => void;
  onInspect: (card: CardDef) => void;
  onOpenBoosters: () => void;
  notify: (message: string) => void;
}

const nameOf = (who: string) => (who === AUCTION_PLAYER ? 'Você' : getAuctionRivalName(who));
const lotCard = (lot: CareerAuctionLot) => (lot.cardId ? CARDS_BY_ID.get(lot.cardId) : undefined);
const lotName = (lot: CareerAuctionLot) => (lot.setCode ? getCareerEdition(lot.setCode)?.name : lotCard(lot)?.name) ?? '';

function Portrait({ who, className }: { who: string; className: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={getCharacterPortraitUrl(who)} alt="" loading="lazy" className={`shrink-0 rounded-full object-cover object-top ${className}`} />;
}

/** The six lots in order, with who took each one. */
function LotStrip({ lots, current }: { lots: CareerAuctionLot[]; current?: string }) {
  return (
    <ol aria-label="Lotes do fim de semana" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
      {lots.map((lot, i) => {
        const done = lot.status === 'DONE';
        const mine = done && lot.leader === AUCTION_PLAYER;
        const active = lot.id === current;
        return (
          <li
            key={lot.id}
            aria-current={active ? 'step' : undefined}
            className={`flex min-h-[74px] min-w-0 flex-col justify-between gap-1 rounded-lg p-2 ring-1 ${active ? 'bg-[#3a2c11]/90 ring-[#f2cf84]' : mine ? 'bg-emerald-950/80 ring-emerald-400/60' : 'bg-black/60 ring-white/15'} ${done && !mine && !active ? 'opacity-60' : ''}`}
          >
            <span className="line-clamp-2 break-words text-[13px] font-semibold leading-tight text-slate-100">
              <span className="sr-only">Lote {i + 1}: </span>
              {lot.setCode ? `${lot.qty}x ` : ''}
              {lotName(lot)}
            </span>
            <span className="truncate text-[13px] text-slate-300">
              {mine ? (
                <span className="text-emerald-300">
                  <Check className="mr-0.5 inline h-3.5 w-3.5" aria-hidden="true" />É seu
                </span>
              ) : done ? (
                lot.leader ? `Foi para ${nameOf(lot.leader).split(' ')[0].replace(',', '')}` : 'Sem lances'
              ) : (
                <>
                  <span className="sr-only">Sai de </span>
                  <Gold value={lot.start} />
                </>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Stage({ save, lot, onSave, onInspect, onOpenBoosters, onNext, notify }: CareerAuctionProps & { lot: CareerAuctionLot; onNext: () => void }) {
  // Bids come up one at a time, as they would in the room.
  const [shown, setShown] = useState(lot.log.length);
  const settling = shown < lot.log.length;
  useEffect(() => {
    if (shown >= lot.log.length) return;
    const timer = window.setTimeout(
      () => {
        playSfx('CLICK');
        setShown((n) => n + 1);
      },
      lot.status === 'DONE' ? 220 : 750
    );
    return () => window.clearTimeout(timer);
  }, [shown, lot.log.length, lot.status]);
  const done = lot.status === 'DONE' && !settling;
  const mine = lot.leader === AUCTION_PLAYER;
  useEffect(() => {
    if (done && lot.log.length > 0) playSfx(mine ? 'VICTORY' : 'SCAN_ALERT');
    // Only when the hammer falls.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  const last = lot.log[shown - 1];
  const price = last?.amount ?? lot.start;
  const next = getAuctionNextBid(lot);
  const block = getAuctionBlock(save, next);
  const card = lotCard(lot);
  const entry = lot.setCode ? getCareerEdition(lot.setCode) : undefined;
  const shop = getAuctionShopPrice(lot);
  const have = entry ? (getCareerAlbum(save).get(entry.code)?.length ?? 0) : 0;

  const bid = (amount: number) => {
    const res = bidAuction(save, amount);
    if (!res.ok) {
      playSfx('SCAN_ALERT');
      notify(res.error ?? 'Lance recusado.');
      return;
    }
    playSfx('CLICK');
    setShown(lot.log.length + 1);
    onSave(res.save);
  };
  const raise = [next, next + 2 * getAuctionStep(next), next + 5 * getAuctionStep(next)].filter((n) => n <= save.gold);

  return (
    <div className="mt-5 grid gap-5 md:grid-cols-[190px_minmax(0,1fr)] lg:grid-cols-[210px_minmax(0,1fr)_260px]">
      <div className="flex gap-4 md:block">
        <div className="relative w-28 shrink-0 md:w-full">
          {entry ? (
            <>
              <BoosterPack entry={entry} />
              <span className="absolute -right-2 -top-2 rounded-full bg-[#f2cf84] px-3 py-1 font-display text-xl font-extrabold tabular-nums text-[#140e04] shadow-lg">
                <span className="sr-only">Quantidade: </span>x{lot.qty}
              </span>
            </>
          ) : (
            card && (
              <button type="button" onClick={() => onInspect(card)} aria-label={`Ler ${card.name}`} className="block w-full overflow-hidden rounded-[4.6%/3.4%] shadow-[0_8px_20px_rgba(0,0,0,0.65)] transition hover:-translate-y-1">
                <RealMtgCard card={card} size="normal" />
              </button>
            )
          )}
        </div>
        <div className="min-w-0 self-center md:mt-3">
          <h3 className="break-words font-display text-lg font-extrabold leading-tight text-[#fbeecb]">{lot.setCode ? `${lot.qty} boosters de ${entry?.name}` : card?.name}</h3>
          <p className="mt-1 text-sm leading-snug text-slate-200">
            {entry ? `No álbum: ${have} de ${entry.cardCount} cartas.` : `Você tem ${save.collection[lot.cardId ?? ''] ?? 0} no momento.`} Na loja custaria {shop} Gold.
          </p>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <div role="status" className="flex items-center gap-3">
          {last && last.who !== AUCTION_PLAYER && <Portrait who={last.who} className="h-14 w-14 ring-2 ring-[#c99a45]/70" />}
          <div className="min-w-0">
            <p className="text-[15px] text-slate-100">
              {lot.status === 'WAITING'
                ? 'Lance mínimo'
                : done
                  ? mine
                    ? 'Vendido para você por'
                    : lot.leader
                      ? `Vendido para ${nameOf(lot.leader)} por`
                      : 'Ninguém deu lance'
                  : last
                    ? last.who === AUCTION_PLAYER
                      ? 'Seu lance'
                      : `${nameOf(last.who)} oferece`
                    : 'Nenhum rival quis este lote. Lance mínimo'}
            </p>
            <p key={price} className="reward-pop w-fit">
              <Gold value={price} className="text-4xl" />
            </p>
            {!done && (
              <p className="mt-1 text-sm text-slate-300">
                Você tem <Gold value={save.gold} />
              </p>
            )}
          </div>
        </div>

        {lot.status === 'WAITING' && (
          <div>
            <GameButton
              variant="primary"
              size="lg"
              onClick={() => {
                playSfx('QUEST_CLAIM');
                onSave(openAuctionLot(save));
              }}
            >
              <Gavel className="h-4 w-4" aria-hidden="true" /> Abrir o lote
            </GameButton>
            <p className="mt-2 text-sm text-slate-300">Ver a disputa não custa nada. Você só paga se vencer.</p>
          </div>
        )}
        {lot.status === 'LIVE' && (
          <div className="space-y-2.5">
            {settling ? (
              // The next price would tell what the rivals are about to do.
              <GameButton size="lg" disabled>
                Aguardando a sala
              </GameButton>
            ) : block ? (
              <p className="text-[15px] text-amber-100">{block}</p>
            ) : (
              <div className="flex flex-wrap gap-2.5">
                {raise.map((amount, i) => (
                  <GameButton key={i} size="lg" variant={i === 0 ? 'primary' : 'secondary'} aria-label={`Dar lance de ${amount} Gold`} onClick={() => bid(amount)}>
                    {i === 0 ? `Oferecer ${amount}` : amount}
                  </GameButton>
                ))}
              </div>
            )}
            <GameButton
              variant="ghost"
              disabled={settling}
              onClick={() => {
                playSfx('CLICK');
                onSave(leaveAuctionLot(save));
              }}
            >
              Sair deste lote
            </GameButton>
          </div>
        )}
        {done && (
          <div className="space-y-3">
            {lot.bidders.length > 0 && (
              <div>
                <h4 className="mb-1.5 text-sm font-semibold text-slate-100">Até onde cada rival iria</h4>
                <ul className="space-y-1">
                  {[...lot.bidders]
                    .sort((a, b) => b.limit - a.limit)
                    .map((b) => (
                      <li key={b.id} className="flex items-center justify-between gap-3 text-sm text-slate-200">
                        <span className="flex min-w-0 items-center gap-2">
                          <Portrait who={b.id} className="h-7 w-7" />
                          <span className="truncate">{nameOf(b.id)}</span>
                        </span>
                        <Gold value={b.limit} />
                      </li>
                    ))}
                </ul>
                <p className="mt-2 text-[13px] leading-snug text-slate-300">Estes limites foram decididos quando o lote abriu, antes do primeiro lance.</p>
              </div>
            )}
            <div className="flex flex-wrap gap-2.5">
              {getAuctionLot(save) && (
                <GameButton variant="primary" size="lg" onClick={onNext}>
                  Próximo lote
                </GameButton>
              )}
              {mine && lot.setCode && (
                <GameButton variant="arcane" size="lg" onClick={onOpenBoosters}>
                  Abrir os boosters
                </GameButton>
              )}
            </div>
          </div>
        )}
      </div>

      {lot.status !== 'WAITING' && !done && lot.bidders.length > 0 && (
        <div className="min-w-0 md:col-span-2 lg:col-span-1">
          <h4 className="mb-2 text-sm font-semibold text-slate-100">Na disputa</h4>
          <ul className="grid grid-cols-1 gap-1.5 min-[420px]:grid-cols-2 lg:grid-cols-1">
            {lot.bidders.map((b) => {
              const leads = last?.who === b.id;
              // Bids still on their way must not give the outcome away.
              const out = !leads && b.limit < price + (last ? getAuctionStep(price) : 0);
              return (
                <li key={b.id} className={`flex min-w-0 items-center gap-2.5 rounded-lg p-1.5 pr-3 ring-1 ${leads ? 'bg-[#3a2c11]/90 ring-[#f2cf84]' : 'bg-black/50 ring-white/10'} ${out ? 'opacity-55' : ''}`}>
                  <Portrait who={b.id} className={`h-10 w-10 ${out ? 'grayscale' : ''}`} />
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block truncate font-semibold text-white">{nameOf(b.id)}</span>
                    <span className="flex items-center gap-1 text-[13px] text-slate-300">
                      {out ? (
                        <>
                          <X className="h-3.5 w-3.5" aria-hidden="true" /> Saiu
                        </>
                      ) : (
                        <>
                          Tem <Gold value={b.purse} />
                        </>
                      )}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Weekend auction: cards and piles of boosters, one lot at a time. */
export function CareerAuction(props: CareerAuctionProps) {
  const { save } = props;
  const { open, daysLeft } = getCareerWeekend(new Date());
  const auction = open ? save.auction : undefined;
  const next = getAuctionLot(save);
  // The finished lot stays on the stage until the player moves on.
  const [held, setHeld] = useState<string | null>(null);
  const lot = auction?.lots.find((l) => l.id === held) ?? next;
  const when = open ? (daysLeft === 0 ? 'Último dia' : daysLeft === 1 ? 'Termina amanhã' : `Faltam ${daysLeft} dias`) : daysLeft === 1 ? 'Abre amanhã' : `Abre em ${daysLeft} dias`;
  const won = auction?.lots.filter((l) => l.leader === AUCTION_PLAYER && l.status === 'DONE').length ?? 0;

  return (
    <section data-mana="M" className="mtg-frame relative isolate overflow-hidden p-4 sm:p-5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={getScryfallArtCropByExactName('Smothering Tithe')} alt="" loading="lazy" decoding="async" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-20" />
      <SectionTitle aside={when}>Leilão de fim de semana</SectionTitle>
      <p className="mb-4 max-w-3xl text-[15px] leading-snug text-slate-100">
        {auction
          ? 'Cada rival decide quanto paga antes de o lote abrir e gasta só o que tem no bolso. Quem ganha um lote fica com menos Gold para os próximos.'
          : 'De sexta a domingo, seis lotes: três cartas e três pacotes fechados, de 10 a 50 boosters da mesma edição. Os lances começam em 40% do preço da loja. Guarde Gold para disputar.'}
      </p>
      {auction && (
        <>
          <LotStrip lots={auction.lots} current={lot?.id} />
          {lot ? (
            <Stage
              key={lot.id}
              {...props}
              lot={lot}
              onSave={(after) => {
                setHeld(lot.id);
                props.onSave(after);
              }}
              onNext={() => {
                playSfx('CLICK');
                setHeld(null);
              }}
            />
          ) : (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[15px] text-slate-100">
                {won === 0 ? 'Os seis lotes foram vendidos.' : won === 1 ? 'Você levou um lote.' : `Você levou ${won} lotes.`} O próximo leilão abre na sexta.
              </p>
              {Object.values(save.editionBoosterCredits ?? {}).some((n) => n > 0) && <GameButton onClick={props.onOpenBoosters}>Abrir os boosters</GameButton>}
            </div>
          )}
        </>
      )}
    </section>
  );
}
