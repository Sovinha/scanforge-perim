'use client';

import { useMemo, useState } from 'react';
import {
  Coins,
  Gift,
  Lock,
  PackageOpen,
  RefreshCw,
  Repeat,
  Search,
  Shield,
  Sparkles,
  Store,
  Unlock,
  X,
} from 'lucide-react';
import { ALL_CARDS, ALL_GEARS, CARDS_BY_ID } from '@/engine/catalog';
import {
  getScryfallArtCropByExactName,
  isOfficialMtgCard,
} from '@/engine/scryfallArt';
import {
  convertBrlToGold,
  getSellPrice,
  MARKET_FEE_RATE,
} from '@/engine/economy';
import { playSfx } from '@/engine/sfx';
import type { ManaColor, ScanInstance } from '@/engine/types';
import { PixelArtBadge } from '@/components/pixel/PixelArtBadge';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { SetBoosterModal } from '@/components/shop/SetBoosterModal';
import { GameButton } from '@/components/ui/GameControls';
import {
  BOOSTER_COSTS,
  getScanUpgradeCost,
  getShardCraftCost,
  getShardSalvageValue,
  useGameStore,
  type BoosterPackType,
} from '@/store/useGameStore';

type ShopTab = 'FIXED' | 'BLACK_MARKET' | 'SCAN_EXCHANGE';

