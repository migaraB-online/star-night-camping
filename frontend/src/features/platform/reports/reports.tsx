'use client';

import {
  type BookingTotals,
  FIRST_REPORT_YEAR,
  formatMoney,
  MONTHS,
  partLabel,
  type Report,
  REPORT_NOTE,
  reportFileName,
  type ReportQuery,
  reportSchema,
  reportTitle,
  TYPE_LABELS,
} from '@star-night/shared';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useId } from 'react';
import { PageTitle } from '@/components/layout/page-title';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { api, downloadFile } from '@/lib/api';
import { RevenueChart } from './revenue-chart';

const toQuery = ({ year, month }: ReportQuery) =>
  new URLSearchParams({ year: String(year), ...(month && { month: String(month) }) });

const useReport = (query: ReportQuery) =>
  useQuery({
    queryKey: ['report', query.year, query.month],
    queryFn: () => api(`/admin/reports?${toQuery(query)}`, reportSchema),
    placeholderData: keepPreviousData,
    // Always look again, because customers book all the time.
    staleTime: 0,
  });

const FILES = [
  { name: 'PDF', path: 'pdf', type: 'pdf' },
  { name: 'Excel', path: 'excel', type: 'xlsx' },
] as const;

interface ReportsProps {
  query: ReportQuery;
  thisYear: number;
}

export function Reports({ query, thisYear }: ReportsProps) {
  const { data, error, isPlaceholderData } = useReport(query);
  const download = useMutation({
    mutationFn: ({ path, type }: (typeof FILES)[number]) =>
      downloadFile(`/admin/reports/${path}?${toQuery(query)}`, reportFileName(query, type)),
  });

  return (
    <section className="wrap py-12">
      <PageTitle>Reports</PageTitle>
      <div className="mt-8 flex flex-wrap items-end gap-4">
        <PeriodPicker query={query} thisYear={thisYear} />
        {FILES.map((file) => (
          <Button
            key={file.type}
            variant="outline"
            disabled={download.isPending}
            onClick={() => download.mutate(file)}
          >
            Download {file.name}
          </Button>
        ))}
      </div>
      {download.error && <FieldError className="mt-4">{download.error.message}</FieldError>}
      <div className="mt-10" aria-busy={isPlaceholderData}>
        {error ? (
          <FieldError>{error.message}</FieldError>
        ) : data ? (
          <ReportView report={data} />
        ) : (
          <p role="status" className="text-muted-foreground">
            Loading
          </p>
        )}
      </div>
    </section>
  );
}

function PeriodPicker({ query, thisYear }: ReportsProps) {
  const router = useRouter();
  const id = useId();
  // The choice is in the address, so the back button works.
  const show = (next: ReportQuery) => router.push(`/admin/reports?${toQuery(next)}`);
  const lastYear = Math.max(thisYear, query.year);
  const years = Array.from(
    { length: lastYear - FIRST_REPORT_YEAR + 1 },
    (_, index) => lastYear - index,
  );
  const select =
    'h-11 rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50';

  return (
    <>
      <div className="grid gap-2">
        <Label htmlFor={`${id}-month`}>Month</Label>
        <select
          id={`${id}-month`}
          className={select}
          value={query.month ?? ''}
          onChange={({ target }) =>
            show({ year: query.year, month: Number(target.value) || undefined })
          }
        >
          <option value="">Whole year</option>
          {MONTHS.map((name, index) => (
            <option key={name} value={index + 1}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-2">
        <Label htmlFor={`${id}-year`}>Year</Label>
        <select
          id={`${id}-year`}
          className={select}
          value={query.year}
          onChange={({ target }) => show({ ...query, year: Number(target.value) })}
        >
          {years.map((year) => (
            <option key={year}>{year}</option>
          ))}
        </select>
      </div>
    </>
  );
}

function ReportView({ report }: { report: Report }) {
  const { total, types, parts, month } = report;
  return (
    <div className="grid gap-12">
      <div>
        <h2 className="text-2xl font-semibold">{reportTitle(report)}</h2>
        <dl className="mt-4 flex flex-wrap gap-x-12 gap-y-4">
          <Figure label="Bookings" value={total.bookings.toLocaleString('en')} />
          <Figure label="Revenue" value={formatMoney(total.revenue)} />
        </dl>
      </div>
      <section>
        <h3 className="text-xl font-semibold">{month ? 'Revenue by day' : 'Revenue by month'}</h3>
        <div className="mt-2">
          <RevenueChart report={report} />
        </div>
      </section>
      <section>
        <h3 className="text-xl font-semibold">By type</h3>
        <TotalsTable
          first="Type"
          rows={types.map((row) => ({ ...row, label: TYPE_LABELS[row.type] }))}
          total={total}
          bars
        />
      </section>
      <section>
        <h3 className="text-xl font-semibold">{month ? 'By day' : 'By month'}</h3>
        <TotalsTable
          first={month ? 'Day' : 'Month'}
          rows={parts.map((row) => ({ ...row, label: partLabel(report, row.number) }))}
          total={total}
        />
      </section>
      <p className="max-w-prose text-sm text-muted-foreground">{REPORT_NOTE}</p>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-3xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

interface TotalsTableProps {
  /** The title of the first column */
  first: string;
  rows: (BookingTotals & { label: string })[];
  total: BookingTotals;
  /** Shows a bar for the revenue under each name */
  bars?: boolean;
}

function TotalsTable({ first, rows, total, bars }: TotalsTableProps) {
  const highest = Math.max(1, ...rows.map(({ revenue }) => revenue));
  return (
    <Table className="mt-2">
      <TableHeader>
        <TableRow>
          <TableHead className="w-1/2">{first}</TableHead>
          <TableHead className="text-right">Bookings</TableHead>
          <TableHead className="text-right">Revenue</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(({ label, bookings, revenue }) => (
          <TableRow key={label}>
            <TableCell>
              {label}
              {bars && (
                <div
                  className="mt-1.5 h-2 rounded-r-sm bg-lake dark:bg-ice"
                  style={{ width: `${(revenue / highest) * 100}%` }}
                />
              )}
            </TableCell>
            <TableCell className="text-right tabular-nums">{bookings}</TableCell>
            <TableCell className="text-right tabular-nums">{formatMoney(revenue)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell>Total</TableCell>
          <TableCell className="text-right tabular-nums">{total.bookings}</TableCell>
          <TableCell className="text-right tabular-nums">{formatMoney(total.revenue)}</TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );
}
