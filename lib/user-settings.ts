export const USER_SETTINGS_COOKIE = 'scenewords_user_settings';

export type UserSettings = {
  displayName: string;
  quizTimerSeconds: number;
  reviewAutoOpen: boolean;
  voiceEnabled: boolean;
};

const DEFAULT_USER_SETTINGS: UserSettings = {
  displayName: '학습자',
  quizTimerSeconds: 10,
  reviewAutoOpen: true,
  voiceEnabled: true,
};

function toBoolean(value: unknown, fallback: boolean) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    if (value === 'true') return true;
    if (value === 'false') return false;
  }
  return fallback;
}

function toTimerSeconds(value: unknown, fallback: number) {
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  const safe = Math.max(5, Math.min(30, Math.round(parsed)));
  return safe;
}

export function parseUserSettings(raw: string | undefined | null): UserSettings {
  if (!raw) return DEFAULT_USER_SETTINGS;

  try {
    const parsed = JSON.parse(decodeURIComponent(raw)) as Partial<UserSettings>;
    return {
      displayName: typeof parsed.displayName === 'string' && parsed.displayName.trim() ? parsed.displayName.trim() : DEFAULT_USER_SETTINGS.displayName,
      quizTimerSeconds: toTimerSeconds(parsed.quizTimerSeconds, DEFAULT_USER_SETTINGS.quizTimerSeconds),
      reviewAutoOpen: toBoolean(parsed.reviewAutoOpen, DEFAULT_USER_SETTINGS.reviewAutoOpen),
      voiceEnabled: toBoolean(parsed.voiceEnabled, DEFAULT_USER_SETTINGS.voiceEnabled),
    };
  } catch {
    return DEFAULT_USER_SETTINGS;
  }
}

export function normalizeUserSettings(partial: Partial<UserSettings>): UserSettings {
  return {
    displayName: typeof partial.displayName === 'string' && partial.displayName.trim() ? partial.displayName.trim() : DEFAULT_USER_SETTINGS.displayName,
    quizTimerSeconds: toTimerSeconds(partial.quizTimerSeconds, DEFAULT_USER_SETTINGS.quizTimerSeconds),
    reviewAutoOpen: toBoolean(partial.reviewAutoOpen, DEFAULT_USER_SETTINGS.reviewAutoOpen),
    voiceEnabled: toBoolean(partial.voiceEnabled, DEFAULT_USER_SETTINGS.voiceEnabled),
  };
}
