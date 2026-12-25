'use client';

import {
  accessScope,
  type Dashboard,
  type DashboardPeriod,
  dashboardSchema,
  formatMoney,
} from '@star-night/shared';
import { useQuery } from '@tanstack/react-query';
import { useCurrentUser } from '@/components/auth/require-user';
import { PagePlaceholder } from '@/components/layout/page-placeholder';
import { PageTitle } from '@/components/layout/page-title';
import { Card, CardContent } from '@/components/ui/card';
import { FieldError } from '@/components/ui/field';
import { api } from '@/lib/api';

const useDashboard = () =>
  useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api('/admin/dashboard', dashboardSchema),
    // Always look again, because customers book all the time.
    staleTime: 0,
  });

/** The first admin page. Only the owner sees the numbers. */
export function AdminHome() {
  const { role } = useCurrentUser();
  if (accessScope(role, 'report:view') === 'none') {
    return <PagePlaceholder title="Admin" text="Bookings and payments will be here." />;
  }
  return <DashboardPage />;
}

function DashboardPage() {
  const { data, error } = useDashboard();
  return (
    <section className="wrap py-12">
      <PageTitle>Dashboard</PageTitle>
      <div className="mt-8">
        {data ? (
          <Numbers {...data} />
        ) : error ? (
          <FieldError>{error.message}</FieldError>
        ) : (
          <p role="status" className="text-muted-foreground">
            Loading
          </p>
        )}
      </div>
    </section>
  );
}

function Numbers({ today, month, paymentsToReview }: Dashboard) {
  return (
    <div className="grid gap-10">
      <Group title="To do">
        <Figure label="Payments to review" value={String(paymentsToReview)} />
      </Group>
      <Group title="Today">
        <PeriodFigures {...today} />
      </Group>
      <Group title="This month">
        <PeriodFigures {...month} />
      </Group>
      <p className="max-w-prose text-sm text-muted-foreground">
        A booking counts on the day it was made. Cancelled and expired bookings are left out.
        Revenue is the full price of confirmed and completed bookings, without deposits.
      </p>
    </div>
  );
}

function PeriodFigures({ bookings, revenue }: DashboardPeriod) {
  return (
    <>
      <Figure label="Bookings" value={bookings.toLocaleString('en')} />
      <Figure label="Revenue" value={formatMoney(revenue)} />
    </>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-xl font-semibold">{title}</h2>
      <dl className="mt-4 grid gap-4 sm:grid-cols-2">{children}</dl>
    </section>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent>
        <dt className="text-muted-foreground">{label}</dt>
        <dd className="mt-1 text-3xl font-semibold wrap-anywhere tabular-nums">{value}</dd>
      </CardContent>
    </Card>
  );
}
