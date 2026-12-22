import crypto from 'crypto';
import { cookies } from 'next/headers';

export const adminConfigured = () => !!process.env.ADMIN_PASSWORD && !!process.env.SESSION_SECRET;
const sign = (v: string) => crypto.createHmac('sha256', process.env.SESSION_SECRET || '').update(v).digest('hex');

export function makeSession() {
  const v = String(Date.now());
  return `${v}.${sign(v)}`;
}
export async function isAdmin(): Promise<boolean> {
  if (!adminConfigured()) return false;
  const c = (await cookies()).get('nfa_admin')?.value || '';
  const [v, sig] = c.split('.');
  if (!v || !sig) return false;
  const expected = sign(v);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return false;
  return Date.now() - Number(v) < 1000 * 60 * 60 * 24 * 14; // 14 dias
}
export function checkPassword(pw: string) {
  const real = process.env.ADMIN_PASSWORD || '';
  if (!real || pw.length !== real.length) return false;
  return crypto.timingSafeEqual(Buffer.from(pw), Buffer.from(real));
}
