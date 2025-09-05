import { initTRPC } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import 'dotenv/config';
import cors from 'cors';
import superjson from 'superjson';

// Import schema types
import { 
  sendOtpInputSchema,
  loginInputSchema,
  createUserInputSchema,
  createClientInputSchema,
  createServiceInputSchema,
  createSessionInputSchema,
  updateSessionInputSchema,
  getSessionsInputSchema,
  createInvoiceInputSchema,
  getInvoicesInputSchema
} from './schema';

// Import handlers
import { sendOtp } from './handlers/send_otp';
import { verifyLogin } from './handlers/verify_login';
import { createUser } from './handlers/create_user';
import { getDashboardData } from './handlers/get_dashboard_data';
import { createClient } from './handlers/create_client';
import { getClients } from './handlers/get_clients';
import { createService } from './handlers/create_service';
import { getServices } from './handlers/get_services';
import { createSession } from './handlers/create_session';
import { updateSession } from './handlers/update_session';
import { getSessions } from './handlers/get_sessions';
import { createInvoice } from './handlers/create_invoice';
import { getInvoices } from './handlers/get_invoices';
import { generateInvoicePdf } from './handlers/generate_invoice_pdf';
import { getWeeklyReport } from './handlers/get_weekly_report';
import { exportReportCsv } from './handlers/export_report_csv';
import { z } from 'zod';

const t = initTRPC.create({
  transformer: superjson,
});

const publicProcedure = t.procedure;
const router = t.router;

const appRouter = router({
  // Health check
  healthcheck: publicProcedure.query(() => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }),

  // Authentication routes
  sendOtp: publicProcedure
    .input(sendOtpInputSchema)
    .mutation(({ input }) => sendOtp(input)),

  verifyLogin: publicProcedure
    .input(loginInputSchema)
    .mutation(({ input }) => verifyLogin(input)),

  createUser: publicProcedure
    .input(createUserInputSchema)
    .mutation(({ input }) => createUser(input)),

  // Dashboard routes
  getDashboardData: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(({ input }) => getDashboardData(input.userId)),

  // Client management routes
  createClient: publicProcedure
    .input(createClientInputSchema)
    .mutation(({ input }) => createClient(input)),

  getClients: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(({ input }) => getClients(input.userId)),

  // Service management routes
  createService: publicProcedure
    .input(createServiceInputSchema)
    .mutation(({ input }) => createService(input)),

  getServices: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(({ input }) => getServices(input.userId)),

  // Session/Booking management routes
  createSession: publicProcedure
    .input(createSessionInputSchema)
    .mutation(({ input }) => createSession(input)),

  updateSession: publicProcedure
    .input(updateSessionInputSchema)
    .mutation(({ input }) => updateSession(input)),

  getSessions: publicProcedure
    .input(getSessionsInputSchema)
    .query(({ input }) => getSessions(input)),

  // Invoice/Payment management routes
  createInvoice: publicProcedure
    .input(createInvoiceInputSchema)
    .mutation(({ input }) => createInvoice(input)),

  getInvoices: publicProcedure
    .input(getInvoicesInputSchema)
    .query(({ input }) => getInvoices(input)),

  generateInvoicePdf: publicProcedure
    .input(z.object({ invoiceId: z.number() }))
    .mutation(({ input }) => generateInvoicePdf(input.invoiceId)),

  // Reports routes
  getWeeklyReport: publicProcedure
    .input(z.object({ 
      userId: z.number(), 
      weekStart: z.coerce.date() 
    }))
    .query(({ input }) => getWeeklyReport(input.userId, input.weekStart)),

  exportReportCsv: publicProcedure
    .input(z.object({ 
      userId: z.number(), 
      weekStart: z.coerce.date() 
    }))
    .mutation(({ input }) => exportReportCsv(input.userId, input.weekStart)),
});

export type AppRouter = typeof appRouter;

async function start() {
  const port = process.env['SERVER_PORT'] || 2022;
  const server = createHTTPServer({
    middleware: (req, res, next) => {
      cors()(req, res, next);
    },
    router: appRouter,
    createContext() {
      return {};
    },
  });
  server.listen(port);
  console.log(`TRPC server listening at port: ${port}`);
}

start();