export default function ShopPage() {
  const gold = useGameStore((state) => state.gold);
  const scanShards = useGameStore((state) => state.scanShards);
  const scans = useGameStore((state) => state.scans);
  const ownedGearIds = useGameStore((state) => state.ownedGearIds);
  const marketDay = useGameStore((state) => state.marketDay);
  const blackMarketOffers = useGameStore((state) => state.blackMarketOffers);

  const buyCard = useGameStore((state) => state.buyCard);
  const buyBlackMarketOffer = useGameStore((state) => state.buyBlackMarketOffer);
  const refreshMarket = useGameStore((state) => state.refreshMarket);
  const openBoosterPack = useGameStore((state) => state.openBoosterPack);
  const sellScan = useGameStore((state) => state.sellScan);
  const salvageScanForShards = useGameStore(
    (state) => state.salvageScanForShards
  );
  const craftCardWithShards = useGameStore((state) => state.craftCardWithShards);
  const buyGear = useGameStore((state) => state.buyGear);
  const toggleScanLock = useGameStore((state) => state.toggleScanLock);
  const upgradeScanQuality = useGameStore((state) => state.upgradeScanQuality);
  const salvageAllUnlockedDuplicates = useGameStore(
    (state) => state.salvageAllUnlockedDuplicates
  );

  const [activeTab, setActiveTab] = useState<ShopTab>('FIXED');
  const [search, setSearch] = useState('');
  const [colorFilter, setColorFilter] = useState<ManaColor | 'ALL'>('ALL');
  const [onlyDuplicates, setOnlyDuplicates] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [revealedBooster, setRevealedBooster] = useState<ScanInstance[] | null>(
    null
  );
  const [boosterAnimTick, setBoosterAnimTick] = useState(0);
  const [showSetBoosterModal, setShowSetBoosterModal] = useState(false);

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_CARDS.filter((card) => {
      if (!isOfficialMtgCard(card.id)) return false;
      if (colorFilter !== 'ALL' && !card.colors.includes(colorFilter))
        return false;
      if (
        q &&
        !card.name.toLowerCase().includes(q) &&
        !card.type.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [search, colorFilter]);

  const scanCountsByCard = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of scans) {
      counts.set(s.cardId, (counts.get(s.cardId) ?? 0) + 1);
    }
    return counts;
  }, [scans]);

  const displayedScans = useMemo(() => {
    if (!onlyDuplicates) return scans;
    return scans.filter((s) => (scanCountsByCard.get(s.cardId) ?? 0) > 1);
  }, [scans, onlyDuplicates, scanCountsByCard]);

  const handleOpenBooster = (packType: BoosterPackType) => {
    const res = openBoosterPack(packType);
    if (!res.ok || !res.scans) {
      playSfx('SCAN_ALERT');
      setFeedback(res.error ?? 'Falha ao abrir booster.');
      return;
    }
    playSfx('BOOSTER');
    setRevealedBooster(res.scans);
    setBoosterAnimTick((t) => t + 1);
    setFeedback(
      `Booster ${packType} aberto: 5 novos Scans adicionados (+20 XP).`
    );
  };

  return (
    <div className="space-y-4">
      {/* RPG Top Bar */}
      <div className="game-surface-gold flex flex-wrap items-center justify-between gap-2.5 rounded-[8px] px-3 py-2.5">
        <div className="flex items-center gap-1 rounded-[6px] border border-[#6f5322]/60 bg-black/50 p-1">
          {(
            [
              { id: 'FIXED', label: 'Balcão & Boosters', icon: Store },
              {
                id: 'BLACK_MARKET',
                label: `Mercado Negro · Dia #${marketDay}`,
                icon: Sparkles,
              },
              { id: 'SCAN_EXCHANGE', label: 'Troca & Forja', icon: Repeat },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-[5px] border px-3 py-1.5 font-display text-[11px] font-bold uppercase tracking-wider transition ${
                  active
                    ? 'border-[#e8be6c]/80 bg-gradient-to-b from-[#332712] to-[#1b150b] text-[#f6dc9c]'
                    : 'border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-slate-300">
          <GameButton
            variant="arcane"
            size="sm"
            onClick={() => {
              playSfx('CLICK');
              setShowSetBoosterModal(true);
            }}
          >
            <PackageOpen className="h-3.5 w-3.5" />
            Boosters de Coleção (1.070)
          </GameButton>
          <span className="hidden sm:inline text-slate-400">
            Taxa {Math.round(MARKET_FEE_RATE * 100)}%
          </span>
          <span className="font-bold text-[#f2cf84]">{gold}G</span>
          <span className="font-bold text-[#5ec2e6]">{scanShards}SH</span>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-white/15 bg-[#161c28] px-3 py-2 text-xs text-slate-200">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* TAB 1: BALCÃO FIXO + BOOSTERS + BATTLEGEAR */}
      {activeTab === 'FIXED' && (
        <div className="space-y-4">
          {/* Boosters */}
          <section className="game-surface rounded-[10px] p-4 space-y-4">
            {/* Hero Banner for Official 1,070-Set Boosters */}
            <div className="relative overflow-hidden rounded-[8px] border border-[#c99a45]/60 p-4 sm:p-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={getScryfallArtCropByExactName('Black Lotus')}
                alt="Boosters Oficiais"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/92 via-black/75 to-black/45" />
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="arena-float flex h-12 w-12 items-center justify-center rounded-[8px] border border-[#f2cf84] bg-[#2e2310]/85 text-[#f2cf84] shadow-[0_0_20px_rgba(242,207,132,0.4)]">
                    <PackageOpen className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-extrabold tracking-wide text-[#f6e4ba]">
                      Boosters Oficiais por Coleção (1993–2026)
                    </h3>
                    <p className="text-xs text-slate-200/90">
                      Escolha qualquer uma das 1.070 expansões e rasgue um booster real de 15 cartas com Rara/Mítica e Foil!
                    </p>
                  </div>
                </div>
                <GameButton
                  variant="primary"
                  size="lg"
                  onClick={() => {
                    playSfx('CLICK');
                    setShowSetBoosterModal(true);
                  }}
                  className="arena-cta-shimmer"
                >
                  <Sparkles className="h-4 w-4" />
                  Escolher Coleção
                </GameButton>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#f6e4ba]">
                Boosters Rápidos de Perim
              </h2>
              <span className="font-mono text-[11px] text-slate-400">
                5 Scans oficiais · 1 Enhanced+ garantido
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {(
                [
                  {
                    type: 'CLASSIC' as BoosterPackType,
                    title: 'Booster Clássico',
                    desc: 'Pool oficial das 5 Cores, staples e artefatos.',
                    artName: 'Serra Angel',
                  },
                  {
                    type: 'GUILD' as BoosterPackType,
                    title: 'Booster das Guildas',
                    desc: 'Focado em Azorius, Orzhov, Rakdos, Simic e Boros.',
                    artName: 'Aurelia, the Warleader',
                  },
                  {
                    type: 'RIFT' as BoosterPackType,
                    title: 'Booster das Relíquias',
                    desc: 'Foco em Míticas, Relíquias e Scans Prismáticos.',
                    artName: 'Sol Ring',
                  },
                ] as const
              ).map((pack) => {
                const cost = BOOSTER_COSTS[pack.type];
                return (
                  <div
                    key={pack.type}
                    className="group relative flex h-44 flex-col justify-between overflow-hidden rounded-[9px] border border-[#c99a45]/55 bg-[#0c1018] p-4 shadow-xl transition duration-200 hover:-translate-y-1 hover:border-[#f2cf84]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getScryfallArtCropByExactName(pack.artName)}
                      alt={pack.title}
                      loading="lazy"
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55 transition duration-300 group-hover:scale-110 group-hover:opacity-75"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/55 to-black/30" />

                    <div className="relative z-10 flex items-start justify-between gap-2">
                      <div>
                        <span className="font-display text-base font-extrabold text-[#f6e4ba] drop-shadow">
                          {pack.title}
                        </span>
                        <p className="mt-1 text-xs leading-snug text-slate-200/90 drop-shadow">
                          {pack.desc}
                        </p>
                      </div>
                      <Gift className="h-5 w-5 shrink-0 text-[#f2cf84]" />
                    </div>

                    <GameButton
                      variant="primary"
                      size="sm"
                      disabled={gold < cost}
                      onClick={() => handleOpenBooster(pack.type)}
                      className="relative z-10 w-full"
                    >
                      Abrir ({cost}G)
                    </GameButton>
                  </div>
                );
              })}
            </div>

            {revealedBooster && (
              <div
                key={boosterAnimTick}
                className="space-y-3 rounded-xl border border-[#d6a954]/40 bg-[#0a0d13] p-3.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-bold text-[#f0cb7f]">
                    Scans Revelados
                  </span>
                  <button
                    type="button"
                    onClick={() => setRevealedBooster(null)}
                    className="text-xs text-slate-400 hover:text-white"
                  >
                    Fechar
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {revealedBooster.map((scan) => {
                    const card = CARDS_BY_ID.get(scan.cardId);
                    if (!card) return null;
                    return (
                      <div
                        key={scan.scanId}
                        className={`space-y-1.5 rounded-lg border p-2 ${
                          scan.quality === 'PRISMATIC'
                            ? 'border-[#d6a954]/80 prismatic-glow'
                            : scan.quality === 'ENHANCED'
                              ? 'border-[#5ec2e6]/50 bg-[#111620]'
                              : 'border-white/[0.08] bg-[#111620]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <PixelArtBadge
                            kind="mana"
                            value={card.colors[0] ?? 'C'}
                            showLabel={false}
                            size="sm"
                          />
                          <PixelArtBadge
                            kind="scanQuality"
                            value={scan.quality}
                            showLabel={false}
                            size="sm"
                          />
                        </div>
                        <RealMtgCard card={card} size="small" />
                        <p className="truncate font-display text-xs font-bold text-white">
                          {card.name}
                        </p>
                        <p className="font-mono text-[10px] text-[#d6a954]">
                          {card.tierCap} · {card.goldPrice}G
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* BattleGear + Fixed Card Counter */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <section className="rounded-xl border border-white/[0.08] bg-[#111620] p-4 space-y-3 xl:col-span-4">
              <h2 className="font-display text-sm font-bold text-white">
                Forja de BattleGear ({ALL_GEARS.length})
              </h2>
              <div className="space-y-2.5">
                {ALL_GEARS.map((gear) => {
                  const owned = ownedGearIds.includes(gear.id);
                  return (
                    <div
                      key={gear.id}
                      className="space-y-2 rounded-xl border border-white/[0.07] bg-[#0c1018] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-white">
                          <Shield className="h-3.5 w-3.5 text-[#d6a954]" />
                          {gear.name}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {gear.slot}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400">
                        {gear.bonusDescription}
                      </p>
                      <div className="flex items-center justify-between border-t border-white/[0.06] pt-2">
                        <span className="font-mono text-xs font-bold text-[#d6a954]">
                          {gear.goldPrice}G
                        </span>
                        {owned ? (
                          <span className="font-mono text-[11px] text-emerald-400">
                            ✓ Adquirido
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={gold < gear.goldPrice}
                            onClick={() => {
                              const r = buyGear(gear.id);
                              setFeedback(
                                r.ok
                                  ? `BattleGear ${gear.name} adquirido.`
                                  : (r.error ?? 'Erro ao comprar Gear.')
                              );
                            }}
                            className="rounded-md border border-white/10 bg-white/[0.06] px-2.5 py-1 font-display text-xs font-semibold text-white hover:border-[#d6a954]/60 disabled:opacity-40"
                          >
                            Comprar
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-xl border border-white/[0.08] bg-[#111620] p-4 space-y-3 xl:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-sm font-bold text-white">
                  Balcão Oficial ({filteredCards.length} cartas)
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Buscar carta..."
                      className="rounded-lg border border-white/10 bg-[#0a0d13] py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-[#d6a954] focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    {(['ALL', 'W', 'U', 'B', 'R', 'G', 'C'] as const).map(
                      (c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setColorFilter(c)}
                          className={`rounded-md border px-2 py-1 font-mono text-[11px] font-bold ${
                            colorFilter === c
                              ? 'border-[#d6a954] bg-[#d6a954]/15 text-white'
                              : 'border-white/10 bg-[#0a0d13] text-slate-400'
                          }`}
                        >
                          {c}
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>

              <div className="max-h-[480px] overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-b border-white/[0.08] bg-[#111620] font-display text-[11px] text-slate-400">
                    <tr>
                      <th className="py-2 pr-3">Carta</th>
                      <th className="py-2 pr-3">Possui</th>
                      <th className="hidden py-2 pr-3 sm:table-cell">Tier</th>
                      <th className="hidden py-2 pr-3 md:table-cell">
                        Ref. BRL
                      </th>
                      <th className="py-2 pr-3">Gold</th>
                      <th className="hidden py-2 pr-3 sm:table-cell">
                        Venda 45%
                      </th>
                      <th className="py-2 text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {filteredCards.map((card) => {
                      const goldVal = convertBrlToGold(card.realBrlRef);
                      const sellVal = getSellPrice(goldVal);
                      const owned = scanCountsByCard.get(card.id) ?? 0;
                      return (
                        <tr
                          key={card.id}
                          className="text-slate-200 hover:bg-white/[0.02]"
                        >
                          <td className="py-2 pr-3">
                            <div className="flex items-center gap-2">
                              <PixelArtBadge
                                kind="mana"
                                value={card.colors[0] ?? 'C'}
                                showLabel={false}
                                size="sm"
                              />
                              <span className="font-medium text-white">
                                {card.name}
                              </span>
                            </div>
                          </td>
                          <td className="py-2 pr-3 font-mono text-slate-400">
                            ×{owned}
                          </td>
                          <td className="hidden py-2 pr-3 font-mono text-[11px] text-slate-400 sm:table-cell">
                            {card.tierCap}
                          </td>
                          <td className="hidden py-2 pr-3 font-mono text-slate-400 md:table-cell">
                            R$ {card.realBrlRef.toFixed(2)}
                          </td>
                          <td className="py-2 pr-3 font-mono font-bold text-[#d6a954]">
                            {goldVal}G
                          </td>
                          <td className="hidden py-2 pr-3 font-mono text-slate-500 sm:table-cell">
                            {sellVal}G
                          </td>
                          <td className="py-2 text-right">
                            <button
                              type="button"
                              disabled={gold < goldVal}
                              onClick={() => {
                                const r = buyCard(card.id, 'FOREST');
                                if (r.ok) playSfx('SCAN_SUCCESS');
                                setFeedback(
                                  r.ok && r.scan
                                    ? `Comprado: ${card.name} (${r.scan.quality})`
                                    : (r.error ?? 'Erro na compra.')
                                );
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.05] px-2.5 py-1 font-mono text-[11px] font-bold text-[#f0cb7f] hover:border-[#d6a954]/60 disabled:opacity-35"
                            >
                              <Coins className="h-3 w-3" />
                              {goldVal}G
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: MERCADO NEGRO ROTATIVO */}
      {activeTab === 'BLACK_MARKET' && (
        <section className="rounded-xl border border-white/[0.08] bg-[#111620] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-white">
                Mercado Negro · Dia #{marketDay}
              </h2>
              <p className="text-xs text-slate-400">
                Ofertas rotativas com desconto + taxa fixa de 5%.
              </p>
            </div>
            <button
              type="button"
              disabled={gold < 10}
              onClick={() => {
                const ok = refreshMarket(10);
                setFeedback(
                  ok
                    ? `Avançado para o Dia #${marketDay + 1}.`
                    : 'Gold insuficiente (10G).'
                );
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0a0d13] px-3 py-1.5 font-display text-xs font-semibold text-slate-200 hover:border-[#d6a954]/60 disabled:opacity-40"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Atualizar Ofertas (10G)
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {blackMarketOffers.map((offer) => {
              const card = CARDS_BY_ID.get(offer.cardId);
              if (!card) return null;
              return (
                <div
                  key={offer.offerId}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#0c1018] p-3.5"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-[78px] shrink-0 overflow-hidden rounded-md border border-black">
                      <RealMtgCard card={card} size="small" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="inline-block rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-300">
                        -{offer.discountPct}% OFF
                      </span>
                      <h3 className="truncate font-display text-sm font-bold text-white">
                        {card.name}
                      </h3>
                      <p className="font-mono text-[10px] text-slate-400">
                        {card.tierCap} · {offer.biome}
                      </p>
                      <div className="pt-1 font-mono text-[11px] space-y-0.5">
                        <p className="text-slate-500 line-through">
                          Base: {offer.baseGold}G
                        </p>
                        <p className="text-slate-300">
                          Taxa 5%: +{offer.feeGold}G
                        </p>
                        <p className="font-bold text-[#d6a954]">
                          Total: {offer.totalGold}G
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/[0.06] pt-2.5">
                    <span className="font-mono text-[11px] text-slate-400">
                      Estoque: {offer.stock}
                    </span>
                    <button
                      type="button"
                      disabled={offer.stock <= 0 || gold < offer.totalGold}
                      onClick={() => {
                        const r = buyBlackMarketOffer(offer.offerId);
                        if (r.ok) playSfx('SCAN_SUCCESS');
                        setFeedback(
                          r.ok && r.scan
                            ? `Oferta comprada: ${card.name} (${r.scan.quality})`
                            : (r.error ?? 'Erro ao comprar oferta.')
                        );
                      }}
                      className="rounded-lg bg-[#d6a954] px-3 py-1.5 font-display text-xs font-bold text-[#0a0d13] hover:bg-[#e3ba68] disabled:opacity-35"
                    >
                      {offer.stock <= 0
                        ? 'Esgotado'
                        : `Comprar (${offer.totalGold}G)`}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 3: TROCA DE SCANS & FORJA COM SHARDS */}
      {activeTab === 'SCAN_EXCHANGE' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <section className="rounded-xl border border-white/[0.08] bg-[#111620] p-4 space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-white">
                Seus Scans ({displayedScans.length})
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const res = salvageAllUnlockedDuplicates();
                    if (res.count > 0) {
                      playSfx('QUEST_CLAIM');
                      setFeedback(
                        `Recicladas ${res.count} duplicata(s) por +${res.shardsEarned} Shards.`
                      );
                    } else {
                      setFeedback(
                        'Nenhuma duplicata desbloqueada para reciclar.'
                      );
                    }
                  }}
                  className="rounded-md border border-white/10 bg-[#0a0d13] px-2.5 py-1 font-display text-xs font-semibold text-[#5ec2e6] hover:border-[#5ec2e6]/50"
                >
                  Reciclar Duplicatas
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={onlyDuplicates}
                    onChange={(e) => setOnlyDuplicates(e.target.checked)}
                  />
                  Só duplicatas
                </label>
              </div>
            </div>

            <div className="max-h-[500px] space-y-1.5 overflow-y-auto pr-1">
              {displayedScans.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  Nenhum Scan para exibir.
                </p>
              ) : (
                displayedScans.slice(0, 40).map((scan) => {
                  const card = CARDS_BY_ID.get(scan.cardId);
                  if (!card) return null;
                  const sellGold = getSellPrice(
                    convertBrlToGold(card.realBrlRef)
                  );
                  const shardsOut = getShardSalvageValue(scan.quality);
                  const upgradeCost = getScanUpgradeCost(scan.quality);
                  return (
                    <div
                      key={scan.scanId}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
                        scan.quality === 'PRISMATIC'
                          ? 'border-[#d6a954]/50 prismatic-glow'
                          : 'border-white/[0.06] bg-[#0c1018]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <PixelArtBadge
                          kind="scanQuality"
                          value={scan.quality}
                          showLabel={false}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-display text-xs font-semibold text-white">
                            {card.name}
                          </p>
                          <p className="font-mono text-[10px] text-slate-500">
                            {scan.scanCode} · ×
                            {scanCountsByCard.get(card.id) ?? 1}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {upgradeCost !== null && (
                          <button
                            type="button"
                            disabled={scanShards < upgradeCost}
                            onClick={() => {
                              const r = upgradeScanQuality(scan.scanId);
                              if (r.ok) playSfx('BOOSTER');
                              setFeedback(
                                r.ok
                                  ? `${card.name} evoluído para ${r.newQuality}.`
                                  : (r.error ?? 'Erro ao evoluir.')
                              );
                            }}
                            className="rounded-md border border-[#5ec2e6]/40 bg-[#5ec2e6]/10 px-2 py-1 font-mono text-[10px] font-bold text-[#5ec2e6] disabled:opacity-35"
                          >
                            ↑ {scan.quality === 'STANDARD' ? 'ENH' : 'PRM'} (
                            {upgradeCost}SH)
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => toggleScanLock(scan.scanId)}
                          title={
                            scan.lockedInDeck ? 'Desbloquear' : 'Bloquear'
                          }
                          className="rounded-md border border-white/10 bg-[#0a0d13] p-1 text-slate-400 hover:text-white"
                        >
                          {scan.lockedInDeck ? (
                            <Lock className="h-3.5 w-3.5 text-[#d6a954]" />
                          ) : (
                            <Unlock className="h-3.5 w-3.5" />
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={scan.lockedInDeck}
                          onClick={() => {
                            const r = sellScan(scan.scanId);
                            if (r.ok) playSfx('MANA');
                            setFeedback(
                              r.ok
                                ? `Vendido ${card.name} por +${r.goldEarned}G.`
                                : (r.error ?? 'Erro ao vender.')
                            );
                          }}
                          className="rounded-md border border-white/10 bg-[#0a0d13] px-2 py-1 font-mono text-[10px] font-bold text-[#d6a954] disabled:opacity-30"
                        >
                          +{sellGold}G
                        </button>

                        <button
                          type="button"
                          disabled={scan.lockedInDeck}
                          onClick={() => {
                            const r = salvageScanForShards(scan.scanId);
                            if (r.ok) playSfx('CLICK');
                            setFeedback(
                              r.ok
                                ? `Fragmentado ${card.name} por +${r.shardsEarned}SH.`
                                : (r.error ?? 'Erro ao fragmentar.')
                            );
                          }}
                          className="rounded-md border border-white/10 bg-[#0a0d13] px-2 py-1 font-mono text-[10px] font-bold text-[#5ec2e6] disabled:opacity-30"
                        >
                          +{shardsOut}SH
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <section className="rounded-xl border border-white/[0.08] bg-[#111620] p-4 space-y-3 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-white">
                Forjar com Shards
              </h2>
              <span className="font-mono text-xs font-bold text-[#5ec2e6]">
                {scanShards} SH
              </span>
            </div>

            <div className="max-h-[500px] space-y-1.5 overflow-y-auto pr-1">
              {ALL_CARDS.filter((c) => c.type !== 'LAND').map((card) => {
                const shardCost = getShardCraftCost(card);
                const owned = scanCountsByCard.get(card.id) ?? 0;
                return (
                  <div
                    key={card.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-[#0c1018] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-display text-xs font-semibold text-white">
                        {card.name}
                      </p>
                      <p className="font-mono text-[10px] text-slate-500">
                        {card.tierCap} · ×{owned}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={scanShards < shardCost}
                      onClick={() => {
                        const r = craftCardWithShards(card.id, 'NEUTRAL');
                        if (r.ok) playSfx('QUEST_CLAIM');
                        setFeedback(
                          r.ok && r.scan
                            ? `Forjado ${card.name} (${r.scan.quality}).`
                            : (r.error ?? 'Shards insuficientes.')
                        );
                      }}
                      className="shrink-0 rounded-md border border-[#5ec2e6]/40 bg-[#5ec2e6]/10 px-2.5 py-1 font-mono text-[10px] font-bold text-[#5ec2e6] hover:bg-[#5ec2e6]/20 disabled:opacity-35"
                    >
                      {shardCost} SH
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
      {showSetBoosterModal && (
        <SetBoosterModal onClose={() => setShowSetBoosterModal(false)} />
      )}
    </div>
  );
}
