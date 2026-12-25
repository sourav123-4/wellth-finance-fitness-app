import { displayTitle, rowNote } from '../TransactionRowCard';

jest.mock('react-native-gesture-handler/Swipeable', () => 'Swipeable');

describe('entry row text', () => {
  it('starts the title with a capital', () => {
    expect(displayTitle('groceries')).toBe('Groceries');
    expect(displayTitle('  swiggy hdfc card')).toBe('Swiggy hdfc card');
    expect(displayTitle('')).toBe('Entry');
  });

  it('hides a note that only repeats the typed line', () => {
    expect(rowNote({ title: 'swiggy hdfc credit card', notes: '500 swiggy hdfc credit card', amount: 500 })).toBe('');
    expect(rowNote({ title: 'persist test', notes: '77 persist test', amount: 77 })).toBe('');
    expect(rowNote({ title: 'Home box', notes: 'home savings box 5000 target 50000', amount: 5000 })).toBe('');
    expect(rowNote({ title: 'Tea', notes: 'tea', amount: 20 })).toBe('');
  });

  it('keeps a note that adds something', () => {
    expect(rowNote({ title: 'Rent', notes: 'Flat 2B, December', amount: 9000 })).toBe('Flat 2B, December');
    expect(rowNote({ title: 'Investment - Phone fund', notes: 'Paid when the investment was added', amount: 1000 })).toBe('');
    expect(rowNote({ title: 'Groceries', notes: '', amount: 300 })).toBe('');
  });
});
