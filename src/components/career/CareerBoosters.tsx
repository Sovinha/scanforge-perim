'use client';

import { useDeferredValue, useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { SETS_INDEX, type SetIndexEntry } from '@/engine/fullCatalog';
import {
  buyCareerBoosterOffer,
  buyCareerMarketOffer,
  CAREER_MARKET_REFRESH_COST,
  CAREER_MYTHIC_PITY,
  getCareerAlbum,
  getCareerBoosterOffers,
  getCareerBoosterPayment,
  getCareerBoosterPrice,
  getCareerEdition,
  getCareerMarketOffers,
  getEditionBoosterProfile,
  getMaxCopiesForCard,
  isCareerBoosterEdition,
  refreshCareerMarket,
  type CareerSave,
  type EditionBoosterKind,
  type EditionSlotKind,
} from '@/engine/career';
import { MTG_FORMATS_BY_ID } from '@/engine/formats';
import { getScryfallCardImageUrl } from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import { PageHero } from '@/components/ui/PageHero';
import { GameButton } from '@/components/ui/GameControls';
import { BoosterPack } from './BoosterPack';
import { getEditionArtUrl } from './editionArt';
import { Gold, PANEL, ProgressBar, RARITY_COLOR, RARITY_LABEL, SectionTitle } from './careerUi';

interface CareerBoostersProps {
  save: CareerSave;
  onSave: (next: CareerSave) => void;
  onOpen: (setCode: string) => void;
  notify: (message: string) => void;
}

const EDITIONS = SETS_INDEX.filter((entry) => isCareerBoosterEdition(entry)).sort((a, b) =>
  b.releasedAt.localeCompare(a.releasedAt)
);

const KIND_FILTERS: Array<{ id: EditionBoosterKind | 'ALL'; label: string }> = [
  { id: 'ALL', label: 'Todas' },
  { id: 'PLAY', label: 'Atuais' },
  { id: 'DRAFT', label: '1999 a 2023' },
  { id: 'CLASSIC', label: 'Anos 90' },
  { id: 'VINTAGE', label: 'Vintage' },
  { id: 'MASTERS', label: 'Masters' },
  { id: 'COMMANDER', label: 'Commander' },
];

const SLOT_LABEL: Record<EditionSlotKind, [string, string]> = {
  COMMON: ['comum', 'comuns'],
  UNCOMMON: ['incomum', 'incomuns'],
  RARE: ['rara', 'raras'],
  WILDCARD: ['coringa de qualquer raridade', 'coringas de qualquer raridade'],
  FOIL: ['foil de qualquer raridade', 'foils de qualquer raridade'],
};

const PAGE_SIZE = 24;

function EditionDetail({ save, entry, onOpen }: { save: CareerSave; entry: SetIndexEntry; onOpen: () => void }) {
  const profile = getEditionBoosterProfile(entry);
  const payment = getCareerBoosterPayment(save, entry.code);
  const price = getCareerBoosterPrice(entry.code);
  const owned = useMemo(() => getCareerAlbum(save).get(entry.code.toLowerCase())?.length ?? 0, [save, entry.code]);
  const pity = save.mythicPity ?? 0;
  const commonsOnly = MTG_FORMATS_BY_ID.get(save.formatId)?.commonsOnly;
  return (
    <div className="flex flex-col gap-4 sm:flex-row xl:flex-col">
      <BoosterPack key={entry.code} entry={entry} className="reward-pop mx-auto w-40 shrink-0 drop-shadow-[0_18px_30px_rgba(0,0,0,0.8)] xl:w-48" />
      <div className="min-w-0 flex-1 space-y-4">
        <div>
          <h3 className="font-display text-xl font-bold leading-tight text-[#fbeecb]">{entry.name}</h3>
          <p className="mt-1 text-sm leading-snug text-slate-300">
            {entry.year}. {profile.tagline}
          </p>
        </div>
        <ul className="space-y-1 text-sm text-slate-200">
          {commonsOnly ? (
            <li>{profile.cardCount} comuns, porque seu formato é Pauper</li>
          ) : (
            profile.slots.map(({ slot, count }) => (
              <li key={slot} className="flex gap-2">
                <span className="w-5 text-right font-display font-bold tabular-nums text-white">{count}</span>
                {SLOT_LABEL[slot][count === 1 ? 0 : 1]}
                {slot === 'RARE' && profile.mythicChance > 0 && (
                  <span className="text-orange-300">({Math.round(profile.mythicChance * 100)}% de ser mítica)</span>
                )}
              </li>
            ))
          )}
        </ul>
        {profile.mythicChance > 0 && !commonsOnly && (
          <div>
            <p className="mb-1.5 text-[13px] text-slate-300">
              {pity >= CAREER_MYTHIC_PITY
                ? 'O próximo booster traz uma mítica garantida'
                : `Mítica garantida em até ${CAREER_MYTHIC_PITY - pity + 1} boosters`}
            </p>
            <ProgressBar value={pity} max={CAREER_MYTHIC_PITY} label="Garantia de mítica" className="h-1.5" color="linear-gradient(90deg,#a7431c,#ff8b3d)" />
          </div>
        )}
        <p className="text-[13px] text-slate-400">
          Você tem {owned} {owned === 1 ? 'carta' : 'cartas'} desta edição. Cópias acima do limite do formato viram Gold.
        </p>
        <GameButton variant={payment ? 'primary' : 'secondary'} size="lg" disabled={!payment || Boolean(save.pendingMatch)} onClick={onOpen} className="w-full !py-3.5">
          {save.pendingMatch
            ? 'Termine seu duelo antes'
            : payment === 'GOLD'
              ? `Abrir por ${price}`
              : payment
                ? 'Abrir grátis'
                : `Faltam ${price - save.gold} Gold`}
        </GameButton>
      </div>
    </div>
  );
}

export function CareerBoosters({ save, onSave, onOpen, notify }: CareerBoostersProps) {
  const [selected, setSelected] = useState<SetIndexEntry>(() => getCareerEdition('fdn') ?? EDITIONS[0]);
  const [kind, setKind] = useState<EditionBoosterKind | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const query = useDeferredValue(search.trim().toLowerCase());

  const offers = useMemo(() => getCareerBoosterOffers(save), [save]);
  const singles = useMemo(() => getCareerMarketOffers(save), [save]);
  const credits = save.editionBoosterCredits ?? {};
  const waiting = Object.entries(credits)
    .filter(([, qty]) => qty > 0)
    .flatMap(([code, qty]) => {
      const entry = getCareerEdition(code);
      return entry ? [{ entry, qty }] : [];
    });

  const editions = useMemo(
    () =>
      EDITIONS.filter(
        (s) =>
          (kind === 'ALL' || getEditionBoosterProfile(s).kind === kind) &&
          (!query || s.name.toLowerCase().includes(query) || s.code.includes(query) || String(s.year) === query)
      ).sort((a, b) => Number(b.code === query) - Number(a.code === query)),
    [kind, query]
  );

  const apply = (res: { ok: boolean; error?: string; save?: CareerSave }, message: string): boolean => {
    if (!res.ok || !res.save) {
      playSfx('SCAN_ALERT');
      notify(res.error ?? 'Não foi possível comprar.');
      return false;
    }
    playSfx('QUEST_CLAIM');
    onSave(res.save);
    notify(message);
    return true;
  };

  const select = (entry: SetIndexEntry) => {
    playSfx('CLICK');
    setSelected(entry);
  };

  return (
    <div className="space-y-7">
      <PageHero
        art="Bazaar of Baghdad"
        title="Boosters"
        description={`${EDITIONS.length} edições reais, de Alpha até hoje. Cada pacote segue a receita, as chances e o preço da sua época.`}
      />

      {waiting.length > 0 && (
        <section>
          <SectionTitle>Prontos para abrir</SectionTitle>
          <div className="flex flex-wrap gap-4">
            {waiting.map(({ entry, qty }) => (
              <button key={entry.code} type="button" onClick={() => onOpen(entry.code)} className="group w-32 text-left">
                <BoosterPack entry={entry} className="transition-transform group-hover:-translate-y-1.5" />
                <span className="mt-2 block text-sm font-semibold text-sky-200">
                  {qty > 1 ? `Abrir (${qty})` : 'Abrir'}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <aside className={`${PANEL} xl:sticky xl:top-[72px] xl:order-2`} aria-label="Edição escolhida">
          <EditionDetail save={save} entry={selected} onOpen={() => onOpen(selected.code)} />
        </aside>

        <div className="min-w-0 space-y-8">
          <section>
            <SectionTitle
              aside={
                <GameButton
                  size="sm"
                  variant="ghost"
                  disabled={save.gold < CAREER_MARKET_REFRESH_COST}
                  onClick={() => apply(refreshCareerMarket(save), 'Ofertas renovadas.')}
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Trocar por {CAREER_MARKET_REFRESH_COST}
                </GameButton>
              }
            >
              Ofertas da semana
            </SectionTitle>
            <div className="stagger grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-5">
              {offers.map((offer) => {
                const entry = getCareerEdition(offer.setCode);
                if (!entry) return null;
                const poor = save.gold < offer.price;
                return (
                  <div key={offer.offerId} className="flex flex-col gap-2.5">
                    <button type="button" onClick={() => select(entry)} aria-label={`Ver ${entry.name}`} className="relative">
                      <BoosterPack entry={entry} className="transition-transform hover:-translate-y-1.5" />
                      <span className="absolute -right-1.5 top-4 rounded bg-rose-600 px-2 py-0.5 font-display text-sm font-bold text-white shadow-lg">
                        -{offer.discountPct}%
                      </span>
                    </button>
                    <GameButton
                      size="sm"
                      variant={poor ? 'secondary' : 'primary'}
                      disabled={poor || Boolean(save.pendingMatch)}
                      onClick={() => {
                        if (apply(buyCareerBoosterOffer(save, offer.offerId), `Booster de ${entry.name} comprado.`)) onOpen(entry.code);
                      }}
                    >
                      <s className="font-normal opacity-60">{offer.basePrice}</s> {offer.price} Gold
                    </GameButton>
                  </div>
                );
              })}
            </div>
          </section>

          <section>
            <SectionTitle aside={`${editions.length} ${editions.length === 1 ? 'edição' : 'edições'}`}>Escolha a edição</SectionTitle>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <label className="relative min-w-52 flex-1">
                <span className="sr-only">Buscar edição</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setLimit(PAGE_SIZE);
                  }}
                  placeholder="Nome, sigla ou ano"
                  className="h-10 w-full rounded-lg bg-[#10141d] pl-9 pr-3 text-sm text-white ring-1 ring-white/15 placeholder:text-slate-400 focus:outline-none focus:ring-[#f2cf84]"
                />
              </label>
              {KIND_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={kind === f.id}
                  onClick={() => {
                    setKind(f.id);
                    setLimit(PAGE_SIZE);
                  }}
                  className={`h-10 rounded-lg px-3.5 text-sm font-semibold transition ${
                    kind === f.id ? 'bg-[#f2cf84] text-[#140e04]' : 'bg-[#10141d] text-slate-300 ring-1 ring-white/10 hover:text-white hover:ring-white/30'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            {editions.length === 0 ? (
              <p className="py-8 text-sm text-slate-400">Nenhuma edição com esse nome. Tente a sigla de três letras ou o ano.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {editions.slice(0, limit).map((entry) => {
                  const active = entry.code === selected.code;
                  return (
                    <button
                      key={entry.code}
                      type="button"
                      aria-pressed={active}
                      onClick={() => select(entry)}
                      className={`art-tile flex min-h-[132px] flex-col justify-end p-3 text-left ${active ? 'outline outline-2 outline-[#f2cf84]' : ''}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={getEditionArtUrl(entry.code)} alt="" loading="lazy" decoding="async" className="art-tile-img" />
                      <span className="line-clamp-2 font-display text-sm font-bold leading-tight text-white">{entry.name}</span>
                      <span className="mt-1 flex items-center justify-between text-[13px] text-slate-300">
                        {entry.year}
                        <Gold value={getCareerBoosterPrice(entry.code)} />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            {editions.length > limit && (
              <div className="mt-5 text-center">
                <GameButton variant="ghost" onClick={() => setLimit((n) => n + PAGE_SIZE)}>
                  Mostrar mais edições
                </GameButton>
              </div>
            )}
          </section>

          <section>
            <SectionTitle aside="Mudam toda semana">Cartas avulsas</SectionTitle>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {singles.map((offer) => {
                const owned = save.collection[offer.cardId] ?? 0;
                const max = getMaxCopiesForCard(offer.cardId, save.formatId);
                const full = owned >= max;
                const url = getScryfallCardImageUrl(offer.cardId, 'normal');
                return (
                  <div key={offer.offerId} className="flex flex-col gap-2">
                    <div className="card-hover-lift aspect-[5/7] rounded-[5%] bg-[#10141d]">
                      {url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={url} alt={offer.name} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                      ) : (
                        <span className="flex h-full items-center justify-center p-2 text-center text-sm font-bold">{offer.name}</span>
                      )}
                    </div>
                    <p className="flex justify-between text-[13px]">
                      <span style={{ color: RARITY_COLOR[offer.rarity] }}>{RARITY_LABEL[offer.rarity]}</span>
                      <span className="text-slate-400">
                        {owned} de {max}
                      </span>
                    </p>
                    <GameButton
                      size="sm"
                      variant={full || save.gold < offer.price ? 'secondary' : 'primary'}
                      disabled={full || save.gold < offer.price}
                      onClick={() => apply(buyCareerMarketOffer(save, offer.offerId), `${offer.name} entrou na sua coleção.`)}
                    >
                      {full ? 'Completa' : `${offer.price} Gold`}
                    </GameButton>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
