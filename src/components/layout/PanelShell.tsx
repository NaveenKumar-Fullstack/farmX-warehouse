'use client';
import {usePathname, useRouter} from 'next/navigation';
import {useEffect} from 'react';
import {ApiErrorState, PermissionDenied} from '@/components/ui/ApiStates';
import {Button} from '@/components/ui/primitives';
import {loginUrl} from '@/lib/auth';
import {authRepository} from '@/repositories/auth.repository';
import {useShell} from '@/store';
import {useShellStore} from '@/store/shell';
import {Sidebar} from './Sidebar';
import {Topbar} from './Topbar';

const OWN_BAR = ['/dashboard/shipments', '/dashboard/smart', '/inbound/dashboard'];
/** Figma draws the shipment dashboard edge to edge; its top nav opens the sidebar as a drawer. */
const FULL_WIDTH = ['/dashboard/shipments'];

/**
 * Signed-in shell + auth guard: refreshes the session (httpOnly cookie) and loads /v1/wms/me.
 * No session, or a 401 after a failed refresh at any time → /login?next=<this page>.
 */
export function PanelShell({children}: {children: React.ReactNode}) {
  const {menu, setMenu} = useShell();
  const pathname = usePathname();
  const router = useRouter();
  const status = useShellStore(s => s.status);
  const error = useShellStore(s => s.error);
  const load = useShellStore(s => s.load);

  useEffect(() => {
    if (status === 'idle') void load();
  }, [status, load]);
  useEffect(() => {
    if (status === 'signed-out') router.replace(loginUrl(window.location.pathname + window.location.search));
  }, [status, router]);
  useEffect(() => setMenu(false), [pathname, setMenu]);

  if (status === 'forbidden' || status === 'error') {
    return (
      <div className="mx-auto grid min-h-screen max-w-lg place-items-center px-4">
        <div className="w-full">
          {status === 'forbidden' ? (
            <PermissionDenied message="Your account has no warehouse access yet (staff with a warehouse role only)." />
          ) : (
            <ApiErrorState error={error} title="Couldn’t open the warehouse panel" onRetry={() => void load()} />
          )}
          <div className="mt-4 text-center">
            <Button variant="ghost" onClick={() => void authRepository.logout().catch(() => undefined)}>
              Sign out
            </Button>
          </div>
        </div>
      </div>
    );
  }
  if (status !== 'ready') {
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
