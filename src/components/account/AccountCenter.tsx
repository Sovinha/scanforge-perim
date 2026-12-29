'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Check, Copy, Eye, EyeOff, X } from 'lucide-react';
import { GameButton } from '@/components/ui/GameControls';
import type { SaveSummary } from '@/engine/cloudStore';
import { continueAfterCode, RELOAD_KEY, useAccount, type AccountView } from '@/store/useAccount';

const SAVE_EVERY_MS = 20_000;

export const SYNC_TEXT = {
  LOADING: 'Verificando a conta',
  OUT: 'Sem conta: o progresso fica só neste aparelho',
  SAVED: 'Progresso salvo na conta',
  SAVING: 'Salvando',
  OFFLINE: 'Sem conexão: vamos tentar de novo',
  CONFLICT: 'Escolha qual progresso manter',
  TOO_BIG: 'O progresso passou do tamanho que a conta guarda',
} as const;

const FIELD = 'h-12 w-full rounded-lg border border-white/20 bg-black/50 px-3.5 text-base text-white placeholder:text-slate-400 focus:border-[#d6a954] focus:outline-none';
const LINK = 'min-h-11 text-sm font-semibold text-[#f2cf84] underline-offset-4 hover:underline';

const TITLE: Record<AccountView, string> = {
  login: 'Entrar na conta',
  register: 'Criar conta',
  recover: 'Recuperar conta',
  password: 'Trocar senha',
  code: 'Guarde este código',
  conflict: 'Qual progresso você quer manter?',
  account: 'Sua conta',
};

function Password({ label, value, onChange, fresh }: { label: string; value: string; onChange: (v: string) => void; fresh?: boolean }) {
  const [shown, setShown] = useState(false);
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold text-slate-200">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={shown ? 'text' : 'password'}
          required
          minLength={fresh ? 8 : undefined}
          maxLength={64}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={fresh ? 'new-password' : 'current-password'}
          placeholder={fresh ? 'Pelo menos 8 caracteres' : undefined}
          className={`${FIELD} pr-12`}
        />
        <button type="button" onClick={() => setShown(!shown)} aria-label={shown ? 'Esconder senha' : 'Mostrar senha'} className="absolute right-0 top-0 flex h-12 w-12 items-center justify-center text-slate-300 hover:text-white">
          {shown ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        </button>
      </div>
    </div>
  );
}

function AuthForm({ view }: { view: 'login' | 'register' | 'recover' | 'password' }) {
  const submit = useAccount((s) => s.submit);
  const open = useAccount((s) => s.open);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nameId = useId();
  const codeId = useId();

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const problem = await (view === 'password'
      ? submit('change-password', { password, newPassword })
      : view === 'recover'
        ? submit('recover', { username, code, newPassword })
        : submit(view, { username, password }));
    setBusy(false);
    setError(problem);
  };

  return (
    <form onSubmit={send} className="space-y-3.5">
      {view === 'register' && (
        <p className="text-sm text-slate-300">Sua coleção, decks, carreira e torre passam a ser salvos sozinhos, e você continua de onde parou em qualquer aparelho.</p>
      )}
      {view === 'recover' && <p className="text-sm text-slate-300">Use o código que apareceu quando você criou a conta.</p>}
      {view !== 'password' && (
        <div>
          <label htmlFor={nameId} className="mb-1 block text-sm font-semibold text-slate-200">
            Nome de jogador
          </label>
          <input
            id={nameId}
            required
            minLength={3}
            maxLength={20}
            pattern="[A-Za-z0-9_\-]+"
            title="Letras sem acento, números, _ ou -"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            className={FIELD}
          />
        </div>
      )}
      {view === 'recover' && (
        <div>
          <label htmlFor={codeId} className="mb-1 block text-sm font-semibold text-slate-200">
            Código de recuperação
          </label>
          <input id={codeId} required value={code} onChange={(e) => setCode(e.target.value)} placeholder="XXXX-XXXX-XXXX-XXXX" autoComplete="off" autoCapitalize="characters" className={`${FIELD} uppercase`} />
        </div>
      )}
      {view !== 'recover' && <Password label={view === 'password' ? 'Senha atual' : 'Senha'} value={password} onChange={setPassword} fresh={view === 'register'} />}
      {(view === 'recover' || view === 'password') && <Password label="Senha nova" value={newPassword} onChange={setNewPassword} fresh />}
      {error && (
        <p role="alert" className="rounded-lg border border-rose-400/50 bg-rose-950/50 px-3 py-2 text-sm text-rose-100">
          {error}
        </p>
      )}
      <GameButton type="submit" variant="primary" disabled={busy} className="w-full justify-center">
        {busy ? 'Aguarde' : view === 'login' ? 'Entrar' : view === 'register' ? 'Criar conta' : 'Salvar senha nova'}
      </GameButton>
      <div className="flex flex-wrap justify-between gap-x-4">
        {view === 'login' && (
          <>
            <button type="button" className={LINK} onClick={() => open('register')}>
              Criar uma conta
            </button>
            <button type="button" className={LINK} onClick={() => open('recover')}>
              Esqueci a senha
            </button>
          </>
        )}
        {(view === 'register' || view === 'recover') && (
          <button type="button" className={LINK} onClick={() => open('login')}>
            Já tenho conta e senha
          </button>
        )}
      </div>
    </form>
  );
}

