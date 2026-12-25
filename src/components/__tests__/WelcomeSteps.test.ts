import { showWelcome, WELCOME_MAX_ENTRIES } from '../hisab/WelcomeSteps';

jest.mock('@react-native-async-storage/async-storage', () => ({ multiGet: jest.fn(), setItem: jest.fn() }));

describe('showWelcome', () => {
  it('shows for someone new who has not finished or closed it', () => {
    expect(showWelcome(0, false, false)).toBe(true);
    expect(showWelcome(WELCOME_MAX_ENTRIES - 1, false, false)).toBe(true);
  });

  it('stays hidden for people who already use the app', () => {
    expect(showWelcome(WELCOME_MAX_ENTRIES, false, false)).toBe(false);
    expect(showWelcome(250, false, false)).toBe(false);
  });

  it('goes away once every step is done or it is closed', () => {
    expect(showWelcome(1, true, false)).toBe(false);
    expect(showWelcome(0, false, true)).toBe(false);
  });
});
