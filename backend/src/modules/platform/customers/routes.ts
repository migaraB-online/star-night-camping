import {
  type Customer,
  customerDetailsSchema,
  type CustomerList,
  customerQuerySchema,
  customerStatusSchema,
} from '@star-night/shared';
import { type Request, Router } from 'express';
import { z } from 'zod';
import { inBackground } from '../../../lib/background.js';
import { parseRequest } from '../../../lib/parse-request.js';
import { allow, currentUser } from '../access.js';
import { type EmailLinkOptions, sendVerifyEmail } from '../auth/email-links.service.js';
import { listCustomers, setCustomerActive, updateCustomer } from './customers.service.js';

const customerId = (req: Request) => parseRequest(z.object({ id: z.uuid() }), req.params).id;

export function customersRouter(options: EmailLinkOptions) {
  const { db } = options;
  const router = Router();
  router.use('/admin/customers', allow('customer:manage'));

  router.get('/admin/customers', async (req, res) => {
    const query = parseRequest(customerQuerySchema, req.query);
    res.json((await listCustomers(db, query)) satisfies CustomerList);
  });

  router.put('/admin/customers/:id', async (req, res) => {
    const details = parseRequest(customerDetailsSchema, req.body);
    const { customer, emailChanged } = await updateCustomer(
      db,
      customerId(req),
      details,
      currentUser(req).id,
    );
    res.json(customer satisfies Customer);
    if (!emailChanged || !customer.isActive) return;
    // The change is saved. If this email fails, the customer can ask for another one.
    inBackground(sendVerifyEmail(options, { ...customer, role: 'CUSTOMER' }), (error) =>
      req.log.error({ err: error }, 'Could not send the confirm email'),
    );
  });

  router.put('/admin/customers/:id/status', async (req, res) => {
    const { isActive } = parseRequest(customerStatusSchema, req.body);
    const customer = await setCustomerActive(db, customerId(req), isActive, currentUser(req).id);
    res.json(customer satisfies Customer);
  });

  return router;
}