function RecoveryCode() {
  const code = useAccount((s) => s.recoveryCode) ?? '';
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-200">Ele é a única forma de voltar para a conta se você esquecer a senha. Não aparece de novo.</p>
      <p className="select-all rounded-lg border border-[#d6a954]/60 bg-black/50 px-2 py-4 text-center font-mono text-lg font-bold tracking-wide text-[#f5d58d]">{code}</p>
      <GameButton
        variant="secondary"
        className="w-full justify-center"
        onClick={() => {
          void navigator.clipboard?.writeText(code).then(() => setCopied(true));
        }}
      >
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? 'Copiado' : 'Copiar código'}
      </GameButton>
      <GameButton variant="primary" className="w-full justify-center" onClick={() => void continueAfterCode()}>
        Já guardei
      </GameButton>
    </div>
  );
}

function SummaryCard({ title, when, sum, action, onPick }: { title: string; when?: number; sum: SaveSummary; action: string; onPick: () => void }) {
  const rows: Array<[string, string]> = [
    ['Nível', String(sum.level)],
    ['Vitórias', String(sum.wins)],
    ['Gold', sum.gold.toLocaleString('pt-BR')],
    ['Decks criados', String(sum.decks)],
    ['Carreira', sum.careerSeason > 0 ? `Temporada ${sum.careerSeason}, ${sum.careerWins} ${sum.careerWins === 1 ? 'vitória' : 'vitórias'}` : 'Não começou'],
  ];
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-white/15 bg-black/35 p-4">
      <div>
        <h3 className="font-display text-lg font-bold text-white">{title}</h3>
        <p className="text-sm text-slate-300">{when ? `Salvo em ${new Date(when).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : 'Como está agora'}</p>
      </div>
      <dl className="flex-1 space-y-1 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3">
            <dt className="text-slate-300">{k}</dt>
            <dd className="text-right font-semibold tabular-nums text-white">{v}</dd>
          </div>
        ))}
      </dl>
      <GameButton variant="secondary" className="w-full justify-center" onClick={onPick}>
        {action}
      </GameButton>
    </section>
  );
}

function Conflict() {
  const conflict = useAccount((s) => s.conflict);
  const resolve = useAccount((s) => s.resolve);
  if (!conflict) return null;
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-200">Este aparelho e a sua conta têm progressos diferentes. O que você não escolher será substituído.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <SummaryCard title="Neste aparelho" sum={conflict.here} action="Manter este" onPick={() => void resolve('HERE')} />
        <SummaryCard title="Na conta" when={conflict.account.savedAt} sum={conflict.account.summary} action="Usar o da conta" onPick={() => void resolve('ACCOUNT')} />
      </div>
    </div>
  );
}

function AccountHome() {
  const { user, status, sync, logout, open } = useAccount();
  if (!user) return null;
  return (
    <div className="space-y-4">
      <div>
        <p className="font-display text-xl font-bold text-white">{user.displayName}</p>
        <p className="text-sm text-slate-300">
          {SYNC_TEXT[status]}
          {status === 'SAVED' && user.save ? ` em ${new Date(user.save.savedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : ''}.
        </p>
      </div>
      <GameButton variant="primary" className="w-full justify-center" disabled={status === 'SAVING'} onClick={() => void sync()}>
        Salvar agora
      </GameButton>
      <div className="grid grid-cols-2 gap-2">
        <GameButton variant="secondary" className="justify-center" onClick={() => open('password')}>
          Trocar senha
        </GameButton>
        <GameButton variant="ghost" className="justify-center" onClick={() => void logout()}>
          Sair
        </GameButton>
      </div>
    </div>
  );
}

/** Lives in the layout: keeps the save up to date and shows every account window. */
export function AccountCenter() {
  const view = useAccount((s) => s.view);
  const start = useAccount((s) => s.start);
  const sync = useAccount((s) => s.sync);
  const close = useAccount((s) => s.close);
  const box = useRef<HTMLDivElement>(null);
  // The code is shown only once: it closes by saying it was kept.
  const mustAnswer = view === 'code';

  useEffect(() => {
    void start();
    const timer = window.setInterval(() => document.visibilityState === 'visible' && void sync(), SAVE_EVERY_MS);
    const onHide = () => document.visibilityState === 'hidden' && void sync(true);
    const onOtherTab = (e: StorageEvent) => e.key === RELOAD_KEY && window.location.reload();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('storage', onOtherTab);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('storage', onOtherTab);
    };
  }, [start, sync]);

  useEffect(() => {
    if (!view) return;
    const back = document.activeElement as HTMLElement | null;
    (box.current?.querySelector<HTMLElement>('input') ?? box.current)?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !mustAnswer && close();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      back?.focus?.();
    };
  }, [view, mustAnswer, close]);

  if (!view) return null;
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-3" onClick={() => !mustAnswer && close()}>
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={TITLE[view]}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={`max-h-[94dvh] w-full overflow-y-auto rounded-2xl border border-[#c99a45]/70 bg-panel p-5 shadow-[0_24px_65px_rgba(0,0,0,0.9)] outline-none ${view === 'conflict' ? 'max-w-2xl' : 'max-w-md'}`}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="font-display text-2xl font-extrabold leading-tight text-[#fbeecb]">{TITLE[view]}</h2>
          {!mustAnswer && (
            <button type="button" onClick={close} aria-label="Fechar" className="-mr-2 -mt-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white">
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
        {view === 'code' ? <RecoveryCode /> : view === 'conflict' ? <Conflict /> : view === 'account' ? <AccountHome /> : <AuthForm key={view} view={view} />}
      </div>
    </div>
  );
}
