import { reportFileName, reportQuerySchema } from '@star-night/shared';
import { Router } from 'express';
import { parseRequest } from '../../../lib/parse-request.js';
import type { Database } from '../../../lib/prisma.js';
import { allow } from '../access.js';
import { createReportExcel } from './report-excel.js';
import { createReportPdf } from './report-pdf.js';
import { getReport } from './reports.service.js';

export function reportsRouter({ db }: { db: Database }) {
  const router = Router();
  router.get('/admin/reports', allow('report:view'), async (req, res) => {
    res.json(await getReport(db, parseRequest(reportQuerySchema, req.query)));
  });
  router.get('/admin/reports/pdf', allow('report:view'), async (req, res) => {
    const query = parseRequest(reportQuerySchema, req.query);
    const pdf = await createReportPdf(await getReport(db, query));
    res.attachment(reportFileName(query, 'pdf')).send(pdf);
  });
  router.get('/admin/reports/excel', allow('report:view'), async (req, res) => {
    const query = parseRequest(reportQuerySchema, req.query);
    const excel = await createReportExcel(await getReport(db, query));
    res.attachment(reportFileName(query, 'xlsx')).send(excel);
  });
  return router;
}
