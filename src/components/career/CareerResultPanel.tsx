'use client';

import { CAREER_LEAGUES, getCareerLevel } from '@/engine/career/careerProgress';
import { getCareerEdition } from '@/engine/career/careerEditions';
import { getCharacterPortraitUrl } from '@/engine/scryfallArt';
import type { CareerMatchResolveResult } from '@/engine/career/careerTypes';
import { describeCareerBoon } from '@/engine/career/careerTower';
import { listBoons } from './TowerPoster';
import { Gold, LeagueEmblem, ProgressBar } from './careerUi';

/** What the duel changed in the career, shown on the end-of-game screen. */
export function CareerResultPanel({ result }: { result: CareerMatchResolveResult }) {
  const before = getCareerLevel(result.xpBefore ?? 0);
  const after = getCareerLevel(result.save.xp ?? 0);
  const season = result.seasonResult;
  const missions = (result.save.daily?.missions ?? []).filter((m) => !m.claimed && m.progress >= m.target);
  return (
    <div className="space-y-4 rounded-xl bg-black/45 p-4 text-left ring-1 ring-white/10">
      {result.farewell && (
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={getCharacterPortraitUrl(result.farewell.id)} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover object-top ring-2 ring-[#c99a45]/70" />
          <p className="text-sm leading-snug text-slate-100">
            <strong className="block font-display text-[#fbeecb]">{result.farewell.name}</strong>
            “{result.farewell.text}”
          </p>
        </div>
      )}
      <div className="flex items-center justify-between gap-3">
        {result.won || result.goldGained > 0 ? (
          <Gold value={result.goldGained} className="text-3xl" />
        ) : (
          <p className="text-sm text-slate-200">Sem prêmio desta vez, mas a experiência fica.</p>
        )}
        <span className="whitespace-nowrap font-display text-lg font-bold text-sky-200">+{result.xpGained ?? 0} XP</span>
      </div>

      <div>
        <p className="mb-1.5 flex justify-between text-sm">
          <span className="font-display font-bold text-white">Nível {after.level}</span>
          <span className="tabular-nums text-slate-300">{after.xpInLevel} / {after.xpNeeded}</span>
        </p>
        <ProgressBar value={after.xpInLevel} max={after.xpNeeded} label="Experiência" className="h-2.5" />
        {after.level > before.level && (
          <p className="reward-pop mt-2 font-display font-bold text-[#f2cf84]">Você subiu de nível. O prêmio está no circuito.</p>
        )}
      </div>

      {season && (
        <div className="flex items-center gap-3 rounded-lg bg-[#2a2112] p-3">
          <LeagueEmblem league={season.leagueAfter} size={52} />
          <div className="text-sm text-slate-200">
            <p className="font-display text-base font-bold text-[#fbeecb]">
              Temporada {season.index}: {season.place}º lugar
            </p>
            <p>
              {season.leagueAfter > season.leagueBefore
                ? `Você subiu para a Liga ${CAREER_LEAGUES[season.leagueAfter].name}. `
                : season.leagueAfter < season.leagueBefore
                  ? `Você caiu para a Liga ${CAREER_LEAGUES[season.leagueAfter].name}. `
                  : ''}
              A premiação chegou nas mensagens.
            </p>
          </div>
        </div>
      )}

      <ul className="space-y-1 text-sm text-slate-200">
        {result.challenge && result.won && (
          <li className={result.challengeGold ? 'text-sky-200' : 'text-slate-400'}>
            Desafio da mesa {result.challengeGold ? `cumprido: +${result.challengeGold} Gold incluídos` : `não cumprido: ${result.challenge.label.toLowerCase()}`}
          </li>
        )}
        {result.cup && (
          <li className={result.won ? 'text-[#f2cf84]' : 'text-rose-300'}>
            {result.cup.status === 'CHAMPION' ? 'Você é campeão da Copa de Perim' : result.won ? 'Você avançou na Copa de Perim' : 'Você foi eliminado da Copa de Perim'}
          </li>
        )}
        {result.goalsCompleted?.map((label) => (
          <li key={label} className="text-emerald-300">Meta cumprida: {label}. O prêmio está nas mensagens.</li>
        ))}
        {result.dailyBonus > 0 && <li>Primeira vitória do dia: +{result.dailyBonus} Gold incluídos</li>}
        {result.postMatchEvent && (
          <li>
            {result.postMatchEvent.label}: {result.postMatchEvent.description}
          </li>
        )}
        {result.trophy && <li className="text-[#f2cf84]">Troféu: {result.trophy.label}</li>}
        {result.tower && (
          <li className="text-[#f2cf84]">
            Andar {result.tower.floor} da Torre vencido. Guardado para a próxima vitória fora dela: {describeCareerBoon(result.tower.boon)}
          </li>
        )}
        {result.boonsUsed && (
          <li className="text-[#f2cf84]">
            Bônus da Torre usado: {listBoons(result.boonsUsed)}
            {Boolean(result.boonGold) && ` (${result.boonGold} Gold incluídos)`}
          </li>
        )}
        {result.bossEdition && (
          <li className="text-sky-200">Primeira vitória sobre este chefe: booster de {getCareerEdition(result.bossEdition)?.name ?? 'edição'} na aba Boosters</li>
        )}
        {result.weeklyCompleted?.map((label) => (
          <li key={label} className="text-emerald-300">Objetivo da semana pronto para coletar: {label}</li>
        ))}
        {result.occasionCompleted?.map((label) => (
          <li key={label} className="text-emerald-300">Objetivo do evento pronto para coletar: {label}</li>
        ))}
        {result.weekend && (
          <li className={result.won ? 'text-[#f2cf84]' : 'text-rose-300'}>
            Torneio de sábado: {result.weekend.wins} {result.weekend.wins === 1 ? 'vitória' : 'vitórias'}, {result.weekend.losses} {result.weekend.losses === 1 ? 'derrota' : 'derrotas'}.
            {result.weekend.prize && (result.weekend.prize.gold > 0 ? ' Campanha encerrada, o prêmio está nas mensagens.' : ' Campanha encerrada.')}
          </li>
        )}
        {missions.map((m) => (
          <li key={m.label} className="text-emerald-300">Missão pronta para coletar: {m.label}</li>
        ))}
      </ul>
    </div>
  );
}
