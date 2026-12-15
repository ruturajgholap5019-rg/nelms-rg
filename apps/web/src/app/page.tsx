import { PORTAL_DIRECTORY } from '@/lib/portals';

export default function HomePage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <header className="border-b border-border pb-6">
        <p className="font-mono text-xs uppercase tracking-wider text-muted">
          NCLMS Platform • Phase 2 Portal Shells
        </p>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-semibold text-ink">
            NEP Credit &amp; Learning Management System
          </h1>
          <a
            href="/login"
            className="inline-flex items-center justify-center rounded bg-teal px-3.5 py-2 text-xs font-medium text-white hover:bg-teal/90"
          >
            Institutional Sign In
          </a>
        </div>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Centralized, institution-scoped academic credit, learning activity, assessment, and
          recognition platform.
        </p>
      </header>

      <section className="mt-8">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
          Portal Workspaces
        </h2>
        <div className="mt-4 overflow-hidden rounded border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-canvas text-xs uppercase text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Portal</th>
                <th className="px-4 py-3 font-medium">Route Pattern</th>
                <th className="px-4 py-3 font-medium">Primary Authority</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {PORTAL_DIRECTORY.map((portal) => (
                <tr key={portal.scope} className="hover:bg-canvas/60">
                  <td className="px-4 py-3 font-medium text-ink">
                    <a href={portal.previewHref} className="text-blue hover:underline">
                      {portal.label}
                    </a>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">{portal.routePattern}</td>
                  <td className="px-4 py-3 text-muted">{portal.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
