/** Only same-site paths are followed after sign-in (no open redirect). */
export const safeNext = (next: string | null | undefined) => (next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/login') ? next : '/dashboard');

/** /login?next=<current path + query> */
export const loginUrl = (returnTo?: string) => (returnTo && returnTo !== '/' ? `/login?next=${encodeURIComponent(returnTo)}` : '/login');

/** Password rule shown in forms (the backend policy decides). */
export const PASSWORD_HINT = 'At least 12 characters, with 3 of: lowercase, uppercase, digit, symbol. Must not contain your email or phone.';

/** Client-side pre-check mirroring the backend policy (the backend has the final word). */
export function passwordProblem(p: string): string | undefined {
  if (p.length < 12) return 'Use at least 12 characters.';
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter(re => re.test(p)).length;
  if (classes < 3) return 'Use 3 of: lowercase, uppercase, digit, symbol.';
  return undefined;
}
