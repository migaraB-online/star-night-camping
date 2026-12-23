'use client';

import type { StaffMember, StaffQuery } from '@star-night/shared';
import { AdminList } from '@/components/admin/admin-list';
import { ConfirmButton } from '@/components/admin/confirm-button';
import { useCurrentUser } from '@/components/auth/require-user';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { AddStaff } from './add-staff';
import { useSendStaffLink, useSetStaffActive, useSetStaffRole, useStaff } from './use-staff';

const roleLabel = { OWNER: 'Owner', STAFF: 'Staff' };

export function StaffList({ query }: { query: StaffQuery }) {
  return (
    <AdminList
      title="Staff"
      path="/admin/staff"
      search={query.search}
      searchLabel="Name or email"
      result={useStaff(query)}
      action={<AddStaff />}
      empty="Nobody was added yet."
    >
      {(members) => <StaffTable members={members} />}
    </AdminList>
  );
}

function StaffTable({ members }: { members: StaffMember[] }) {
  const me = useCurrentUser();
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Person</TableHead>
          <TableHead className="hidden md:table-cell">Role</TableHead>
          <TableHead>
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {members.map((member) => (
          <TableRow key={member.id}>
            <TableCell className="py-3 whitespace-normal">
              <p className="font-semibold wrap-anywhere">
                {member.name}
                {member.id === me.id && ' (you)'}
              </p>
              <p className="wrap-anywhere text-muted-foreground">{member.email}</p>
              <p className="text-muted-foreground md:hidden">{roleLabel[member.role]}</p>
              <p className="mt-1 flex flex-wrap gap-1 empty:hidden">
                {!member.isActive && <Badge variant="destructive">Disabled</Badge>}
                {member.invited && <Badge variant="outline">No password yet</Badge>}
              </p>
            </TableCell>
            <TableCell className="hidden md:table-cell">{roleLabel[member.role]}</TableCell>
            <TableCell>{member.id !== me.id && <Actions member={member} />}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function Actions({ member }: { member: StaffMember }) {
  const { name, email, role, invited, isActive } = member;
  const sendLink = useSendStaffLink(member);
  const setRole = useSetStaffRole(member);
  const setActive = useSetStaffActive(member);

  return (
    <div className="flex flex-col justify-end gap-2 sm:flex-row">
      {invited && isActive && (
        <ConfirmButton
          label="Send link again"
          name={name}
          description={`We send a new link to ${email}. It works for 3 days.`}
          mutation={sendLink}
          value={undefined}
        />
      )}
      {!invited && role === 'STAFF' && (
        <ConfirmButton
          label="Make owner"
          name={name}
          description="They can see and change everything, including reports, settings and staff. They can also disable you."
          mutation={setRole}
          value={{ role: 'OWNER' }}
        />
      )}
      {role === 'OWNER' && (
        <ConfirmButton
          label="Make staff"
          name={name}
          description="They can still work on bookings, but no longer see customers, staff, reports or settings."
          mutation={setRole}
          value={{ role: 'STAFF' }}
        />
      )}
      <ConfirmButton
        label={isActive ? 'Disable' : 'Enable'}
        name={name}
        description={
          isActive
            ? 'They are signed out at once and cannot sign in again. Their work stays in the change history, and you can enable the account later.'
            : `They can sign in again as ${roleLabel[role].toLowerCase()}.`
        }
        destructive={isActive}
        mutation={setActive}
        value={{ isActive: !isActive }}
      />
    </div>
  );
}
