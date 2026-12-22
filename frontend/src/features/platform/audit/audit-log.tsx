'use client';

import {
  AUDIT_ACTIONS,
  type AuditEntry,
  auditListSchema,
  type AuditQuery,
  type AuditValues,
} from '@star-night/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AdminList } from '@/components/admin/admin-list';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format-date';

const useAuditLog = ({ search, page, limit }: AuditQuery) =>
  useQuery({
    queryKey: ['audit-log', search, page, limit],
    queryFn: () => {
      const query = new URLSearchParams({ search, page: String(page), limit: String(limit) });
      return api(`/admin/audit-log?${query}`, auditListSchema);
    },
    placeholderData: keepPreviousData,
    // Always look again, because any other page can add an entry.
    staleTime: 0,
  });

export function AuditLog({ query }: { query: AuditQuery }) {
  return (
    <AdminList
      title="Change history"
      path="/admin/audit-log"
      search={query.search}
      searchLabel="Person, customer or booking"
      result={useAuditLog(query)}
      empty="Nothing has been changed yet."
    >
      {(entries) => <AuditTable entries={entries} />}
    </AdminList>
  );
}

function AuditTable({ entries }: { entries: AuditEntry[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="hidden md:table-cell">When</TableHead>
          <TableHead className="hidden md:table-cell">Who</TableHead>
          <TableHead>Change</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((entry) => (
          <TableRow key={entry.id}>
            <TableCell className="hidden py-3 align-top md:table-cell">
              {formatDateTime(entry.createdAt)}
            </TableCell>
            <TableCell className="hidden py-3 align-top whitespace-normal wrap-anywhere md:table-cell">
              {who(entry)}
            </TableCell>
            <TableCell className="py-3 whitespace-normal">
              <p className="wrap-anywhere">
                <span className="font-semibold">{actionLabel(entry.action)}</span>:{' '}
                {entry.entityName}
              </p>
              <Changes before={entry.before} after={entry.after} />
              <p className="mt-2 text-sm wrap-anywhere text-muted-foreground md:hidden">
                {who(entry)}, {formatDateTime(entry.createdAt)}
              </p>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function Changes({ before, after }: { before: AuditValues; after: AuditValues }) {
  const fields = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  return (
    <dl className="mt-1 grid gap-1 text-muted-foreground">
      {fields.map((field) => (
        <div key={field} className="flex flex-wrap gap-x-1">
          <dt>{fieldLabel(field)}:</dt>
          <dd className="wrap-anywhere">
            {field in before && (
              <>
                <span className="sr-only">from </span>
                {show(before[field])}
              </>
            )}
            {field in before && field in after && (
              <>
                <span aria-hidden> → </span>
                <span className="sr-only"> to </span>
              </>
            )}
            {field in after && <span className="text-foreground">{show(after[field])}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const who = ({ person }: AuditEntry) => person ?? 'Server command';

const actionLabel = (action: string) =>
  (AUDIT_ACTIONS as Record<string, string | undefined>)[action] ?? action;

/** pricePerDay becomes "Price per day". */
const fieldLabel = (field: string) => {
  const words = field.replace(/([A-Z])/g, ' $1').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

const show = (value: AuditValues[string] | undefined) => {
  if (value === null || value === undefined || value === '') return 'None';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return typeof value === 'number' ? value.toLocaleString('en') : value;
};
