'use client';

import { StatePanel } from '@nclms/ui';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl items-center justify-center px-6">
      <StatePanel
        variant="error"
        title="Something went wrong"
        description={error.message || 'An unexpected error occurred while loading this page.'}
        actionLabel="Try again"
        onAction={reset}
      />
    </main>
  );
}
