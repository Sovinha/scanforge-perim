import type { ManaColor } from '@/engine/types';
import { MtgManaIcon } from './MtgManaIcon';

const COLOR_HEX: Record<string, string> = {
  W: '#f7f0d4',
  U: '#9cd3f5',
  B: '#bfb5c7',
  R: '#f39c7a',
  G: '#95cda4',
  C: '#cbd5e1',
};

const COLOR_NAME: Record<string, string> = {
  W: 'branco',
  U: 'azul',
  B: 'preto',
  R: 'vermelho',
  G: 'verde',
  C: 'incolor',
};

const ICON = 'inline-block h-[1.3em] w-[1.3em] shrink-0 align-[-0.28em]';

/** Draws a single `{...}` symbol. Sizes follow the surrounding font size. */
export function ManaSymbol({ symbol }: { symbol: string }) {
  const s = symbol.toUpperCase();

  if (s in COLOR_HEX) {
    return <MtgManaIcon color={s as ManaColor} size="text" />;
  }

  if (s === 'T' || s === 'Q') {
    return (
      <svg viewBox="0 0 24 24" className={ICON} role="img" aria-label={s === 'T' ? 'Virar' : 'Desvirar'}>
        <circle cx="12" cy="12" r="11" fill="#d9d4cc" stroke="#1b1a18" strokeWidth="1.5" />
        <g transform={s === 'Q' ? 'rotate(180 12 12)' : undefined}>
          <path
            d="M6.2 13.6 A6.2 6.2 0 0 1 16.4 8.9"
            fill="none"
            stroke="#1b1a18"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path d="M18.9 12.2 L12.9 11.2 L17.6 5.9 Z" fill="#1b1a18" />
          <path d="M6.2 13.4 L6.8 17.4" stroke="#1b1a18" strokeWidth="2.6" strokeLinecap="round" />
        </g>
      </svg>
    );
  }

  if (s === 'ANY') {
    const slices = ['W', 'U', 'B', 'R', 'G'];
    return (
      <svg viewBox="0 0 24 24" className={ICON} role="img" aria-label="Mana de qualquer cor">
        {slices.map((c, i) => {
          const point = (k: number) => {
            const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
            return `${(12 + 11 * Math.cos(a)).toFixed(2)} ${(12 + 11 * Math.sin(a)).toFixed(2)}`;
          };
          return (
            <path key={c} d={`M12 12 L${point(i)} A11 11 0 0 1 ${point(i + 1)} Z`} fill={COLOR_HEX[c]} />
          );
        })}
        <circle cx="12" cy="12" r="11" fill="none" stroke="#1b1a18" strokeWidth="1.5" />
      </svg>
    );
  }

  const parts = s.split('/');
  if (parts.length === 2 && parts.some((p) => p in COLOR_HEX)) {
    const phyrexian = parts[1] === 'P';
    const left = COLOR_HEX[parts[0]] ?? COLOR_HEX.C;
    const right = phyrexian ? left : (COLOR_HEX[parts[1]] ?? COLOR_HEX.C);
    const label = parts
      .map((p) => (p === 'P' ? '2 de vida' : `mana ${COLOR_NAME[p] ?? p}`))
      .join(' ou ');
    return (
      <svg viewBox="0 0 24 24" className={ICON} role="img" aria-label={label}>
        <path d="M4.2 19.8 A11 11 0 0 1 19.8 4.2 Z" fill={left} />
        <path d="M19.8 4.2 A11 11 0 0 1 4.2 19.8 Z" fill={right} />
        <circle cx="12" cy="12" r="11" fill="none" stroke="#1b1a18" strokeWidth="1.5" />
        <text x="12" y="16" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#1b1a18">
          {phyrexian ? 'Φ' : parts.join('')}
        </text>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" className={ICON} role="img" aria-label={`Mana genérico ${s}`}>
      <circle cx="12" cy="12" r="11" fill="#cbc5be" stroke="#1b1a18" strokeWidth="1.5" />
      <text
        x="12"
        y="17.2"
        textAnchor="middle"
        fontSize={s.length > 1 ? 11 : 15}
        fontWeight="800"
        fill="#1b1a18"
      >
        {s}
      </text>
    </svg>
  );
}

/** Text with every `{G}`, `{T}`, `{2}`, `{W/U}`... drawn as its official symbol. */
export function ManaText({ text }: { text: string }) {
  if (!text.includes('{')) return <>{text}</>;
  return (
    <>
      {text.split(/(\{[^}]+\})/).map((part, i) =>
        /^\{[^}]+\}$/.test(part) ? <ManaSymbol key={i} symbol={part.slice(1, -1)} /> : part
      )}
    </>
  );
}
