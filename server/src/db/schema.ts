import { serial, text, pgTable, timestamp, numeric, integer, boolean, pgEnum } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Enums
export const businessTypeEnum = pgEnum('business_type', ['tutor', 'shop', 'trainer']);
export const sessionStatusEnum = pgEnum('session_status', ['scheduled', 'completed', 'cancelled', 'rescheduled']);
export const paymentStatusEnum = pgEnum('payment_status', ['pending', 'paid', 'overdue', 'cancelled']);

// Users/Business table
export const usersTable = pgTable('users', {
  id: serial('id').primaryKey(),
  phone_number: text('phone_number').notNull().unique(),
  business_type: businessTypeEnum('business_type').notNull(),
  business_name: text('business_name').notNull(),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// OTP table for authentication
export const otpsTable = pgTable('otps', {
  id: serial('id').primaryKey(),
  phone_number: text('phone_number').notNull(),
  code: text('code').notNull(),
  expires_at: timestamp('expires_at').notNull(),
  verified: boolean('verified').default(false).notNull(),
  created_at: timestamp('created_at').defaultNow().notNull()
});

// Clients table
export const clientsTable = pgTable('clients', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').references(() => usersTable.id).notNull(),
  name: text('name').notNull(),
  phone: text('phone'),
  email: text('email'),
  created_at: timestamp('created_at').defaultNow().notNull()
});

// Services table
export const servicesTable = pgTable('services', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').references(() => usersTable.id).notNull(),
  name: text('name').notNull(),
  default_price: numeric('default_price', { precision: 10, scale: 2 }),
  default_duration: integer('default_duration'), // in minutes
  created_at: timestamp('created_at').defaultNow().notNull()
});

// Sessions/Bookings table
export const sessionsTable = pgTable('sessions', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').references(() => usersTable.id).notNull(),
  client_id: integer('client_id').references(() => clientsTable.id).notNull(),
  service_id: integer('service_id').references(() => servicesTable.id).notNull(),
  date: timestamp('date').notNull(),
  start_time: text('start_time').notNull(), // HH:MM format
  duration: integer('duration').notNull(), // in minutes
  price: numeric('price', { precision: 10, scale: 2 }).notNull(),
  location: text('location'),
  status: sessionStatusEnum('status').default('scheduled').notNull(),
  notes: text('notes'),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// Invoices table
export const invoicesTable = pgTable('invoices', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').references(() => usersTable.id).notNull(),
  client_id: integer('client_id').references(() => clientsTable.id).notNull(),
  invoice_number: text('invoice_number').notNull().unique(),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  tax_amount: numeric('tax_amount', { precision: 10, scale: 2 }),
  total_amount: numeric('total_amount', { precision: 10, scale: 2 }).notNull(),
  due_date: timestamp('due_date').notNull(),
  status: paymentStatusEnum('status').default('pending').notNull(),
  pdf_path: text('pdf_path'),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// Invoice line items table
export const invoiceLineItemsTable = pgTable('invoice_line_items', {
  id: serial('id').primaryKey(),
  invoice_id: integer('invoice_id').references(() => invoicesTable.id).notNull(),
  session_id: integer('session_id').references(() => sessionsTable.id), // Can be null for custom items
  description: text('description').notNull(),
  quantity: integer('quantity').notNull(),
  unit_price: numeric('unit_price', { precision: 10, scale: 2 }).notNull(),
  total: numeric('total', { precision: 10, scale: 2 }).notNull()
});

// Relations
export const usersRelations = relations(usersTable, ({ many }) => ({
  clients: many(clientsTable),
  services: many(servicesTable),
  sessions: many(sessionsTable),
  invoices: many(invoicesTable)
}));

export const clientsRelations = relations(clientsTable, ({ one, many }) => ({
  user: one(usersTable, {
    fields: [clientsTable.user_id],
    references: [usersTable.id]
  }),
  sessions: many(sessionsTable),
  invoices: many(invoicesTable)
}));

export const servicesRelations = relations(servicesTable, ({ one, many }) => ({
  user: one(usersTable, {
    fields: [servicesTable.user_id],
    references: [usersTable.id]
  }),
  sessions: many(sessionsTable)
}));

export const sessionsRelations = relations(sessionsTable, ({ one, many }) => ({
  user: one(usersTable, {
    fields: [sessionsTable.user_id],
    references: [usersTable.id]
  }),
  client: one(clientsTable, {
    fields: [sessionsTable.client_id],
    references: [clientsTable.id]
  }),
  service: one(servicesTable, {
    fields: [sessionsTable.service_id],
    references: [servicesTable.id]
  }),
  invoiceLineItems: many(invoiceLineItemsTable)
}));

export const invoicesRelations = relations(invoicesTable, ({ one, many }) => ({
  user: one(usersTable, {
    fields: [invoicesTable.user_id],
    references: [usersTable.id]
  }),
  client: one(clientsTable, {
    fields: [invoicesTable.client_id],
    references: [clientsTable.id]
  }),
  lineItems: many(invoiceLineItemsTable)
}));

export const invoiceLineItemsRelations = relations(invoiceLineItemsTable, ({ one }) => ({
  invoice: one(invoicesTable, {
    fields: [invoiceLineItemsTable.invoice_id],
    references: [invoicesTable.id]
  }),
  session: one(sessionsTable, {
    fields: [invoiceLineItemsTable.session_id],
    references: [sessionsTable.id]
  })
}));

// TypeScript types for the table schemas
export type User = typeof usersTable.$inferSelect;
export type NewUser = typeof usersTable.$inferInsert;

export type OTP = typeof otpsTable.$inferSelect;
export type NewOTP = typeof otpsTable.$inferInsert;

export type Client = typeof clientsTable.$inferSelect;
export type NewClient = typeof clientsTable.$inferInsert;

export type Service = typeof servicesTable.$inferSelect;
export type NewService = typeof servicesTable.$inferInsert;

export type Session = typeof sessionsTable.$inferSelect;
export type NewSession = typeof sessionsTable.$inferInsert;

export type Invoice = typeof invoicesTable.$inferSelect;
export type NewInvoice = typeof invoicesTable.$inferInsert;

export type InvoiceLineItem = typeof invoiceLineItemsTable.$inferSelect;
export type NewInvoiceLineItem = typeof invoiceLineItemsTable.$inferInsert;

// Export all tables for relation queries
export const tables = {
  users: usersTable,
  otps: otpsTable,
  clients: clientsTable,
  services: servicesTable,
  sessions: sessionsTable,
  invoices: invoicesTable,
  invoiceLineItems: invoiceLineItemsTable
};