'use client';

import { safariListSchema } from '@star-night/shared';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format-date';

export function SafariList() {
  const { data, isPending, isError } = useQuery({
    queryKey: ['safaris'],
    queryFn: () => api('/safaris', safariListSchema),
  });

  if (isPending) return <p role="status">Loading safaris…</p>;
  if (isError) return <p role="alert">We could not load the safaris. Please try again.</p>;
  if (data.routes.length === 0) return <p>No safaris yet. Please check back soon.</p>;

  return (
    <div className="grid gap-6">
      {data.routes.map((route) => (
        <Card key={route.id}>
          <CardHeader>
            <h2 className="font-heading text-xl font-medium">{route.name}</h2>
            <p className="text-muted-foreground">{route.details}</p>
            <p>Pickup points: {route.pickupPoints.join(', ')}</p>
          </CardHeader>
          <CardContent>
            {route.slots.length === 0 ? (
              <p>No times yet.</p>
            ) : (
              <ul className="divide-y">
                {route.slots.map((slot) => (
                  <li key={slot.id} className="grid gap-1 py-3 sm:grid-cols-3 sm:items-center">
                    <span>{formatDateTime(slot.startsAt)}</span>
                    <span>Rs {slot.price.toLocaleString('en-LK')} per person</span>
                    {slot.seatsLeft === 0 ? (
                      <Badge variant="destructive" className="sm:justify-self-end">
                        Full
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="sm:justify-self-end">
                        Seats left: {slot.seatsLeft}
                      </Badge>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
