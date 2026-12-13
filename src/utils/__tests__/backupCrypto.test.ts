import { bytesToUtf8, utf8ToBytes, isLockedBackup, lockBackup, unlockBackup, WrongPasswordError } from '../../services/backupCrypto';

const random = (n: number) => Uint8Array.from({ length: n }, () => Math.floor(Math.random() * 256));

describe('password-locked backup files', () => {
  const json = JSON.stringify({ transactions: [{ id: '1', title: 'Chai ☕ ৳', amount: 20 }] });

  it('opens with the right password and gives back the same text', async () => {
    const locked = await lockBackup(json, 'my secret 123', random);
    expect(locked).not.toContain('Chai');
    const parsed = JSON.parse(locked);
    expect(isLockedBackup(parsed)).toBe(true);
    await expect(unlockBackup(parsed, 'my secret 123')).resolves.toBe(json);
  });

  it('refuses a wrong password and a changed file', async () => {
    const parsed = JSON.parse(await lockBackup(json, 'right', random));
    await expect(unlockBackup(parsed, 'wrong')).rejects.toThrow(WrongPasswordError);
    const bytes = Uint8Array.from(atob(parsed.data), c => c.charCodeAt(0));
    bytes[3] ^= 1;
    await expect(unlockBackup({ ...parsed, data: btoa(String.fromCharCode(...bytes)) }, 'right')).rejects.toThrow(WrongPasswordError);
  });

  it('decodes text in any script, emoji included', () => {
    const text = 'abc ₹ চা चाय ☕ 😀';
    // ₹ is 3 bytes in UTF-8, 😀 is 4.
    expect([...utf8ToBytes('₹')]).toEqual([0xe2, 0x82, 0xb9]);
    expect([...utf8ToBytes('😀')]).toEqual([0xf0, 0x9f, 0x98, 0x80]);
    expect(bytesToUtf8(utf8ToBytes(text))).toBe(text);
  });

  it('is not mistaken for a plain backup', () => {
    expect(isLockedBackup(JSON.parse(json))).toBe(false);
  });
});
