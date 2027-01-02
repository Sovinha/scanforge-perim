'use client';

import { getCareerLeague, getCareerLevel } from '@/engine/career/careerProgress';
import { describeCareerEditionPrize } from '@/engine/career/careerEditions';
import { getCharacterPortraitUrl } from '@/engine/scryfallArt';
import type { CareerMatchResolveResult } from '@/engine/career/careerTypes';
import { describeCareerBoon } from '@/engine/career/careerTower';
import { CAREER_TOUR_CUT, CAREER_TOUR_STAGES, describeCareerTourBoons, describeCareerTourPlace } from '@/engine/career/careerTour';
import { listBoons } from './TowerPoster';
import { Gold, LeagueEmblem, ProgressBar } from './careerUi';

/** Where the duel left the player in the championship. */
function TourResult({ won, tour }: { won: boolean; tour: NonNullable<CareerMatchResolveResult['tour']> }) {
  const { finished, phase, games, before, after } = tour;
  const wins = games.filter(Boolean).length;
  const passed = finished && finished.place <= CAREER_TOUR_CUT;
  const title = finished ? describeCareerTourPlace(finished.place) : phase === 'ROUND' ? `${after}º lugar na tabela` : `${phase === 'SEMI' ? 'Semifinal' : 'Final'}: ${wins} a ${games.length - wins}`;
  return (
    <div className="rounded-lg bg-[#2a2112] p-3 text-sm text-slate-200">
      <p className="font-display text-base font-bold text-[#fbeecb]">{CAREER_TOUR_STAGES[tour.stage].name}: {title.toLowerCase()}</p>
      {finished ? (
        <p>
          {finished.place > 1 && `O título foi de ${finished.champion}. `}
          {passed ? `Prêmio nas mensagens: ${finished.prize!.gold} Gold e ${finished.prize!.boosters} boosters.` : `Só os ${CAREER_TOUR_CUT} primeiros passam. Dá para tentar de novo.`}
          {finished.boons.length > 0 && ` Guardado para as próximas vitórias: ${describeCareerTourBoons(finished.boons)}.`}
        </p>
      ) : phase === 'ROUND' ? (
        <p>
          {won ? '3 pontos na tabela. ' : 'Sem pontos nesta rodada. '}
          {after < before ? `Você estava em ${before}º.` : after > before ? `Você caiu do ${before}º.` : 'A posição não mudou.'}
        </p>
      ) : (
        <p>{wins === 2 ? 'Você está na final.' : 'Melhor de três. Dá para ajustar o deck antes do próximo jogo.'}</p>
      )}
    </div>
  );
}

/** What the duel changed in the career, shown on the end-of-game screen. */
export function CareerResultPanel({ result }: { result: CareerMatchResolveResult }) {
  const before = getCareerLevel(result.xpBefore ?? 0);
  const after = getCareerLevel(result.save.xp ?? 0);
  const round = result.round;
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

      {round && (
        <div className="flex items-center gap-3 rounded-lg bg-[#2a2112] p-3">
          <LeagueEmblem league={getCareerLeague(result.save).index} size={52} />
          <div className="text-sm text-slate-200">
            <p className="font-display text-base font-bold text-[#fbeecb]">{round.after}º lugar na temporada</p>
            <p>
              {result.won ? '3 pontos na tabela. ' : 'Sem pontos nesta rodada. '}
              {round.after < round.before ? `Você estava em ${round.before}º.` : round.after > round.before ? `Você caiu do ${round.before}º.` : 'A posição não mudou.'}
            </p>
          </div>
        </div>
      )}

      {result.tour && <TourResult won={result.won} tour={result.tour} />}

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
        {Boolean(result.streakBonusGold) && (
          <li className="font-semibold text-orange-300">
            🔥 Sequência de {result.save.streak} vitórias: +{result.streakBonusGold} Gold incluídos
            {result.streakBooster ? ' + 1 booster grátis!' : ''}
          </li>
        )}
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
            Bônus guardado usado: {listBoons(result.boonsUsed)}
            {Boolean(result.boonGold) && ` (${result.boonGold} Gold incluídos)`}
          </li>
        )}
        {result.bossEdition && (
          <li className="text-sky-200">Primeira vitória sobre este chefe: 1 {describeCareerEditionPrize(result.bossEdition, result.save.formatId)}, na aba Boosters</li>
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
