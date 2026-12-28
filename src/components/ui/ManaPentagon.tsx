import type { ReactNode } from 'react';

/** The five colours in the order of the colour wheel, clockwise from white. */
const WHEEL = [
  ['#f7f0d4', 50, 15],
  ['#7cc4ee', 84, 40],
  ['#8d7f99', 71, 80],
  ['#ee7a52', 29, 80],
  ['#6fbd86', 16, 40],
] as const;

/** Site mark, and the symbol of areas that belong to no single colour. */
export function ManaPentagon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={`shrink-0 ${className}`} aria-hidden="true">
      <circle cx="50" cy="50" r="48" fill="#1a1209" stroke="#c99a45" strokeWidth="4" />
      <path d="M50 15 71 80 16 40H84L29 80Z" fill="none" stroke="#c99a45" strokeWidth="2.5" opacity="0.75" />
      {WHEEL.map(([fill, cx, cy]) => (
        <circle key={fill} cx={cx} cy={cy} r="12.5" fill={fill} stroke="#1a1209" strokeWidth="3" />
      ))}
    </svg>
  );
}

/** Name bar of a card: pale stone with dark ink, details on the right where the mana cost goes. */
export function NamePlate({ children, aside, className = '' }: { children: ReactNode; aside?: ReactNode; className?: string }) {
  return (
    <div className={`mtg-plate ${className}`}>
      <h2 className="font-display text-lg font-bold leading-tight">{children}</h2>
      {aside && <div className="mtg-plate-aside text-[13px]">{aside}</div>}
    </div>
  );
}
