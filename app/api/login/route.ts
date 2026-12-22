import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { adminConfigured, checkPassword, makeSession } from '@/lib/auth';
export const dynamic = 'force-dynamic';
export async function POST(req: Request) {
  if (!adminConfigured()) return NextResponse.json({ error: 'Admin bloqueado: configure ADMIN_PASSWORD e SESSION_SECRET na Vercel.' }, { status: 503 });
  const { password } = await req.json().catch(() => ({}));
  if (!password || !checkPassword(String(password))) return NextResponse.json({ error: 'Senha incorreta.' }, { status: 401 });
  (await cookies()).set('nfa_admin', makeSession(), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 14 });
  return NextResponse.json({ ok: true });
}
