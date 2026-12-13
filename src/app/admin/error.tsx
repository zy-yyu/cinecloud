"use client";

import { ErrorState } from "@/components/error-state";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorState error={error} reset={reset} area="平台后台" />;
}
