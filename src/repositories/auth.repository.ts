/**
 * Sign-in for warehouse staff: the admin cookie session of auth-service (INTERNAL users only).
 * Password → (TOTP / recovery code) → access token in memory + refresh cookie (httpOnly).
 */
import {op} from '@/api/op';
import {session} from '@/api/session';

export interface AuthUserSummary {
  id: string;
  userType: string;
  fullName?: string | null;
  email?: string | null;
  mustChangePassword?: boolean;
  [k: string]: unknown;
}

export type LoginResult =
  | {status: 'authenticated'; tokenType: 'Bearer'; accessToken: string; expiresIn: number; user: AuthUserSummary}
  | {status: 'mfa_required'; challengeId: string; methods: ('totp' | 'sms' | 'recovery_code')[]; expiresIn: number}
  | {status: 'mfa_enrollment_required'; tokenType: 'Bearer'; accessToken: string; expiresIn: number; user: AuthUserSummary};

const keep = (r: LoginResult) => {
  if (r.status === 'authenticated') session.setToken(r.accessToken, r.expiresIn);
  return r;
};

export const authRepository = {
  /** Step 1: email / phone + password. */
  login: async (identifier: string, password: string) =>
    keep(await op('POST /v1/auth/auth/admin/session').call<LoginResult>({body: {identifier: identifier.trim(), password, platform: 'WEB'}, auth: false})),

  /** Step 2: authenticator code (6 digits) or a recovery code. */
  verifyMfa: async (challengeId: string, input: {code: string} | {recoveryCode: string}) =>
    keep(await op('POST /v1/auth/auth/admin/session/mfa').call<LoginResult>({body: {challengeId, ...input}, auth: false})),

  /** Sends a reset code to the account's email / phone (always 2xx: no account enumeration). */
  forgotPassword: (identifier: string) => op('POST /v1/auth/auth/password/forgot').call<unknown>({body: {identifier: identifier.trim()}, auth: false}),

  resetPassword: (body: {identifier: string; code: string; newPassword: string}) => op('POST /v1/auth/auth/password/reset').call<unknown>({body, auth: false}),

  /** D10: staff join only by invitation (email + the code from the invite). */
  acceptInvitation: (body: {email: string; code: string; newPassword: string}) => op('POST /v1/auth/auth/invitations/accept').call<unknown>({body, auth: false}),

  /** This device: revokes the session and clears the cookie. */
  logout: async () => {
    try {
      await op('DELETE /v1/auth/auth/admin/session').call<void>({timeoutMs: 8_000});
    } finally {
      session.clear();
    }
  },

  /** Every device of this user. */
  logoutAll: async () => {
    try {
      await op('POST /v1/auth/auth/logout-all').call<void>({timeoutMs: 8_000});
    } finally {
      session.clear();
    }
  },
};
