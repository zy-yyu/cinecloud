"use client";

import { ErrorState } from "@/components/error-state";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorState error={error} reset={reset} area="观众端" />;
}
