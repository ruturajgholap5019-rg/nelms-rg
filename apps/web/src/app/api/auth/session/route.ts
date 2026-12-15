import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

const apiBase = () => (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1').replace(/\/$/, '');
const supabaseBase = () => (process.env.SUPABASE_URL ?? '').replace(/\/$/, '');

export async function GET(request: NextRequest) {
  const jar = await cookies();
  const token = jar.get('nclms_access_token')?.value;
  const slug = request.nextUrl.searchParams.get('slug') ?? jar.get('nclms_institution')?.value;
  if (!token || !slug) return NextResponse.json({ authenticated: false }, { status: 401 });

  try {
    const [contextResponse, userResponse] = await Promise.all([
      fetch(`${apiBase()}/institutions/${encodeURIComponent(slug)}/context`, {
        headers: { authorization: `Bearer ${token}` }, cache: 'no-store',
      }),
      fetch(`${supabaseBase()}/auth/v1/user`, {
        headers: { authorization: `Bearer ${token}`, apikey: process.env.SUPABASE_ANON_KEY ?? '' }, cache: 'no-store',
      }),
    ]);
    if (!contextResponse.ok) return NextResponse.json({ authenticated: false }, { status: contextResponse.status });
    const context = await contextResponse.json();
    const user = userResponse.ok ? await userResponse.json() as { email?: string } : {};
    return NextResponse.json({ authenticated: true, context, user: { email: user.email ?? null } });
  } catch {
    return NextResponse.json({ authenticated: false, message: 'Unable to verify the current session.' }, { status: 503 });
  }
}
