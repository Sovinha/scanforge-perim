'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { Lock, Map as MapIcon, Package, Layers, RotateCcw, Swords, Coins, Trophy, Sparkles, Plus, Minus, ChevronRight } from 'lucide-react';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { CARDS_BY_ID } from '@/engine/catalog';
import {
  MMO_STARTERS, MMO_REGIONS, MmoStarterColor, MmoRegionId, MmoSaveState, MmoChallenge,
  loadMmoSave, saveMmoSave, resetMmoSave, createMmoSave, isRegionUnlocked,
  awardMmoVictory, buyMmoBooster, openMmoBooster, adjustMmoDeckCard,
  getMmoDeckCount, xpForNextMmoLevel,
} from '@/engine/mmoWorld';

type Tab = 'map' | 'boosters' | 'deck';
type Filter = 'ALL' | 'W' | 'U' | 'B' | 'R' | 'G';
const COLORS: MmoStarterColor[] = ['W', 'U', 'B', 'R', 'G'];
const COLOR_HEX: Record<string, string> = { W: '#e8d9a0', U: '#4aa3df', B: '#8b5cf6', R: '#ef4444', G: '#22c55e' };
const BASIC_LANDS: { id: string; label: string; hex: string }[] = [
  { id: 'plains', label: 'Planície', hex: '#e8d9a0' },
  { id: 'island', label: 'Ilha', hex: '#4aa3df' },
  { id: 'swamp', label: 'Pântano', hex: '#8b5cf6' },
  { id: 'mountain', label: 'Montanha', hex: '#ef4444' },
  { id: 'forest', label: 'Floresta', hex: '#22c55e' },
];
const REGION_IDS = Object.keys(MMO_REGIONS) as MmoRegionId[];

interface CombatLog { text: string; side: 'hero' | 'foe' | 'sys'; }

function simulateCombat(save: MmoSaveState, ch: MmoChallenge): { win: boolean; logs: CombatLog[] } {
  const heroPower = save.level * 10 + getMmoDeckCount(save) * 0.6 + save.wins * 1.5 + Math.random() * 18;
  const foePower = ch.level * 11 + (ch.kind === 'boss' ? 14 : ch.kind === 'elite' ? 7 : 0) + Math.random() * 18;
  const win = heroPower >= foePower;
  const logs: CombatLog[] = [
    { text: `${save.heroName} entra na arena contra ${ch.name}.`, side: 'sys' },
    { text: `Turno 1 — ${save.heroName} conjura uma criatura.`, side: 'hero' },
    { text: `Turno 1 — ${ch.name} responde com feitiço.`, side: 'foe' },
    { text: `Turno 2 — Troca de dano: ${Math.round(heroPower)} vs ${Math.round(foePower)}.`, side: 'sys' },
    { text: win ? `Turno 3 — Golpe final! ${save.heroName} vence!` : `Turno 3 — ${ch.name} domina o campo.`, side: win ? 'hero' : 'foe' },
  ];
  return { win, logs };
}

