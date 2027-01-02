import { memo } from 'react';
import type { SiteMana } from './manaTheme';

/** Where each mote starts, how far it drifts and how long it takes. Few on purpose: each one is a small layer. */
const SPOTS = [
  ['8%', '78%', 26, 17, 0],
  ['24%', '92%', -20, 21, -6],
  ['41%', '70%', 18, 19, -12],
  ['58%', '88%', -26, 23, -3],
  ['73%', '64%', 22, 18, -9],
  ['90%', '82%', -16, 20, -15],
] as const;

/**
 * Air of a place in the colour of its mana: light, drops, smoke, embers or leaves crossing slowly.
 * Only transform and opacity move, so the browser never repaints because of it.
 */
export const ManaAmbient = memo(function ManaAmbient({ mana, count = SPOTS.length, className = '' }: { mana: SiteMana; count?: number; className?: string }) {
  return (
    <div aria-hidden="true" data-fx={mana} className={`mana-ambient [contain:layout_style_paint] ${className}`}>
      {SPOTS.slice(0, count).map(([left, top, drift, seconds, start]) => (
        <span
          key={left}
          className="fx-mote"
          data-fx={mana}
          style={{ left, top, '--drift': `${drift}px`, animationDuration: `${seconds}s`, animationDelay: `${start}s` } as React.CSSProperties}
        />
      ))}
    </div>
  );
});
