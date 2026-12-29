'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Link2, Swords, Users } from 'lucide-react';
import { Gold } from '@/components/career/careerUi';
import { PowerBadge } from '@/components/deckbuilder/deckUi';
import { GameButton, GamePanel } from '@/components/ui/GameControls';
import { NamePlate } from '@/components/ui/ManaPentagon';
import { PageHero } from '@/components/ui/PageHero';
import {
  CAREER_PVP_DAILY,
  CAREER_PVP_LOSS_GOLD,
  getCareerDeckIssue,
  getCareerDeckPower,
  getCareerPvp,
  getCareerPvpEntry,
  getCareerPvpGold,
  loadCareerSave,
  type CareerSave,
} from '@/engine/career';
import { hydrateDynamicCardsFromStorage } from '@/engine/dynamicCards';
import { MTG_FORMATS_BY_ID } from '@/engine/formats';
import type { PvpInvite } from '@/engine/pvpPlay';
import { FIELD, NAME_KEY, PlayerName, useOpenRooms, waited } from './PvpLobby';

/** Finding another career to play against. The deck is always the one of the career. */
export function CareerPvpLobby({ invite, busy, error, onEnter }: { invite: PvpInvite | null; busy: boolean; error: string | null; onEnter: (payload: Record<string, unknown>) => void }) {
  const router = useRouter();
  const lobby = useOpenRooms();
  const [save, setSave] = useState<CareerSave | null>();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');

  useEffect(() => {
    hydrateDynamicCardsFromStorage();
    setSave(loadCareerSave());
    setName(localStorage.getItem(NAME_KEY) ?? '');
  }, []);

  if (save === undefined) return <p className="p-8 text-center text-base text-slate-300">Abrindo a sua carreira</p>;

  const format = save && MTG_FORMATS_BY_ID.get(save.formatId)!.shortLabel;
  const issue = save && getCareerDeckIssue(save);
  const power = save ? getCareerDeckPower(save) : 0;
  const day = save && getCareerPvp(save);
  const called = invite?.open ? invite : null;
  const careers = lobby?.rooms.filter((r) => r.careerPower !== null) ?? [];
  const rooms = careers.filter((r) => r.formatId === save?.formatId);
  const elsewhere = careers.length - rooms.length;
  const blocked = busy || !save || Boolean(issue);
  const enter = (payload: Record<string, unknown>) => {
    if (!save) return;
    localStorage.setItem(NAME_KEY, name);
    onEnter({ ...getCareerPvpEntry(save), playerName: name, ...payload });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-8">
      <button type="button" onClick={() => router.push('/career?tab=circuit')} className="inline-flex min-h-11 items-center gap-2 font-semibold text-[#f2cf84] hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Voltar para a carreira
      </button>
      <PageHero art="Fight to the Death" title="Duelos de carreira" description="Sua carreira contra a de outra pessoa. Cada um joga com o deck que montou.">
        <p className="inline-flex items-center gap-2 text-sm font-semibold text-slate-100">
          <Users className="h-4 w-4 text-[#f2cf84]" aria-hidden="true" />
          {lobby ? `${careers.length} esperando` : 'Procurando salas'}
        </p>
      </PageHero>

      {error && (
        <p role="alert" className="rounded-lg border border-rose-400/50 bg-rose-950/50 px-4 py-2.5 text-sm text-rose-100">
          {error}
        </p>
      )}
      {invite && !invite.open && <p className="rounded-lg border border-amber-300/40 bg-amber-950/40 px-4 py-2.5 text-base text-amber-100">O convite de {invite.hostName} já foi usado. Peça um novo link ou procure outro adversário.</p>}

      {called && (
        <GamePanel className="flex flex-wrap items-center justify-between gap-4 border-[#d6a954]/70 p-5">
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-extrabold text-[#fbeecb]">{called.hostName} desafiou a sua carreira</h2>
            <p className="text-base text-slate-200">
              {called.formatLabel}, uma partida. O deck de {called.hostName} tem força {called.careerPower}.
            </p>
            {save && save.formatId !== called.formatId && <p className="text-sm text-amber-200">Sua carreira é em {format}, então este duelo não é possível.</p>}
          </div>
          {save && save.formatId === called.formatId && (
            <GameButton variant="primary" size="lg" disabled={blocked} onClick={() => enter({ action: 'join', code: called.code })}>
              <Swords className="h-5 w-5" /> Aceitar o duelo
            </GameButton>
          )}
        </GamePanel>
      )}

      {!save || !day ? (
        <GamePanel className="space-y-4 p-6 text-center">
          <h2 className="font-display text-2xl font-extrabold text-[#fbeecb]">Você ainda não tem uma carreira</h2>
          <p className="text-base text-slate-200">{called ? `Comece uma em ${called.formatLabel} e volte por este mesmo link.` : 'Comece uma, receba o primeiro deck e volte para desafiar outras pessoas.'}</p>
          <div className="flex flex-wrap justify-center gap-3">
            <GameButton variant="primary" size="lg" onClick={() => router.push('/career')}>
              Começar a carreira
            </GameButton>
            <GameButton onClick={() => window.location.assign('/pvp')}>Jogar com um deck emprestado</GameButton>
          </div>
        </GamePanel>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <GamePanel className="space-y-4 p-5">
              <NamePlate aside={format}>Você</NamePlate>
              <PlayerName name={name} onChange={setName} reason="para as vitórias contarem também no placar geral." />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <PowerBadge value={power} label="força do deck" />
                <span className="text-base text-slate-200">
                  {day.wins}V {day.losses}D em duelos de carreira
                </span>
              </div>
              {issue ? (
                <p className="text-sm text-amber-200">
                  {issue}{' '}
                  <button type="button" onClick={() => router.push('/career?tab=deck')} className="min-h-9 font-semibold text-[#f2cf84] hover:underline">
                    Abrir o deck
                  </button>
                </p>
              ) : (
                <GameButton onClick={() => router.push('/career?tab=deck')}>Ajustar o deck</GameButton>
              )}
            </GamePanel>

            <GamePanel className="flex flex-col gap-4 p-5">
              <NamePlate aside={`${day.left} de ${CAREER_PVP_DAILY} hoje`}>Duelos valendo</NamePlate>
              {day.left > 0 ? (
                <ul className="space-y-1 text-[15px] leading-snug text-slate-200">
                  <li>
                    Vitória: <Gold value={getCareerPvpGold(save)} />, até <Gold value={getCareerPvpGold(save, 0, 100)} /> contra um deck mais forte
                  </li>
                  <li>
                    Derrota: <Gold value={CAREER_PVP_LOSS_GOLD} /> se a partida passar do começo
                  </li>
                  {day.booster && <li>Primeira vitória do dia: 1 booster</li>}
                  <li>Contam nas missões e no XP. A tabela da temporada é só contra os 20 adversários.</li>
                </ul>
              ) : (
                <p className="text-[15px] leading-snug text-slate-200">Os de hoje acabaram e voltam à meia-noite. Até lá, os duelos são amistosos: só entram no seu placar.</p>
              )}
              <GameButton variant="primary" size="lg" disabled={blocked} onClick={() => enter({ action: 'quick' })} className="w-full justify-center">
                <Swords className="h-5 w-5" /> Procurar adversário
              </GameButton>
              <div className="mt-auto space-y-2.5 border-t border-white/10 pt-4">
                <GameButton disabled={blocked} onClick={() => enter({ action: 'create' })} className="w-full justify-center">
                  <Users className="h-4 w-4" /> Desafiar um amigo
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
                  <GameButton disabled={blocked || code.trim().length !== 6} onClick={() => enter({ action: 'join', code: code.trim() })}>
                    <Link2 className="h-4 w-4" /> Entrar
                  </GameButton>
                </div>
              </div>
            </GamePanel>
          </div>

          <GamePanel className="p-5">
            <NamePlate>Carreiras esperando em {format}</NamePlate>
            {rooms.length === 0 ? (
              <p className="mt-3 text-base text-slate-300">{lobby ? 'Ninguém esperando agora. Procure um adversário e fique na lista, ou mande o link para um amigo.' : 'Procurando salas.'}</p>
            ) : (
              <ul className="mt-2 divide-y divide-white/10">
                {rooms.map((r) => (
                  <li key={r.code} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                    <div className="min-w-0 flex-1 basis-48">
                      <p className="truncate font-display text-lg font-bold text-white">{r.hostName}</p>
                      <p className="flex flex-wrap items-center gap-x-3 text-sm text-slate-300">
                        <PowerBadge size="sm" value={r.careerPower ?? 0} />
                        {day.left > 0 && (
                          <span>
                            vencer paga <Gold value={getCareerPvpGold(save, power, r.careerPower ?? 0)} />
                          </span>
                        )}
                        <span>{waited(r.waitingSec)}</span>
                      </p>
                    </div>
                    <GameButton disabled={blocked} onClick={() => enter({ action: 'join', code: r.code })}>
                      <Swords className="h-4 w-4" /> Desafiar
                    </GameButton>
                  </li>
                ))}
              </ul>
            )}
            {elsewhere > 0 && <p className="mt-3 text-sm text-slate-400">{elsewhere === 1 ? 'Há 1 carreira esperando em outro formato.' : `Há ${elsewhere} carreiras esperando em outros formatos.`}</p>}
          </GamePanel>
        </>
      )}
    </div>
  );
}
