import { newPayments, readBankAlert, transactionFor } from '../bankAlerts';
import { resolveCardEntries } from '../cardEntry';
import type { CreditCard } from '../../types';

const at = new Date(2026, 11, 12, 14, 30).getTime();
const read = (text: string, title = 'Bank') => readBankAlert({ id: text.slice(0, 12), app: 'com.bank', title, text, postedAt: at });

describe('reading bank alerts', () => {
  it.each([
    ['Rs.350.00 debited from A/c XX1234 on 12-12-26 to VPA swiggy@icici (UPI Ref No 6123). Not you? Call 1800', 'expense', 350, 'Swiggy', 'UPI', ''],
    ['INR 1,299.00 spent on IDFC FIRST Bank Credit Card XX9748 at AMAZON on 12-DEC-26. Avl Limit: INR 48,701.00', 'expense', 1299, 'Amazon', 'Credit Card', 'IDFC'],
    ["You've spent Rs. 352 on your IndusInd Bank Credit Card XX1234 at RELIANCE SMART on 02/12/2026", 'expense', 352, 'Reliance Smart', 'Credit Card', 'IndusInd'],
    ['Rs 500.00 credited to your A/c XX1234 on 12/12/26 by VPA rahul.k@okaxis. Avl Bal Rs 10,500', 'income', 500, 'Rahul K', 'UPI', ''],
    ['Sent Rs.200.00 From HDFC Bank A/C *1234 To RAHUL SHARMA On 12/12/26 Ref 12345', 'expense', 200, 'Rahul Sharma', 'Bank', ''],
    ['₹120 paid to Chai Point', 'expense', 120, 'Chai Point', 'Bank', ''],
    ['Rs 12,000 debited from A/c XX1234 towards IDFC FIRST credit card bill payment', 'card_bill', 12000, '', 'Credit Card', 'IDFC'],
  ])('%s', (text, kind, amount, party, method, bank) => {
    expect(read(text)).toMatchObject({ kind, amount, party, method, cardBank: bank, date: '2026-12-12' });
  });

  it.each([
    'Your OTP for txn of Rs 500 at Amazon is 123456',
    'Your IDFC credit card bill of Rs 5,000 is due on 05-Jan',
    'Rahul has requested money Rs 300 on Google Pay',
    'Txn of Rs 450 at Zomato failed. Amount will be refunded',
    'Rs 2,000 withdrawn at ATM on 12-12-26',
    'Get cashback up to Rs 500 on your next recharge!',
    'Payment of Rs 12,000 received on your IDFC credit card. Thank you',
    'Avl Bal Rs 25,000 in A/c XX1234 as on 12-12-26',
    'Rs 1,500 will be debited on 15-Dec for your SIP',
  ])('ignores: %s', text => {
    expect(read(text)).toBeNull();
  });

  describe('the entry an alert becomes', () => {
    const idfc: CreditCard = { id: 'c1', name: 'IDFC First Wealth', bank: 'IDFC', limit: 100000, statementDay: 20, dueDay: 5, currentOutstanding: 0, duesSince: '2026-11-21' };
    const axis: CreditCard = { ...idfc, id: 'c2', name: 'Axis Flipkart', bank: 'Axis' };
    let n = 0;
    const id = () => `t${++n}`;
    const cat = (text: string) => (/swiggy/i.test(text) ? 'Food' : 'Shopping');
    const entry = (text: string, cards: CreditCard[]) => {
      const tx = transactionFor(read(text)!, cards, id, cat);
      return resolveCardEntries([tx], cards, '2026-12-12', id, false);
    };

    it('links a card spend to the saved card of that bank', () => {
      const res = entry('INR 1,299.00 spent on IDFC FIRST Bank Credit Card XX9748 at AMAZON on 12-DEC-26', [axis, idfc]);
      expect(res.entries[0]).toMatchObject({ title: 'Amazon', amount: 1299, type: 'expense', paymentMethod: 'Credit Card', linkedCreditCardId: 'c1', date: '2026-12-12' });
      expect(res.ask).toHaveLength(0);
    });

    it('adds the card when the bank has no saved card yet', () => {
      const res = entry('INR 1,299.00 spent on IDFC FIRST Bank Credit Card XX9748 at AMAZON on 12-DEC-26', [axis]);
      expect(res.created[0]).toMatchObject({ bank: 'IDFC' });
      expect(res.entries[0].linkedCreditCardId).toBe(res.created[0].id);
    });

    it('turns a card bill from the bank into a payment to that card', () => {
      const res = entry('Rs 12,000 debited from A/c XX1234 towards IDFC FIRST credit card bill payment', [axis, idfc]);
      expect(res.entries[0]).toMatchObject({ type: 'transfer', cardPaymentFor: 'c1', amount: 12000 });
    });

    it('keeps UPI spends and money received as they are', () => {
      expect(entry('Rs.350.00 debited from A/c XX1234 to VPA swiggy@icici (UPI Ref No 6123)', [idfc]).entries[0])
        .toMatchObject({ title: 'Swiggy', category: 'Food', paymentMethod: 'UPI', type: 'expense' });
      expect(entry('Rs 500.00 credited to your A/c XX1234 on 12/12/26 by VPA rahul.k@okaxis', [idfc]).entries[0])
        .toMatchObject({ title: 'From Rahul K', type: 'income', category: 'Income' });
    });
  });

  it('shows the same payment once when both the bank SMS and the UPI app alert', () => {
    const a = { ...read('Rs.350.00 debited from A/c XX1234 to VPA swiggy@icici (UPI Ref No 6123)')!, alertId: 'a' };
    const b = { ...read('₹350 paid to Swiggy')!, alertId: 'b' };
    expect(newPayments([a, b], new Set())).toHaveLength(1);
    expect(newPayments([a, b], new Set(['a']))).toHaveLength(1);
  });
});
