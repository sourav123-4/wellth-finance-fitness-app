import { buildDateFromCode } from '../appVersion';

// Hoisted above the import by Jest.
jest.mock('expo-application', () => ({ nativeApplicationVersion: '1.1.0', nativeBuildVersion: null }));

describe('buildDateFromCode', () => {
  it('reads a build number made of minutes since 1970 as a date', () => {
    const when = new Date(2026, 11, 25, 13, 50);
    const code = String(Math.floor(when.getTime() / 60_000));
    expect(buildDateFromCode(code)?.getTime()).toBe(when.getTime());
  });

  it('ignores plain counters and missing values', () => {
    expect(buildDateFromCode('7')).toBeNull();
    expect(buildDateFromCode(null)).toBeNull();
    expect(buildDateFromCode('abc')).toBeNull();
  });
});
