'use client';

import { useState } from 'react';
import { Copy, Plus, Trash2 } from 'lucide-react';
import { CARDS_BY_ID } from '@/engine/catalog';
import {
  addCareerDeck,
  CAREER_DECK_MAX,
  CAREER_DECK_NAME_MAX,
  getCareerDeckName,
  getCareerDecks,
  getCareerDeckSlot,
  removeCareerDeck,
  renameCareerDeck,
  selectCareerDeck,
  type CareerSave,
} from '@/engine/career';
import { playSfx } from '@/engine/sfx';
import { GameButton } from '@/components/ui/GameControls';
import { CareerDialog } from './CareerDialog';

interface CareerDeckBarProps {
  save: CareerSave;
  onSave: (save: CareerSave) => void;
  notify: (message: string) => void;
}

/** The decks of the career: which one plays, its name, and making or undoing one. */
export function CareerDeckBar({ save, onSave, notify }: CareerDeckBarProps) {
  const [asking, setAsking] = useState<'NEW' | 'REMOVE' | null>(null);
  const decks = getCareerDecks(save);
  const slot = getCareerDeckSlot(save);
  const current = getCareerDeckName(save.deck, slot);
  const close = () => setAsking(null);
  const create = (copy: boolean) => {
    playSfx('QUEST_CLAIM');
    onSave(addCareerDeck(save, copy));
    close();
  };

  return (
    <section aria-label="Seus decks" className="rounded-xl bg-panel p-3 ring-1 ring-white/10">
      <div className="flex flex-wrap items-center gap-2">
        {decks.map((deck, i) => {
          const active = i === slot;
          const name = getCareerDeckName(deck, i);
          const leader = deck.commanderCardId ? CARDS_BY_ID.get(deck.commanderCardId)?.name : undefined;
          const size = deck.entries.reduce((n, e) => n + e.qty, 0) + (deck.commanderCardId ? 1 : 0);
          return (
            <button
              key={i}
              type="button"
              aria-pressed={active}
              onClick={() => {
                if (active) return;
                playSfx('CLICK');
                onSave(selectCareerDeck(save, i));
                notify(`Agora você joga com ${name}.`);
              }}
              className={`min-w-0 max-w-full flex-1 basis-[150px] rounded-lg px-3 py-2 text-left transition sm:max-w-[240px] ${
                active ? 'bg-[#f2cf84] text-[#140e04]' : 'bg-panel-2 text-slate-100 hover:bg-white/10'
              }`}
            >
              <span className="block truncate font-display text-[15px] font-bold">{name}</span>
              <span className={`block truncate text-[13px] ${active ? 'text-[#4a3710]' : 'text-slate-400'}`}>
                {active ? 'Em uso, ' : ''}
                {leader ?? `${size} cartas`}
              </span>
            </button>
          );
        })}
        {decks.length < CAREER_DECK_MAX && (
          <GameButton variant="secondary" onClick={() => setAsking('NEW')}>
            <Plus className="h-4 w-4" /> Novo deck
          </GameButton>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="flex min-w-0 flex-1 items-center gap-2 text-[13px] text-slate-300 sm:max-w-sm">
          Nome
          <input
            value={save.deck.name ?? ''}
            placeholder={current}
            maxLength={CAREER_DECK_NAME_MAX}
            onChange={(e) => onSave(renameCareerDeck(save, e.target.value))}
            className="h-10 min-w-0 flex-1 rounded-lg bg-panel-2 px-3 text-[15px] text-white ring-1 ring-white/10 outline-none placeholder:text-slate-500 focus:ring-[#f2cf84]"
          />
        </label>
        {decks.length > 1 && (
          <GameButton variant="ghost" onClick={() => setAsking('REMOVE')}>
            <Trash2 className="h-4 w-4" /> Desmontar
          </GameButton>
        )}
        <p className="text-[13px] text-slate-400 sm:ml-auto">{`${decks.length} de ${CAREER_DECK_MAX} decks. A mesma carta pode estar em vários.`}</p>
      </div>
      {asking === 'NEW' && (
        <CareerDialog title="Novo deck" onClose={close}>
          <p className="text-[15px] text-slate-200">Ele usa as cartas da sua coleção e já fica em uso. Para voltar ao outro, é só tocar nele.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <GameButton variant="primary" onClick={() => create(false)}>
              <Plus className="h-4 w-4" /> Começar vazio
            </GameButton>
            <GameButton variant="secondary" onClick={() => create(true)}>
              <Copy className="h-4 w-4" /> Copiar {current}
            </GameButton>
          </div>
        </CareerDialog>
      )}
      {asking === 'REMOVE' && (
        <CareerDialog title={`Desmontar ${current}?`} onClose={close}>
          <p className="text-[15px] text-slate-200">A lista do deck se perde, mas todas as cartas continuam na sua coleção.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <GameButton
              variant="danger"
              onClick={() => {
                playSfx('CLICK');
                onSave(removeCareerDeck(save));
                notify(`${current} foi desmontado.`);
                close();
              }}
            >
              <Trash2 className="h-4 w-4" /> Desmontar
            </GameButton>
            <GameButton variant="ghost" onClick={close}>Cancelar</GameButton>
          </div>
        </CareerDialog>
      )}
    </section>
  );
}
