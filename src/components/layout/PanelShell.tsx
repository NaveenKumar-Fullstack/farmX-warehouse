'use client';
import {usePathname, useRouter} from 'next/navigation';
import {useEffect, useState} from 'react';
import {useAuth, useShell} from '@/store';
import {Sidebar} from './Sidebar';
import {Topbar} from './Topbar';

const OWN_BAR = ['/dashboard/shipments', '/dashboard/smart', '/inbound/dashboard'];
/** Figma draws the shipment dashboard edge to edge; its top nav opens the sidebar as a drawer. */
const FULL_WIDTH = ['/dashboard/shipments'];

/** Signed-in shell: sidebar + top bar. Unauthenticated visitors are sent to /login. */
export function PanelShell({children}: {children: React.ReactNode}) {
  const {menu, setMenu} = useShell();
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
  useEffect(() => setMenu(false), [pathname, setMenu]);

  if (!checked || !user) {
    // Skeleton of the shell (not a blank page) while the saved session loads.
    return (
      <div className="flex min-h-screen" aria-busy="true" aria-label="Loading workspace">
        <div className="hidden w-[236px] shrink-0 border-r border-side-line bg-side p-4 lg:block">
          <div className="skeleton h-10 w-32 rounded-xl" />
          <div className="mt-8 space-y-3">
            {Array.from({length: 12}, (_, i) => (
              <div key={i} className="skeleton h-7 rounded-lg" />
            ))}
          </div>
        </div>
        <div className="flex-1 space-y-5 px-4 py-5 sm:px-6 lg:px-8">
          <div className="skeleton h-14 rounded-2xl" />
          <div className="skeleton h-12 w-80 max-w-full rounded-xl" />
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-5">
            {Array.from({length: 5}, (_, i) => (
              <div key={i} className="skeleton h-28 rounded-2xl" />
            ))}
          </div>
          <div className="skeleton h-72 rounded-2xl" />
        </div>
      </div>
    );
  }
  return (
    <div className="flex min-h-screen">
      <Sidebar mobileOpen={menu} onClose={() => setMenu(false)} desktopHidden={FULL_WIDTH.includes(pathname)} />
      <div className="flex min-w-0 flex-1 flex-col">
        {/* The top-nav dashboard variants draw their own bar (Figma). */}
        {OWN_BAR.includes(pathname) ? null : <Topbar onMenu={() => setMenu(true)} />}
        <main id="main" className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
