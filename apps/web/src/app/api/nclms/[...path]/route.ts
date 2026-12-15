import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

const apiBase = () => (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1').replace(/\/$/, '');
const supabaseBase = () => (process.env.SUPABASE_URL ?? '').replace(/\/$/, '');
const secure = process.env.NODE_ENV === 'production';

async function refreshSession(refreshToken: string) {
  const response = await fetch(`${supabaseBase()}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: { apikey: process.env.SUPABASE_ANON_KEY ?? '', 'content-type': 'application/json' },
    body: JSON.stringify({ refresh_token: refreshToken }),
    cache: 'no-store',
  });
  if (!response.ok) return null;
  return await response.json() as { access_token: string; refresh_token: string; expires_in?: number };
}

async function proxy(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  if (!path.length || path[0] !== 'institutions' || path.some((part) => !/^[a-zA-Z0-9._~-]+$/.test(part) || part === '.' || part === '..')) {
    return NextResponse.json({ message: 'Invalid API path.' }, { status: 400 });
  }
  if (!['GET', 'POST', 'PATCH'].includes(request.method)) {
    return NextResponse.json({ message: 'Method not allowed.' }, { status: 405 });
  }

  const jar = await cookies();
  let accessToken = jar.get('nclms_access_token')?.value;
  const refreshToken = jar.get('nclms_refresh_token')?.value;
  let refreshed: { access_token: string; refresh_token: string; expires_in?: number } | null = null;

  if (!accessToken && refreshToken && supabaseBase()) {
    refreshed = await refreshSession(refreshToken);
    accessToken = refreshed?.access_token;
  }
  if (!accessToken) return NextResponse.json({ message: 'Sign in to continue.' }, { status: 401 });

  const target = `${apiBase()}/${path.join('/')}${request.nextUrl.search}`;
  const send = (token: string) => fetch(target, {
    method: request.method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(request.headers.get('content-type') ? { 'content-type': request.headers.get('content-type')! } : {}),
    },
    ...(request.method === 'GET' ? {} : { body: request.body }),
    cache: 'no-store',
    // @ts-expect-error Next.js Node runtime supports streaming request bodies.
    duplex: request.method === 'GET' ? undefined : 'half',
  });

  let upstream = await send(accessToken);
  if (upstream.status === 401 && refreshToken && supabaseBase()) {
    refreshed ??= await refreshSession(refreshToken);
    if (refreshed?.access_token) {
      accessToken = refreshed.access_token;
      upstream = await send(accessToken);
    }
  }

  const response = new NextResponse(upstream.body, {
    status: upstream.status,
    headers: { 'content-type': upstream.headers.get('content-type') ?? 'application/json' },
  });
  if (refreshed) {
    const age = Math.max(60, Math.min(refreshed.expires_in ?? 3600, 3600));
    response.cookies.set('nclms_access_token', refreshed.access_token, { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: age });
    response.cookies.set('nclms_refresh_token', refreshed.refresh_token, { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 30 });
  }
  if (upstream.status === 401) {
    response.cookies.set('nclms_access_token', '', { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: 0 });
    response.cookies.set('nclms_refresh_token', '', { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: 0 });
  }
  return response;
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
