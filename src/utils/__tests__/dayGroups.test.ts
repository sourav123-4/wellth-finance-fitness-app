import { formatDayHeading } from '../date';
import { flowsByDay, groupByDay, spentByDay } from '../dayGroups';

const tx = (id: string, date: string, type: string, amount: number) => ({ id, date, type, amount, title: id, category: 'Food', paymentMethod: 'UPI' }) as any;

describe('day groups', () => {
  it('groups a newest-first list by day, keeping the order', () => {
    const groups = groupByDay([tx('a', '2026-12-06', 'expense', 10), tx('b', '2026-12-06', 'income', 5), tx('c', '2026-12-05', 'expense', 1)]);
    expect(groups.map(g => [g.date, g.txs.map(t => t.id)])).toEqual([
      ['2026-12-06', ['a', 'b']],
      ['2026-12-05', ['c']],
    ]);
  });
  it('adds up only spending for each day, without float drift', () => {
    const spent = spentByDay([tx('a', '2026-12-06', 'expense', 0.1), tx('b', '2026-12-06', 'emi', 0.2), tx('c', '2026-12-06', 'income', 50), tx('d', '2026-12-06', 'investment', 70)]);
    expect(spent.get('2026-12-06')).toBe(0.3);
    expect(spent.get('2026-12-05')).toBeUndefined();
  });
  it('names days for headings', () => {
    const now = new Date(2026, 11, 24);
    expect(formatDayHeading('2026-12-24', now)).toBe('Today');
    expect(formatDayHeading('2026-12-23', now)).toBe('Yesterday');
    expect(formatDayHeading('2026-12-06', now)).toBe('Sun, 6 Dec');
    expect(formatDayHeading('2025-10-31', now)).toBe('Fri, 31 Oct 2025');
  });
});

describe('flowsByDay', () => {
  it('adds up what was spent, received and invested on each day, leaving transfers out', () => {
    const t = (id: string, date: string, type: string, amount: number) => ({ id, date, title: id, amount, category: 'Others', type, paymentMethod: 'UPI' }) as any;
    const flows = flowsByDay([
      t('a', '2026-12-06', 'expense', 0.1),
      t('b', '2026-12-06', 'emi', 0.2),
      t('c', '2026-12-06', 'income', 50),
      t('d', '2026-12-06', 'investment', 70),
      t('e', '2026-12-06', 'transfer', 500),
      t('f', '2026-12-05', 'investment', 1000),
    ]);
    expect(flows.get('2026-12-06')).toEqual({ spent: 0.3, received: 50, invested: 70 });
    expect(flows.get('2026-12-05')).toEqual({ spent: 0, received: 0, invested: 1000 });
  });
});
