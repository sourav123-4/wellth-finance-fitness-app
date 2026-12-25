import * as Application from 'expo-application';
import appConfig from '../../app.json';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * The Android build number is the build time in minutes since 1970 (see plugins/withAppHardening.js),
 * so it doubles as a "built on" date. Anything that does not look like such a number gives null.
 */
export function buildDateFromCode(code: string | null | undefined): Date | null {
  const minutes = Number(code);
  // 2020-01-01 to 2100-01-01 in minutes; outside that it is a plain counter, not a time.
  if (!Number.isFinite(minutes) || minutes < 26_297_280 || minutes > 68_374_080) return null;
  return new Date(minutes * 60_000);
}

/** "Version 1.1.0 · built 25 Dec, 1:50 pm" (or just the version when the build time is unknown). */
export function appVersionLabel(): string {
  const version = Application.nativeApplicationVersion || appConfig.expo.version;
  const built = buildDateFromCode(Application.nativeBuildVersion);
  if (!built) return `Version ${version}`;
  const h = built.getHours();
  const time = `${h % 12 || 12}:${String(built.getMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
  return `Version ${version} · built ${built.getDate()} ${MONTHS[built.getMonth()]}, ${time}`;
}
