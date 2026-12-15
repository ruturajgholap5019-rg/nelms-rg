export async function nclmsFetch<T = unknown>(path: string, init: RequestInit = {}): Promise<Response> {
  const normalized = path.replace(/^\/+/, '');
  return fetch(`/api/nclms/${normalized}`, { ...init, cache: 'no-store' });
}

export async function getNclmsSession(slug?: string) {
  const query = slug ? `?slug=${encodeURIComponent(slug)}` : '';
  const response = await fetch(`/api/auth/session${query}`, { cache: 'no-store' });
  if (!response.ok) return null;
  return await response.json() as {
    authenticated: boolean;
    context: { institutionId: string; institutionSlug: string; institutionName: string; portalScope: string; roleCode: string; permissions: string[] };
    user: { email: string | null };
  };
}

export function portalPath(scope: string, slug: string) {
  switch (scope) {
    case 'PLATFORM': return '/platform';
    case 'UNIVERSITY': return `/university/${encodeURIComponent(slug)}`;
    case 'COLLEGE': return `/college/${encodeURIComponent(slug)}`;
    case 'EXTERNAL_PROVIDER': return `/provider/${encodeURIComponent(slug)}`;
    case 'EVALUATOR': return '/evaluator';
    case 'STUDENT': return `/student/${encodeURIComponent(slug)}`;
    default: return '/login';
  }
}
