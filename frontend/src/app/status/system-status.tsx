'use client';

import { readinessSchema } from '@star-night/shared';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { api } from '@/lib/api';

export function SystemStatus() {
  const { isPending, isError } = useQuery({
    queryKey: ['readiness'],
    queryFn: () => api('/health/ready', readinessSchema),
    refetchInterval: 15_000,
  });

  return (
    <div className="flex items-center justify-between rounded-lg border p-4" aria-live="polite">
      <span>API and database</span>
      {isPending ? (
        <Badge variant="outline">Checking</Badge>
      ) : isError ? (
        <Badge variant="destructive">Not available</Badge>
      ) : (
        <Badge>Connected</Badge>
      )}
    </div>
  );
}
