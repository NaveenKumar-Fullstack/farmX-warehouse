'use client';
import {usePathname, useRouter} from 'next/navigation';
import {useEffect, useState} from 'react';
import {useAuth} from '@/store';
import {Sidebar} from './Sidebar';
import {Topbar} from './Topbar';

/** Signed-in shell: sidebar + top bar. Unauthenticated visitors are sent to /login. */
export function PanelShell({children}: {children: React.ReactNode}) {
  const [menu, setMenu] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuth(s => s.user);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    // Wait for the persisted auth store to load from localStorage.
    const done = () => setChecked(true);
    if (useAuth.persist.hasHydrated()) done();
    return useAuth.persist.onFinishHydration(done);
  }, []);
  useEffect(() => {
    if (checked && !user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [checked, user, router, pathname]);
  useEffect(() => setMenu(false), [pathname]);

  if (!checked || !user) {
    return <div className="grid min-h-screen place-items-center text-[0.9rem] text-ink-3">Loading workspace…</div>;
  }
  return (
    <div className="flex min-h-screen">
      <Sidebar mobileOpen={menu} onClose={() => setMenu(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenu={() => setMenu(true)} />
        <main id="main" className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
