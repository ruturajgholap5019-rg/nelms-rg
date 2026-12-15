import { StatePanel } from '@nclms/ui';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl items-center justify-center px-6">
      <StatePanel
        variant="not-found"
        title="Page not found"
        description="The requested portal or record route does not exist or is outside your current scope."
        actionLabel="Return to portal directory"
        actionHref="/"
      />
    </main>
  );
}