export default function MmoPerimWorld() {
  const [save, setSave] = useState<MmoSaveState | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<Tab>('map');
  const [heroName, setHeroName] = useState('');
  const [starter, setStarter] = useState<MmoStarterColor>('W');
  const [selectedRegion, setSelectedRegion] = useState<MmoRegionId>('aurora_plains');
  const [flat, setFlat] = useState(false);
  const [filter, setFilter] = useState<Filter>('ALL');
  const [pulled, setPulled] = useState<string[]>([]);
  const [combat, setCombat] = useState<{ ch: MmoChallenge; logs: CombatLog[]; win: boolean; step: number } | null>(null);

  useEffect(() => { setSave(loadMmoSave()); setLoaded(true); }, []);
  useEffect(() => { if (loaded && save) saveMmoSave(save); }, [save, loaded]);

  const region = MMO_REGIONS[selectedRegion];
  const deckCount = save ? getMmoDeckCount(save) : 0;
  const xpNeed = save ? xpForNextMmoLevel(save.level) : 100;

  const edges = useMemo(() => {
    const seen = new Set<string>();
    const list: { a: MmoRegionId; b: MmoRegionId }[] = [];
    for (const id of REGION_IDS) {
      for (const n of MMO_REGIONS[id].connectedTo) {
        const key = [id, n].sort().join('|');
        if (!seen.has(key)) { seen.add(key); list.push({ a: id, b: n }); }
      }
    }
    return list;
  }, []);

  useEffect(() => {
    if (!combat) return;
    if (combat.step >= combat.logs.length) return;
    const t = setTimeout(() => setCombat((c) => (c ? { ...c, step: c.step + 1 } : c)), 420);
    return () => clearTimeout(t);
  }, [combat]);

  const startJourney = () => {
    const s = createMmoSave(heroName || 'Planeswalker', starter);
    setSave(s); setSelectedRegion('aurora_plains');
  };

  const doReset = () => { resetMmoSave(); setSave(null); setPulled([]); setCombat(null); setTab('map'); };

  const challenge = (ch: MmoChallenge) => {
    if (!save) return;
    const res = simulateCombat(save, ch);
    setCombat({ ch, logs: res.logs, win: res.win, step: 0 });
    if (res.win) setSave(awardMmoVictory(save, ch));
    else setSave({ ...save, losses: save.losses + 1 });
  };

  const doBuy = () => { if (save) setSave(buyMmoBooster(save, 60)); };
  const doOpen = () => {
    if (!save) return;
    const res = openMmoBooster(save, filter === 'ALL' ? 'ALL' : filter);
    if (res.pulledCardIds.length) { setSave(res.save); setPulled(res.pulledCardIds); }
  };
  const adjust = (id: string, d: 1 | -1) => { if (save) setSave(adjustMmoDeckCard(save, id, d)); };

  if (!loaded) return <div className="p-8 text-center text-slate-400">Carregando mundo...</div>;

  if (!save) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-950 text-slate-100 p-6">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-3xl font-black text-center mb-2 bg-gradient-to-r from-amber-300 to-purple-400 bg-clip-text text-transparent">Magic MMO — Perim</h1>
          <p className="text-center text-slate-400 mb-6">Crie seu herói e escolha sua cor de mana.</p>
          <div className="mb-6">
            <label className="block text-sm text-slate-300 mb-1">Nome do Herói</label>
            <input value={heroName} onChange={(e) => setHeroName(e.target.value)} placeholder="Planeswalker"
              className="w-full px-4 py-2 rounded-lg bg-slate-900 border border-slate-700 focus:border-amber-400 outline-none" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
            {COLORS.map((c) => {
              const spec = MMO_STARTERS[c];
              const active = starter === c;
              return (
                <button key={c} onClick={() => setStarter(c)}
                  className={`p-4 rounded-xl border-2 text-left transition ${active ? 'border-amber-400 bg-slate-800' : 'border-slate-700 bg-slate-900 hover:border-slate-500'}`}>
                  <div className="w-8 h-8 rounded-full mb-2" style={{ background: spec.accentHex }} />
                  <div className="font-bold text-sm">{spec.title}</div>
                  <div className="text-xs text-slate-400 mt-1">{spec.subtitle}</div>
                </button>
              );
            })}
          </div>
          <button onClick={startJourney}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-purple-600 font-bold text-lg hover:opacity-90">
            Iniciar Jornada
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-950 text-slate-100 p-4">
      <div className="max-w-6xl mx-auto">
        <div className="rounded-2xl bg-slate-900/70 border border-slate-700 p-4 mb-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-full flex items-center justify-center font-black" style={{ background: COLOR_HEX[save.starterColor] }}>{save.starterColor}</div>
              <div>
                <div className="font-bold">{save.heroName}</div>
                <div className="text-xs text-slate-400">Nível {save.level}</div>
              </div>
            </div>
            <div className="flex-1 min-w-[160px]">
              <div className="text-xs text-slate-400 mb-1">XP {save.xp}/{xpNeed}</div>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-amber-400 to-purple-500" style={{ width: `${Math.min(100, (save.xp / xpNeed) * 100)}%` }} />
              </div>
            </div>
            <div className="flex items-center gap-1 text-amber-300"><Coins size={16} />{save.gold}G</div>
            <div className="flex items-center gap-1 text-purple-300"><Package size={16} />{save.boosters}</div>
            <div className="flex items-center gap-1 text-emerald-300"><Trophy size={16} />{save.wins}V / {save.losses}D</div>
            <button onClick={doReset} className="ml-auto flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-red-900 text-slate-300">
              <RotateCcw size={14} /> Reset
            </button>
          </div>
          <div className="flex gap-2 mt-4">
            {([['map', 'Mapa 3D', MapIcon], ['boosters', 'Boosters', Package], ['deck', 'Meu Deck', Layers]] as const).map(([k, label, Icon]) => (
              <button key={k} onClick={() => setTab(k)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition ${tab === k ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}>
                <Icon size={15} />{label}
              </button>
            ))}
          </div>
        </div>

        {tab === 'map' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 rounded-2xl bg-slate-900/70 border border-slate-700 p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-bold">Mapa de Perim</h2>
                <button onClick={() => setFlat((f) => !f)} className="text-xs px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700">
                  {flat ? 'Modo 3D' : 'Modo Plano'}
                </button>
              </div>
              <div style={{ perspective: '1100px' }} className="relative w-full h-[420px] rounded-xl bg-gradient-to-br from-indigo-950 to-slate-950 overflow-hidden">
                <div style={{ transform: flat ? 'none' : 'rotateX(22deg)', transformStyle: 'preserve-3d', transition: 'transform .4s' }} className="absolute inset-0">
                  <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                    {edges.map((e, i) => {
                      const a = MMO_REGIONS[e.a], b = MMO_REGIONS[e.b];
                      return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#475569" strokeWidth="0.4" strokeDasharray="1.5 1" />;
                    })}
                  </svg>
                  {REGION_IDS.map((id) => {
                    const r = MMO_REGIONS[id];
                    const unlocked = isRegionUnlocked(save, id);
                    const cleared = r.challenges.filter((c) => save.defeatedChallengeIds.includes(c.id)).length;
                    const sel = selectedRegion === id;
                    return (
                      <button key={id} onClick={() => unlocked && setSelectedRegion(id)}
                        style={{ left: `${r.x}%`, top: `${r.y}%`, transform: 'translate(-50%,-50%) translateZ(20px)', borderColor: sel ? '#fbbf24' : COLOR_HEX[r.color] }}
                        className={`absolute w-24 h-24 rounded-2xl border-2 flex flex-col items-center justify-center text-center p-1 shadow-xl transition ${unlocked ? 'bg-slate-800/90 hover:scale-105 cursor-pointer' : 'bg-slate-900/60 opacity-50 cursor-not-allowed'}`}>
                        {!unlocked && <Lock size={14} className="text-slate-500 mb-0.5" />}
                        <div className="text-[10px] font-bold leading-tight">{r.name}</div>
                        <div className="text-[9px] text-slate-400">Nv {r.recommendedLevel}</div>
                        <div className="text-[9px] text-amber-300">{cleared}/3</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-900/70 border border-slate-700 p-4">
              <h2 className="font-bold mb-1">{region.name}</h2>
              <p className="text-xs text-slate-400 mb-3">{region.description}</p>
              <div className="space-y-2">
                {region.challenges.map((ch) => {
                  const done = save.defeatedChallengeIds.includes(ch.id);
                  const locked = !isRegionUnlocked(save, selectedRegion);
                  return (
                    <div key={ch.id} className="rounded-lg bg-slate-800/70 p-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-semibold">{ch.name}</div>
                          <div className="text-[11px] text-slate-400">Nv {ch.level} · {ch.gold}G · {ch.xp}XP{ch.boosters ? ` · ${ch.boosters} booster` : ''}</div>
                        </div>
                        <button disabled={locked} onClick={() => challenge(ch)}
                          className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold ${done ? 'bg-emerald-700' : 'bg-amber-500 text-slate-950 hover:opacity-90'} disabled:opacity-40`}>
                          <Swords size={13} />{done ? 'Feito' : 'Desafiar'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'boosters' && (
          <div className="rounded-2xl bg-slate-900/70 border border-slate-700 p-4">
            <div className="flex flex-wrap items-center gap-2 mb-4">
              {(['ALL', ...COLORS] as Filter[]).map((f) => (
                <button key={f} onClick={() => setFilter(f)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${filter === f ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
                  {f === 'ALL' ? 'Todos' : f}
                </button>
              ))}
              <div className="ml-auto flex gap-2">
                <button onClick={doBuy} disabled={save.gold < 60}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 text-xs font-bold disabled:opacity-40">
                  <Coins size={13} />Comprar Booster (60G)
                </button>
                <button onClick={doOpen} disabled={save.boosters <= 0}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-purple-600 text-xs font-bold disabled:opacity-40">
                  <Sparkles size={13} />Abrir Booster ({save.boosters})
                </button>
              </div>
            </div>
            {pulled.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                {pulled.map((id, i) => {
                  const card = (CARDS_BY_ID as any)[id];
                  return card ? <RealMtgCard key={`${id}-${i}`} card={card} /> : <div key={i} className="text-xs text-slate-500">{id}</div>;
                })}
              </div>
            ) : (
              <div className="text-center text-slate-500 py-12 text-sm">Abra um booster para revelar 5 cartas.</div>
            )}
          </div>
        )}

        {tab === 'deck' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-slate-900/70 border border-slate-700 p-4">
              <h2 className="font-bold mb-3">Meu Deck ({deckCount})</h2>
              <div className="space-y-1.5 max-h-[360px] overflow-y-auto">
                {Object.entries(save.deck).map(([id, count]) => {
                  const card = (CARDS_BY_ID as any)[id];
                  return (
                    <div key={id} className="flex items-center justify-between bg-slate-800/70 rounded-lg px-3 py-1.5">
                      <span className="text-sm truncate">{card?.name || id}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400">x{count}</span>
                        <button onClick={() => adjust(id, -1)} className="p-1 rounded bg-slate-700 hover:bg-red-800"><Minus size={12} /></button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="rounded-2xl bg-slate-900/70 border border-slate-700 p-4">
              <h2 className="font-bold mb-3">Cartas Desbloqueadas</h2>
              <div className="flex flex-wrap gap-1.5 mb-4">
                {BASIC_LANDS.map((l) => (
                  <button key={l.id} onClick={() => adjust(l.id, 1)}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold text-slate-950" style={{ background: l.hex }}>
                    <Plus size={12} />{l.label}
                  </button>
                ))}
              </div>
              <div className="space-y-1.5 max-h-[300px] overflow-y-auto">
                {Object.entries(save.unlockedCards).map(([id, owned]) => {
                  const card = (CARDS_BY_ID as any)[id];
                  const inDeck = save.deck[id] || 0;
                  return (
                    <div key={id} className="flex items-center justify-between bg-slate-800/70 rounded-lg px-3 py-1.5">
                      <span className="text-sm truncate">{card?.name || id}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400">{inDeck}/{owned}</span>
                        <button onClick={() => adjust(id, 1)} disabled={inDeck >= owned} className="p-1 rounded bg-slate-700 hover:bg-emerald-800 disabled:opacity-40"><Plus size={12} /></button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {combat && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 p-5">
            <h3 className="font-bold mb-3 flex items-center gap-2"><Swords size={16} />{combat.ch.name}</h3>
            <div className="space-y-1.5 mb-4 min-h-[120px]">
              {combat.logs.slice(0, combat.step).map((l, i) => (
                <div key={i} className={`text-xs ${l.side === 'hero' ? 'text-emerald-300' : l.side === 'foe' ? 'text-red-300' : 'text-slate-400'}`}>{l.text}</div>
              ))}
            </div>
            {combat.step >= combat.logs.length && (
              <button onClick={() => setCombat(null)}
                className={`w-full py-2 rounded-lg font-bold ${combat.win ? 'bg-emerald-600' : 'bg-red-700'}`}>
                {combat.win ? 'Vitória! Continuar' : 'Derrota — Fechar'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
