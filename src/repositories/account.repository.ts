/**
 * Signed-in user's account (Prompt 15): profile, phone change, password, authenticator (TOTP), sessions,
 * preferences and activity. Secrets (OTPs, passwords, TOTP secrets) pass straight through to the API:
 * never logged, never stored; callers clear their fields after submit.
 */
import {op, opPath} from '@/api/op';
import {uploadFile} from '@/api/upload';
import type {Page} from '@/api/types';

type Sig = {signal?: AbortSignal};

export type Gender = 'FEMALE' | 'MALE' | 'OTHER' | 'UNDISCLOSED';
export interface Address {
  line1: string;
  line2?: string | null;
  city: string;
  district?: string | null;
  stateCode?: string | null;
  pinCode: string;
}
export interface AccountMe {
  id: string;
  userType: string;
  email: string | null;
  emailVerified: boolean;
  phone: string | null;
  phoneVerified: boolean;
  fullName: string;
  displayName: string | null;
  avatarUrl: string | null;
  employeeCode: string | null;
  timezone: string;
  dateOfBirth: string | null;
  gender: Gender | null;
  addresses: {current?: Address | null; permanent?: Address | null} | null;
  department: string | null;
  reportingTo: {id: string; fullName: string} | null;
  joinedAt: string | null;
  employmentType: string | null;
  status: string;
  mfaEnabled: boolean;
  mfaRequired: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  roles: {roleKey: string; roleName: string}[];
}
export interface ProfilePatch {
  fullName?: string;
  email?: string;
  avatarUrl?: string | null;
  dateOfBirth?: string | null;
  gender?: Gender | null;
  addresses?: {current: Address | null; permanent: Address | null} | null;
}
export interface Session {
  id: string;
  deviceId: string | null;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
  lastUsedAt: string;
  idleExpiresAt: string;
  absoluteExpiresAt: string;
  current: boolean;
}
export type DateFormat = 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';
export interface Preferences {
  defaultWarehouseId: string | null;
  language: string;
  timezone: string;
  dateFormat: DateFormat;
  version: number;
}
export const ACTIVITY_TYPES = ['LOGIN_OK', 'LOGIN_FAILED', 'PASSWORD_CHANGED', 'PROFILE_UPDATED', 'MFA_ENABLED', 'MFA_DISABLED', 'SESSION_REVOKED', 'PREFERENCES_UPDATED'] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];
export interface ActivityRow {
  id: string;
  at: string;
  type: ActivityType;
  device: string | null;
  browser: string | null;
  city: string | null;
  ipMasked: string | null;
}
export interface ActivityFilter {
  from?: string;
  to?: string;
  type?: ActivityType;
}

export const accountRepository = {
  me: (o: Sig = {}) => op('GET /v1/auth/me').call<AccountMe>({signal: o.signal}),
  updateMe: (body: ProfilePatch, idempotencyKey: string) => op('PATCH /v1/auth/me').call<AccountMe>({body, idempotencyKey}),
  /** Profile photo: media upload (no purpose) → HTTPS url, then PATCH avatarUrl. */
  uploadPhoto: async (file: File): Promise<string> => (await uploadFile<{url: string}>(opPath('POST /v1/upload'), file)).url,

  sendPhoneOtp: (phone: string, idempotencyKey: string) => op('POST /v1/auth/me/phone/otp').call<{sent: true; expiresIn: number; resendAfter: number}>({body: {phone}, idempotencyKey}),
  verifyPhone: (phone: string, otp: string, idempotencyKey: string) => op('POST /v1/auth/me/phone/verify').call<AccountMe>({body: {phone, otp}, idempotencyKey}),

  changePassword: (currentPassword: string, newPassword: string, idempotencyKey: string) => op('POST /v1/auth/auth/password/change').call<void>({body: {currentPassword, newPassword}, idempotencyKey}),

  enrollTotp: (idempotencyKey: string) => op('POST /v1/auth/me/mfa/totp/enroll').call<{secret: string; otpauthUrl: string}>({body: {}, idempotencyKey}),
  confirmTotp: (code: string, idempotencyKey: string) => op('POST /v1/auth/me/mfa/totp/confirm').call<{recoveryCodes: string[]}>({body: {code}, idempotencyKey}),
  disableTotp: (code: string, idempotencyKey: string) => op('DELETE /v1/auth/me/mfa/totp').call<void>({body: {code}, idempotencyKey}),

  sessions: (o: Sig = {}) => op('GET /v1/auth/me/sessions').call<Session[]>({signal: o.signal}),
  revokeSession: (id: string, idempotencyKey: string) => op('DELETE /v1/auth/me/sessions/{id}').call<void>({params: {id}, idempotencyKey}),
  logoutAll: (idempotencyKey: string) => op('POST /v1/auth/auth/logout-all').call<unknown>({body: {}, idempotencyKey}),

  preferences: (o: Sig = {}) => op('GET /v1/auth/me/preferences').call<Preferences>({signal: o.signal}),
  savePreferences: (body: Partial<Omit<Preferences, 'version'>> & {expectedVersion: number}, idempotencyKey: string) => op('PUT /v1/auth/me/preferences').call<Preferences>({body, idempotencyKey}),

  activity: (f: ActivityFilter, cursor?: string, o: Sig = {}): Promise<Page<ActivityRow>> => op('GET /v1/auth/me/activity').page<ActivityRow>({query: {...f, cursor, limit: 25}, signal: o.signal}),
  activityCsv: (f: ActivityFilter) => op('GET /v1/auth/me/activity/export.csv').file({query: {...f}}),
};

/** Mirrors the backend rule shown in the form: 3 of 4 character classes (length checked separately). */
export const passwordProblems = (pw: string) => {
  const classes = [/[A-Z]/, /[a-z]/, /\d/, /[^A-Za-z0-9]/].filter(r => r.test(pw)).length;
  return [pw.length < 12 && 'at least 12 characters', classes < 3 && '3 of: uppercase, lowercase, number, symbol'].filter(Boolean) as string[];
};
