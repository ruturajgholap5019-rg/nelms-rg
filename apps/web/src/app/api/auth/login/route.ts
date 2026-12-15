import { NextRequest, NextResponse } from 'next/server';

const apiBase = () => (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1').replace(/\/$/, '');
const supabaseBase = () => (process.env.SUPABASE_URL ?? '').replace(/\/$/, '');
const cookieOptions = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge,
});

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null) as { email?: string; password?: string; institutionSlug?: string } | null;
  const email = body?.email?.trim().toLowerCase();
  const password = body?.password;
  const institutionSlug = body?.institutionSlug?.trim().toLowerCase();

  if (!email || !password || !institutionSlug || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(institutionSlug)) {
    return NextResponse.json({ message: 'Enter a valid email, password and institution code.' }, { status: 400 });
  }

  const supabaseUrl = supabaseBase();
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) {
    return NextResponse.json({ message: 'Institutional sign-in is not configured yet.' }, { status: 503 });
  }

  try {
    const authResponse = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: anonKey, 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
      cache: 'no-store',
    });
    const auth = await authResponse.json().catch(() => null) as {
      access_token?: string; refresh_token?: string; expires_in?: number; user?: { email?: string };
      msg?: string; message?: string; error_description?: string;
    } | null;

    if (!authResponse.ok || !auth?.access_token || !auth.refresh_token) {
      return NextResponse.json({ message: auth?.msg ?? auth?.message ?? auth?.error_description ?? 'Email or password is incorrect.' }, { status: 401 });
    }

    const contextResponse = await fetch(`${apiBase()}/institutions/${encodeURIComponent(institutionSlug)}/context`, {
      headers: { authorization: `Bearer ${auth.access_token}` },
      cache: 'no-store',
    });
    const context = await contextResponse.json().catch(() => null) as {
      institutionSlug?: string; portalScope?: string; roleCode?: string; institutionName?: string;
    } | null;

    if (!contextResponse.ok || !context?.portalScope) {
      return NextResponse.json({ message: context && 'message' in context ? String((context as { message: unknown }).message) : 'This account does not have access to that institution.' }, { status: contextResponse.status === 401 ? 401 : 403 });
    }

    const response = NextResponse.json({ ok: true, context });
    const age = Math.max(60, Math.min(auth.expires_in ?? 3600, 3600));
    response.cookies.set('nclms_access_token', auth.access_token, cookieOptions(age));
    response.cookies.set('nclms_refresh_token', auth.refresh_token, cookieOptions(60 * 60 * 24 * 30));
    response.cookies.set('nclms_institution', context.institutionSlug ?? institutionSlug, {
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  } catch {
    return NextResponse.json({ message: 'Sign-in service is temporarily unavailable.' }, { status: 503 });
  }
}
