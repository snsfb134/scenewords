import { cookies } from 'next/headers';

import { USER_SETTINGS_COOKIE, parseUserSettings, type UserSettings } from '@/lib/user-settings';

export async function getUserSettingsFromCookies(): Promise<UserSettings> {
  const cookieStore = await cookies();
  return parseUserSettings(cookieStore.get(USER_SETTINGS_COOKIE)?.value ?? null);
}

