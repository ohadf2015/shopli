import Head from 'next/head';
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';

const PAGES = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/signups', label: 'Sign-ups' },
  { href: '/admin/earnings', label: 'Earnings' },
  { href: '/admin/trends', label: 'Trends' },
  { href: '/admin/ranking', label: 'Ranking' },
  { href: '/admin/picks', label: 'Next picks' },
  { href: '/admin/aliexpress-calls', label: 'AliExpress calls' },
  { href: '/admin/import', label: 'Import' },
];

export const CARD = 'min-w-0 bg-white rounded-xl border border-[#141414] p-5';
const BUTTON = 'min-h-[44px] px-4 rounded-lg bg-[#141414] text-white text-sm font-semibold disabled:opacity-50';

/** Reads one admin endpoint with the signed-in cookie. */
export function useAdminData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(path);
      const body = await res.json().catch(() => ({}));
      if (res.status === 401) throw new Error('Your session has ended. Reload the page to sign in again.');
      if (!res.ok) throw new Error(body.error || `Request failed (${res.status}).`);
      setData(body);
    } catch (e: any) {
      setError(e?.message || 'Could not load this.');
    } finally {
      setLoading(false);
    }
  }, [path]);
  useEffect(() => { reload(); }, [reload]);
  return { data, error, loading, reload };
}

/** What stands in for a page's numbers while they load or when they failed. Older numbers stay on screen under an error. */
export function LoadState({ error, loading, hasData, reload }: { error: string | null; loading: boolean; hasData: boolean; reload: () => void }) {
  if (error) {
    return (
      <p role="alert" className="mt-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">
        {error}{hasData ? ' The numbers below are from before.' : ''}{' '}
        <button className="underline font-semibold" onClick={reload} disabled={loading}>Try again</button>
      </p>
    );
  }
  return loading && !hasData ? <p role="status" className="mt-4 text-sm text-gray-600">Loading</p> : null;
}

const INPUT = 'mt-1 w-full min-h-[44px] border border-gray-400 rounded-lg px-3 text-base';

function SignIn({ down }: { down?: boolean }) {
  const [token, setToken] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [error, setError] = useState<string | null>(down ? 'Could not check whether you are signed in. Reload the page.' : null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(codeSent ? { code } : { token }) });
      const body = await res.json().catch(() => ({}));
      if (body.signedIn) return window.location.reload();
      if (body.codeSent) {
        setToken('');
        setCodeSent(true);
      } else {
        setError(body.error === 'slow down' ? 'Too many tries. Wait half a minute and try again.' : body.error || `Sign-in failed (${res.status}).`);
      }
    } catch {
      setError('Could not reach the site. Check your connection and try again.');
    }
    setBusy(false);
  };
  const shared = { autoFocus: true, required: true, 'aria-describedby': error ? 'sign-in-error' : undefined, className: INPUT };
  return (
    <main className="max-w-sm mx-auto px-5 pt-24">
      <form onSubmit={submit} className={CARD}>
        <h1 className="text-xl font-extrabold">Shopli admin</h1>
        {codeSent ? (
          <>
            <p role="status" className="mt-2 text-sm text-gray-600">A code is on its way to the owner&apos;s inbox. It works for 10 minutes.</p>
            <label htmlFor="admin-code" className="mt-4 block text-sm font-medium">Code from the email</label>
            <input key="code" id="admin-code" inputMode="numeric" autoComplete="one-time-code" maxLength={12} value={code} onChange={(e) => setCode(e.target.value)} {...shared} />
          </>
        ) : (
          <>
            <label htmlFor="admin-token" className="mt-4 block text-sm font-medium">Admin token</label>
            <input key="token" id="admin-token" type="password" autoComplete="current-password" value={token} onChange={(e) => setToken(e.target.value)} {...shared} />
          </>
        )}
        {error && <p id="sign-in-error" role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
        <button type="submit" disabled={busy || !(codeSent ? code : token)} className={`mt-4 w-full ${BUTTON}`}>{busy ? 'Checking' : codeSent ? 'Sign in' : 'Email me a code'}</button>
        {codeSent && <button type="button" onClick={() => { setCodeSent(false); setCode(''); setError(null); }} className="mt-2 min-h-[44px] text-sm underline">Start again</button>}
      </form>
    </main>
  );
}

function SignOut() {
  const [failed, setFailed] = useState(false);
  const signOut = async () => {
    const ok = await fetch('/api/admin/logout', { method: 'POST' }).then((r) => r.ok || r.status === 401, () => false);
    if (ok) window.location.assign('/admin');
    else setFailed(true);
  };
  return <button onClick={signOut} className="min-h-[44px] text-sm underline whitespace-nowrap">{failed ? 'Still signed in. Try again' : 'Sign out everywhere'}</button>;
}

/** Plain links between pages on purpose: a full load keeps the public site's trackers out of the admin. */
export default function AdminShell({ signedIn, down, current, title, children }: { signedIn: boolean; down?: boolean; current: string; title: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#FFF4E4] gr-no-record rr-mask" data-gr-no-capture="" style={{ fontFamily: 'system-ui, -apple-system, sans-serif', color: '#1e293b' }}>
      <Head>
        <title>{signedIn ? `${title} | Shopli admin` : 'Shopli admin'}</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      {!signedIn ? <SignIn down={down} /> : (
        <>
          <header className="bg-white border-b border-[#141414]">
            <div className="max-w-5xl mx-auto px-5 pt-2 flex items-center justify-between gap-4">
              <a href="/" className="text-lg font-bold">Shopli</a>
              <SignOut />
            </div>
            <nav aria-label="Admin" className="relative max-w-5xl mx-auto px-5 overflow-x-auto">
              <ul className="flex gap-5">
                {PAGES.map((p) => (
                  <li key={p.href}>
                    <a href={p.href} aria-current={p.href === current ? 'page' : undefined} className={`flex items-center min-h-[44px] text-sm whitespace-nowrap border-b-2 ${p.href === current ? 'border-[#141414] font-semibold' : 'border-transparent text-gray-600 hover:text-[#141414]'}`}>{p.label}</a>
                  </li>
                ))}
              </ul>
            </nav>
          </header>
          <main className="max-w-5xl mx-auto px-5 py-8">
            <h1 className="text-2xl font-extrabold">{title}</h1>
            {children}
          </main>
        </>
      )}
    </div>
  );
}
