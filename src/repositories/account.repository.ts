/** Signed-in user's account: profile, security (password / 2FA / sessions), notifications, preferences and activity log. */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/account.mock';
import {clone, get, mock, mockDb, post, wait} from './http';

const BASE = '/account';
const {db, save} = mockDb('account.v2', () => ({
  profile: clone(M.MOCK_PROFILE),
  security: clone(M.MOCK_SECURITY),
  notifications: clone(M.MOCK_NOTIFICATIONS),
  preferences: clone(M.MOCK_PREFERENCES),
  activity: clone(M.MOCK_ACTIVITY),
  seq: 100,
}));

const log = (type: M.ActivityType, action: string) => {
  db.activity.unshift({id: `a${++db.seq}`, at: new Date().toISOString(), type, action, device: 'Chrome on Windows 11', ip: '103.21.58.14', status: 'Success'});
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+?\d[\d\s-]{9,15}$/;
/** Server-side rules (mirrored in the change-password form). */
export const passwordProblems = (pw: string) => [pw.length < 8 && 'at least 8 characters', !/[A-Z]/.test(pw) && 'an uppercase letter', !/[a-z]/.test(pw) && 'a lowercase letter', !/\d/.test(pw) && 'a number'].filter(Boolean) as string[];

export type ProfileData = {profile: M.Profile; options: typeof M.PROFILE_OPTIONS};
export type PreferencesData = {prefs: M.Preferences; options: typeof M.PREFERENCE_OPTIONS};

export const accountRepository = {
  profile: (): Promise<ProfileData> => (isMockMode() ? mock({profile: db.profile, options: M.PROFILE_OPTIONS}) : get<ProfileData>(`${BASE}/profile`)),
  updateProfile: async (p: M.Profile): Promise<M.Profile> => {
    if (!isMockMode()) return post<M.Profile>(`${BASE}/profile`, p, 'PUT');
    await wait(500);
    if (!p.name.trim() || !p.designation || !p.primaryWarehouse) throw new Error('Fill in all required fields.');
    if (!EMAIL.test(p.email.trim())) throw new Error('Enter a valid email address.');
    if (!PHONE.test(p.phone.trim())) throw new Error('Enter a valid phone number.');
    db.profile = {...clone(p), employeeId: db.profile.employeeId, status: db.profile.status};
    log('Profile', 'Updated profile details');
    save();
    return clone(db.profile);
  },

  security: (): Promise<M.SecurityInfo> => (isMockMode() ? mock(db.security) : get(`${BASE}/security`)),
  /** Only the change timestamp is kept in the mock — the password itself is never stored. */
  changePassword: async (current: string, next: string): Promise<{passwordChangedAt: string}> => {
    if (!isMockMode()) return post(`${BASE}/password`, {current, next});
    await wait(700);
    if (!current) throw new Error('Enter your current password.');
    const bad = passwordProblems(next);
    if (bad.length) throw new Error(`New password needs ${bad.join(', ')}.`);
    if (next === current) throw new Error('New password must be different from the current one.');
    db.security.passwordChangedAt = new Date().toISOString();
    log('Security', 'Password changed');
    save();
    return {passwordChangedAt: db.security.passwordChangedAt};
  },
  updateTwoFactor: async (patch: {twoFactor?: boolean; method?: string}): Promise<M.SecurityInfo> => {
    if (!isMockMode()) return post(`${BASE}/2fa`, patch, 'PUT');
    await wait(350);
    Object.assign(db.security, patch);
    log('Security', patch.method ? `2FA method set to ${patch.method}` : `Two-factor authentication ${patch.twoFactor ? 'enabled' : 'disabled'}`);
    save();
    return clone(db.security);
  },
  signOutSession: async (id: string | 'others'): Promise<M.SecurityInfo> => {
    if (!isMockMode()) return post(`${BASE}/sessions/${id}`, {}, 'DELETE');
    await wait(400);
    db.security.sessions = db.security.sessions.filter(s => s.current || (id !== 'others' && s.id !== id));
    log('Login', id === 'others' ? 'Signed out of all other sessions' : 'Signed out a session');
    save();
    return clone(db.security);
  },

  notifications: (): Promise<M.NotifSettings> => (isMockMode() ? mock(db.notifications) : get(`${BASE}/notifications`)),
  saveNotifications: async (d: M.NotifSettings): Promise<M.NotifSettings> => {
    if (!isMockMode()) return post(`${BASE}/notifications`, d, 'PUT');
    await wait(450);
    if (!Object.values(d.channels).some(Boolean)) throw new Error('Keep at least one delivery channel on.');
    db.notifications = clone(d);
    log('Profile', 'Updated notification settings');
    save();
    return clone(db.notifications);
  },

  preferences: (): Promise<PreferencesData> => (isMockMode() ? mock({prefs: db.preferences, options: M.PREFERENCE_OPTIONS}) : get(`${BASE}/preferences`)),
  savePreferences: async (p: M.Preferences): Promise<M.Preferences> => {
    if (!isMockMode()) return post(`${BASE}/preferences`, p, 'PUT');
    await wait(450);
    if (!p.warehouse) throw new Error('Select a default warehouse.');
    db.preferences = clone(p);
    log('Profile', 'Updated preferences');
    save();
    return clone(db.preferences);
  },

  activity: (): Promise<M.Activity[]> => (isMockMode() ? mock(db.activity) : get(`${BASE}/activity`)),
};
