import {
  type AddedStaff,
  addStaffSchema,
  type Ok,
  type StaffList,
  type StaffMember,
  staffQuerySchema,
  staffRoleSchema,
  staffStatusSchema,
} from '@star-night/shared';
import { type Request, Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../../lib/app-error.js';
import { parseRequest } from '../../../lib/parse-request.js';
import { allow, currentUser } from '../access.js';
import { type EmailLinkOptions, sendStaffLink } from '../auth/email-links.service.js';
import { addStaff, findInvited, listStaff, setStaffActive, setStaffRole } from './staff.service.js';

/** In small letters, like our own ids. The database also finds an id in capitals, but `===` does not. */
const staffId = (req: Request) =>
  parseRequest(z.object({ id: z.uuid().toLowerCase() }), req.params).id;

export function staffRouter(options: EmailLinkOptions) {
  const { db } = options;
  const router = Router();
  router.use('/admin/staff', allow('staff:manage'));

  router.get('/admin/staff', async (req, res) => {
    const query = parseRequest(staffQuerySchema, req.query);
    res.json((await listStaff(db, query)) satisfies StaffList);
  });

  router.post('/admin/staff', async (req, res) => {
    const member = await addStaff(db, parseRequest(addStaffSchema, req.body), currentUser(req).id);
    // They are added now. If the email fails, the owner hears it and can send the link again.
    const linkSent = await sendStaffLink(options, member).catch((error: unknown) => {
      req.log.error({ err: error }, 'Could not send the staff email');
      return false;
    });
    res.status(201).json({ member, linkSent } satisfies AddedStaff);
  });

  router.post('/admin/staff/:id/link', async (req, res) => {
    const member = await findInvited(db, staffId(req));
    const sent = await sendStaffLink(options, member).catch((error: unknown) => {
      req.log.error({ err: error }, 'Could not send the staff email');
      throw new AppError('INTERNAL_ERROR', 'The email could not be sent. Please try again later.');
    });
    if (!sent) {
      throw new AppError(
        'RATE_LIMITED',
        'We already sent a few emails. Please try again in 15 minutes.',
      );
    }
    res.json({ ok: true } satisfies Ok);
  });

  router.put('/admin/staff/:id/role', async (req, res) => {
    const { role } = parseRequest(staffRoleSchema, req.body);
    const member = await setStaffRole(db, staffId(req), role, currentUser(req).id);
    res.json(member satisfies StaffMember);
  });

  router.put('/admin/staff/:id/status', async (req, res) => {
    const { isActive } = parseRequest(staffStatusSchema, req.body);
    const member = await setStaffActive(db, staffId(req), isActive, currentUser(req).id);
    res.json(member satisfies StaffMember);
  });

  return router;
}
