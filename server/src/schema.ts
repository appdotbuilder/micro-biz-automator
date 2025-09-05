import { z } from 'zod';

// Business types enum
export const businessTypeSchema = z.enum(['tutor', 'shop', 'trainer']);
export type BusinessType = z.infer<typeof businessTypeSchema>;

// User/Business schema
export const userSchema = z.object({
  id: z.number(),
  phone_number: z.string(),
  business_type: businessTypeSchema,
  business_name: z.string(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type User = z.infer<typeof userSchema>;

// Input schemas for user management
export const createUserInputSchema = z.object({
  phone_number: z.string(),
  business_type: businessTypeSchema,
  business_name: z.string()
});

export type CreateUserInput = z.infer<typeof createUserInputSchema>;

export const loginInputSchema = z.object({
  phone_number: z.string(),
  otp_code: z.string()
});

export type LoginInput = z.infer<typeof loginInputSchema>;

// Client schema
export const clientSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  name: z.string(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  created_at: z.coerce.date()
});

export type Client = z.infer<typeof clientSchema>;

export const createClientInputSchema = z.object({
  user_id: z.number(),
  name: z.string(),
  phone: z.string().nullable(),
  email: z.string().nullable()
});

export type CreateClientInput = z.infer<typeof createClientInputSchema>;

// Service schema
export const serviceSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  name: z.string(),
  default_price: z.number().nullable(),
  default_duration: z.number().int().nullable(), // in minutes
  created_at: z.coerce.date()
});

export type Service = z.infer<typeof serviceSchema>;

export const createServiceInputSchema = z.object({
  user_id: z.number(),
  name: z.string(),
  default_price: z.number().positive().nullable(),
  default_duration: z.number().int().positive().nullable()
});

export type CreateServiceInput = z.infer<typeof createServiceInputSchema>;

// Session/Booking status enum
export const sessionStatusSchema = z.enum(['scheduled', 'completed', 'cancelled', 'rescheduled']);
export type SessionStatus = z.infer<typeof sessionStatusSchema>;

// Session/Booking schema
export const sessionSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  client_id: z.number(),
  service_id: z.number(),
  date: z.coerce.date(),
  start_time: z.string(), // HH:MM format
  duration: z.number().int(), // in minutes
  price: z.number(),
  location: z.string().nullable(),
  status: sessionStatusSchema,
  notes: z.string().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Session = z.infer<typeof sessionSchema>;

export const createSessionInputSchema = z.object({
  user_id: z.number(),
  client_id: z.number(),
  service_id: z.number(),
  date: z.coerce.date(),
  start_time: z.string(),
  duration: z.number().int().positive(),
  price: z.number().positive(),
  location: z.string().nullable(),
  notes: z.string().nullable()
});

export type CreateSessionInput = z.infer<typeof createSessionInputSchema>;

export const updateSessionInputSchema = z.object({
  id: z.number(),
  date: z.coerce.date().optional(),
  start_time: z.string().optional(),
  duration: z.number().int().positive().optional(),
  price: z.number().positive().optional(),
  location: z.string().nullable().optional(),
  status: sessionStatusSchema.optional(),
  notes: z.string().nullable().optional()
});

export type UpdateSessionInput = z.infer<typeof updateSessionInputSchema>;

// Payment status enum
export const paymentStatusSchema = z.enum(['pending', 'paid', 'overdue', 'cancelled']);
export type PaymentStatus = z.infer<typeof paymentStatusSchema>;

// Invoice schema
export const invoiceSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  client_id: z.number(),
  invoice_number: z.string(),
  amount: z.number(),
  tax_amount: z.number().nullable(),
  total_amount: z.number(),
  due_date: z.coerce.date(),
  status: paymentStatusSchema,
  pdf_path: z.string().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Invoice = z.infer<typeof invoiceSchema>;

export const createInvoiceInputSchema = z.object({
  user_id: z.number(),
  client_id: z.number(),
  session_ids: z.array(z.number()), // Sessions to include in invoice
  due_date: z.coerce.date(),
  tax_amount: z.number().nullable()
});

export type CreateInvoiceInput = z.infer<typeof createInvoiceInputSchema>;

// Invoice line item schema
export const invoiceLineItemSchema = z.object({
  id: z.number(),
  invoice_id: z.number(),
  session_id: z.number().nullable(), // Can be null for custom items
  description: z.string(),
  quantity: z.number().int(),
  unit_price: z.number(),
  total: z.number()
});

export type InvoiceLineItem = z.infer<typeof invoiceLineItemSchema>;

// Dashboard data schemas
export const todayScheduleSchema = z.object({
  sessions: z.array(sessionSchema),
  total_earnings_today: z.number()
});

export type TodaySchedule = z.infer<typeof todayScheduleSchema>;

export const outstandingPaymentsSchema = z.object({
  invoices: z.array(invoiceSchema),
  total_outstanding: z.number()
});

export type OutstandingPayments = z.infer<typeof outstandingPaymentsSchema>;

export const dashboardDataSchema = z.object({
  today_schedule: todayScheduleSchema,
  outstanding_payments: outstandingPaymentsSchema
});

export type DashboardData = z.infer<typeof dashboardDataSchema>;

// Reports schema
export const weeklyReportSchema = z.object({
  week_start: z.coerce.date(),
  week_end: z.coerce.date(),
  total_earnings: z.number(),
  total_pending: z.number(),
  completed_sessions: z.number(),
  cancelled_sessions: z.number(),
  daily_breakdown: z.array(z.object({
    date: z.coerce.date(),
    earnings: z.number(),
    sessions_count: z.number()
  }))
});

export type WeeklyReport = z.infer<typeof weeklyReportSchema>;

// OTP verification (for auth flow)
export const otpSchema = z.object({
  id: z.number(),
  phone_number: z.string(),
  code: z.string(),
  expires_at: z.coerce.date(),
  verified: z.boolean(),
  created_at: z.coerce.date()
});

export type OTP = z.infer<typeof otpSchema>;

export const sendOtpInputSchema = z.object({
  phone_number: z.string()
});

export type SendOtpInput = z.infer<typeof sendOtpInputSchema>;

// Query input schemas
export const getSessionsInputSchema = z.object({
  user_id: z.number(),
  date_from: z.coerce.date().optional(),
  date_to: z.coerce.date().optional(),
  status: sessionStatusSchema.optional(),
  client_id: z.number().optional()
});

export type GetSessionsInput = z.infer<typeof getSessionsInputSchema>;

export const getInvoicesInputSchema = z.object({
  user_id: z.number(),
  status: paymentStatusSchema.optional(),
  client_id: z.number().optional()
});

export type GetInvoicesInput = z.infer<typeof getInvoicesInputSchema>;