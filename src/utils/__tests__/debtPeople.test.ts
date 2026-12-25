import { canonicalPerson, debtsForRepayment, groupDebtsByPerson, openOldestFirst, personKey } from '../debtEntry';
import type { DebtRecord } from '../../types';

const debt = (over: Partial<DebtRecord>): DebtRecord => ({
  id: 'd1', personName: 'Rahul', type: 'lent', amount: 1000, settledAmount: 0, date: '2026-12-01', status: 'pending', ...over,
});

describe('udhar by person', () => {
  it('treats case and spaces as the same person', () => {
    expect(personKey('  rahul   Sharma ')).toBe('rahul sharma');
  });

  it('groups every udhar with one person into one entry with totals', () => {
    const list = [
      debt({ id: 'a', personName: 'Rahul', amount: 2000, date: '2026-12-05' }),
      debt({ id: 'b', personName: 'rahul ', amount: 1000, settledAmount: 400, status: 'partially_paid', date: '2026-12-01' }),
      debt({ id: 'c', personName: 'Amit', type: 'borrowed', amount: 500, date: '2026-12-03' }),
      debt({ id: 'd', personName: 'Rahul', type: 'borrowed', amount: 300, date: '2026-12-04' }),
      debt({ id: 'e', personName: 'Mina', amount: 700, settledAmount: 700, status: 'settled', date: '2026-12-10' }),
    ];
    const groups = groupDebtsByPerson(list);
    expect(groups.map(g => g.key)).toEqual(['rahul', 'amit', 'mina']);
    const rahul = groups[0];
    expect(rahul.records.map(r => r.id)).toEqual(['a', 'd', 'b']);
    expect(rahul.toReceive).toBe(2600);
    expect(rahul.toPay).toBe(300);
    expect(rahul.settled).toBe(400);
    expect(rahul.lastDate).toBe('2026-12-05');
    expect(groups[2].toReceive).toBe(0);
  });

  it('saves a new udhar under the name already used for that person', () => {
    const list = [debt({ personName: 'Rahul Sharma' }), debt({ id: 'x', personName: 'Tapas Mamu' })];
    expect(canonicalPerson('rahul sharma ', list)).toBe('Rahul Sharma');
    expect(canonicalPerson('rahul', list)).toBe('Rahul Sharma');
    expect(canonicalPerson('Amit', list)).toBe('Amit');
    // Two saved people share the first name: keep what was typed.
    expect(canonicalPerson('rahul', [...list, debt({ id: 'y', personName: 'Rahul Das' })])).toBe('rahul');
  });

  it('pays off the oldest open udhar first', () => {
    const list = [
      debt({ id: 'new', date: '2026-12-09' }),
      debt({ id: 'done', date: '2026-11-01', settledAmount: 1000, status: 'settled' }),
      debt({ id: 'old', date: '2026-12-02' }),
      debt({ id: 'other', personName: 'Amit', date: '2026-11-20' }),
    ];
    expect(openOldestFirst(list.slice(0, 3)).map(d => d.id)).toEqual(['old', 'new']);
    expect(debtsForRepayment({ action: 'got_back', person: 'Rahul' }, list).map(d => d.id)).toEqual(['old', 'new']);
  });
});
