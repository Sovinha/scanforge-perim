'use client';

import type { CareerSave } from '@/engine/career';

export function CareerSeasonPanel({ save }: { save: CareerSave }) {
  const season = save.season;
  const contract = save.contract;
  const fans = save.fans ?? 20;
  const round = (save.played % 24) + 1;
  const standings = season
    ? [
        ...season.rivals.map((r) => ({ name: r.name, pts: r.points })),
        { name: 'VOCE', pts: save.wins * 3 + save.streak },
      ].sort((a, b) => b.pts - a.pts)
    : [];

  return (
    <GamePanelWrap title="Temporada & Objetivos">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-[6px] border border-white/10 bg-black/40 p-2.5">
          <p className="font-display text-[11px] font-bold text-[#f2cf84]">
            Temporada {season?.index ?? 1} - Rodada {round}/24
          </p>
          <ul className="mt-1 space-y-0.5 font-mono text-[10px] text-slate-300">
            {standings.slice(0, 5).map((s, i) => (
              <li
                key={s.name}
                className={s.name === 'VOCE' ? 'text-amber-300' : ''}
              >
                {i + 1}. {s.name} - {s.pts} pts
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-[6px] border border-white/10 bg-black/40 p-2.5">
          <p className="font-display text-[11px] font-bold text-[#f2cf84]">
            Contrato semanal
          </p>
          {contract ? (
            <>
              <p className="mt-1 text-[11px] text-slate-200">{contract.label}</p>
              <p
                className={`font-mono text-[10px] ${
                  contract.completed ? 'text-emerald-300' : 'text-slate-400'
                }`}
              >
                {contract.completed
                  ? `Concluido (+${contract.reward}G)`
                  : `${contract.progress}/${contract.target}`}
              </p>
            </>
          ) : (
            <p className="mt-1 text-[11px] text-slate-500">Nenhum contrato ativo.</p>
          )}
        </div>
        <div className="rounded-[6px] border border-white/10 bg-black/40 p-2.5">
          <p className="font-display text-[11px] font-bold text-[#f2cf84]">
            Reputacao de Fas
          </p>
          <div className="mt-1 h-2 w-full overflow-hidden rounded bg-black/60">
            <div
              className="h-full bg-gradient-to-r from-rose-500 to-amber-400"
              style={{ width: `${fans}%` }}
            />
          </div>
          <p className="mt-1 font-mono text-[10px] text-slate-300">
            {fans}/100
            {fans >= 50 ? ' - Patrocinador ativo (+25% premio)' : ''}
          </p>
        </div>
      </div>
    </GamePanelWrap>
  );
}

function GamePanelWrap({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="game-panel mt-3 rounded-[8px] border border-[#c99a45]/40 bg-[#141008]/85 p-3">
      <p className="mb-2 font-display text-xs font-extrabold uppercase tracking-wider text-[#f6dc9c]">
        {title}
      </p>
      {children}
    </div>
  );
}
