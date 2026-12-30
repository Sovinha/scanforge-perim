'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/** Plain dialog shell: Escape and backdrop close it, focus starts inside. */
export function CareerDialog({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    return () => before?.focus?.();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // On the body: inside a sticky panel the page would draw over it.
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/80 sm:items-center sm:p-6" onClick={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={`modal-pop flex max-h-[88dvh] w-full flex-col rounded-t-2xl bg-panel outline-none ring-1 ring-[#f2cf84]/30 sm:rounded-2xl ${
          wide ? 'max-w-5xl' : 'max-w-xl'
        }`}
      >
        <header className="flex items-center justify-between gap-3 px-5 pb-3 pt-4">
          <h2 className="font-display text-xl font-bold text-[#fbeecb]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="min-h-0 overflow-y-auto px-5 pb-6">{children}</div>
      </div>
    </div>,
    document.body
  );
}
