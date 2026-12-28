import { CAREER_HARDNESS } from '@/engine/career/careerCalendar';
import type { CareerHardness } from '@/engine/career/careerTypes';
import { playSfx } from '@/engine/sfx';

export function HardnessPicker({ value, onChange, narrow = false }: { value: CareerHardness; onChange: (next: CareerHardness) => void; narrow?: boolean }) {
  return (
    <div className={`grid gap-3 sm:grid-cols-2 ${narrow ? '' : 'lg:grid-cols-4'}`}>
      {CAREER_HARDNESS.map((level) => (
        <button
          key={level.id}
          type="button"
          aria-pressed={level.id === value}
          onClick={() => {
            playSfx('CLICK');
            onChange(level.id);
          }}
          className={`rounded-xl p-4 text-left transition ${
            level.id === value ? 'bg-[#2a2112] outline outline-2 outline-[#f2cf84]' : 'bg-[#171c27] ring-1 ring-white/10 hover:ring-white/30'
          }`}
        >
          <span className="font-display text-base font-bold text-white">{level.label}</span>
          <span className="mt-1 block text-[13px] leading-snug text-slate-300">{level.description}</span>
        </button>
      ))}
    </div>
  );
}
