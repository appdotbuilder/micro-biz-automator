import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { 
  usersTable, 
  clientsTable, 
  servicesTable, 
  sessionsTable, 
  invoicesTable, 
  invoiceLineItemsTable 
} from '../db/schema';
import { type CreateInvoiceInput } from '../schema';
import { createInvoice } from '../handlers/create_invoice';
import { eq } from 'drizzle-orm';

describe('createInvoice', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let userId: number;
  let clientId: number;
  let serviceId: number;
  let sessionIds: number[];

  beforeEach(async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        phone_number: '+1234567890',
        business_type: 'tutor',
        business_name: 'Test Tutoring Business'
      })
      .returning()
      .execute();
    userId = userResult[0].id;

    // Create test client
    const clientResult = await db.insert(clientsTable)
      .values({
        user_id: userId,
        name: 'Test Client',
        phone: '+0987654321',
        email: 'client@test.com'
      })
      .returning()
      .execute();
    clientId = clientResult[0].id;

    // Create test service
    const serviceResult = await db.insert(servicesTable)
      .values({
        user_id: userId,
        name: 'Math Tutoring',
        default_price: '50.00',
        default_duration: 60
      })
      .returning()
      .execute();
    serviceId = serviceResult[0].id;

    // Create completed test sessions
    const session1Result = await db.insert(sessionsTable)
      .values({
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-15'),
        start_time: '10:00',
        duration: 60,
        price: '50.00',
        location: 'Online',
        status: 'completed',
        notes: 'First session'
      })
      .returning()
      .execute();

    const session2Result = await db.insert(sessionsTable)
      .values({
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-16'),
        start_time: '14:00',
        duration: 90,
        price: '75.00',
        location: 'Library',
        status: 'completed',
        notes: 'Second session'
      })
      .returning()
      .execute();

    sessionIds = [session1Result[0].id, session2Result[0].id];
  });

  it('should create an invoice for completed sessions', async () => {
    const testInput: CreateInvoiceInput = {
      user_id: userId,
      client_id: clientId,
      session_ids: sessionIds,
      due_date: new Date('2024-02-15'),
      tax_amount: 12.50
    };

    const result = await createInvoice(testInput);

    // Verify invoice properties
    expect(result.user_id).toEqual(userId);
    expect(result.client_id).toEqual(clientId);
    expect(result.amount).toEqual(125.00); // 50 + 75
    expect(result.tax_amount).toEqual(12.50);
    expect(result.total_amount).toEqual(137.50); // 125 + 12.50
    expect(result.due_date).toEqual(testInput.due_date);
    expect(result.status).toEqual('pending');
    expect(result.invoice_number).toMatch(/^INV-\d+-\d+$/);
    expect(result.pdf_path).toBeNull();
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save invoice to database', async () => {
    const testInput: CreateInvoiceInput = {
      user_id: userId,
      client_id: clientId,
      session_ids: sessionIds,
      due_date: new Date('2024-02-15'),
      tax_amount: null
    };

    const result = await createInvoice(testInput);

    // Verify invoice was saved
    const invoices = await db.select()
      .from(invoicesTable)
      .where(eq(invoicesTable.id, result.id))
      .execute();

    expect(invoices).toHaveLength(1);
    expect(invoices[0].user_id).toEqual(userId);
    expect(invoices[0].client_id).toEqual(clientId);
    expect(parseFloat(invoices[0].amount)).toEqual(125.00);
    expect(invoices[0].tax_amount).toBeNull();
    expect(parseFloat(invoices[0].total_amount)).toEqual(125.00);
    expect(invoices[0].status).toEqual('pending');
  });

  it('should create line items for each session', async () => {
    const testInput: CreateInvoiceInput = {
      user_id: userId,
      client_id: clientId,
      session_ids: sessionIds,
      due_date: new Date('2024-02-15'),
      tax_amount: 10.00
    };

    const result = await createInvoice(testInput);

    // Verify line items were created
    const lineItems = await db.select()
      .from(invoiceLineItemsTable)
      .where(eq(invoiceLineItemsTable.invoice_id, result.id))
      .execute();

    expect(lineItems).toHaveLength(2);
    
    // Sort by session_id for consistent testing
    lineItems.sort((a, b) => a.session_id! - b.session_id!);
    
    expect(lineItems[0].session_id).toEqual(sessionIds[0]);
    expect(lineItems[0].description).toContain('2024-01-15');
    expect(lineItems[0].description).toContain('10:00');
    expect(lineItems[0].quantity).toEqual(1);
    expect(parseFloat(lineItems[0].unit_price)).toEqual(50.00);
    expect(parseFloat(lineItems[0].total)).toEqual(50.00);

    expect(lineItems[1].session_id).toEqual(sessionIds[1]);
    expect(lineItems[1].description).toContain('2024-01-16');
    expect(lineItems[1].description).toContain('14:00');
    expect(lineItems[1].quantity).toEqual(1);
    expect(parseFloat(lineItems[1].unit_price)).toEqual(75.00);
    expect(parseFloat(lineItems[1].total)).toEqual(75.00);
  });

  it('should handle invoice without tax', async () => {
    const testInput: CreateInvoiceInput = {
      user_id: userId,
      client_id: clientId,
      session_ids: sessionIds,
      due_date: new Date('2024-02-15'),
      tax_amount: null
    };

    const result = await createInvoice(testInput);

    expect(result.amount).toEqual(125.00);
    expect(result.tax_amount).toBeNull();
    expect(result.total_amount).toEqual(125.00);
  });

  it('should generate unique invoice numbers', async () => {
    const testInput1: CreateInvoiceInput = {
      user_id: userId,
      client_id: clientId,
      session_ids: [sessionIds[0]],
      due_date: new Date('2024-02-15'),
      tax_amount: null
    };

    const testInput2: CreateInvoiceInput = {
      user_id: userId,
      client_id: clientId,
      session_ids: [sessionIds[1]],
      due_date: new Date('2024-02-16'),
      tax_amount: null
    };

    const result1 = await createInvoice(testInput1);
    const result2 = await createInvoice(testInput2);

    expect(result1.invoice_number).not.toEqual(result2.invoice_number);
    expect(result1.invoice_number).toMatch(/^INV-\d+-\d+$/);
    expect(result2.invoice_number).toMatch(/^INV-\d+-\d+$/);
  });

  it('should throw error if user does not exist', async () => {
    const testInput: CreateInvoiceInput = {
      user_id: 99999,
      client_id: clientId,
      session_ids: sessionIds,
      due_date: new Date('2024-02-15'),
      tax_amount: null
    };

    expect(createInvoice(testInput)).rejects.toThrow(/user not found/i);
  });

  it('should throw error if client does not belong to user', async () => {
    // Create another user
    const otherUserResult = await db.insert(usersTable)
      .values({
        phone_number: '+1111111111',
        business_type: 'trainer',
        business_name: 'Other Business'
      })
      .returning()
      .execute();

    const testInput: CreateInvoiceInput = {
      user_id: otherUserResult[0].id,
      client_id: clientId,
      session_ids: sessionIds,
      due_date: new Date('2024-02-15'),
      tax_amount: null
    };

    expect(createInvoice(testInput)).rejects.toThrow(/client not found or does not belong to user/i);
  });

  it('should throw error if no completed sessions found', async () => {
    const testInput: CreateInvoiceInput = {
      user_id: userId,
      client_id: clientId,
      session_ids: [99999],
      due_date: new Date('2024-02-15'),
      tax_amount: null
    };

    expect(createInvoice(testInput)).rejects.toThrow(/no completed sessions found/i);
  });

  it('should throw error if sessions are not completed', async () => {
    // Create a scheduled session
    const scheduledSessionResult = await db.insert(sessionsTable)
      .values({
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-17'),
        start_time: '16:00',
        duration: 60,
        price: '50.00',
        location: 'Online',
        status: 'scheduled',
        notes: 'Future session'
      })
      .returning()
      .execute();

    const testInput: CreateInvoiceInput = {
      user_id: userId,
      client_id: clientId,
      session_ids: [scheduledSessionResult[0].id],
      due_date: new Date('2024-02-15'),
      tax_amount: null
    };

    expect(createInvoice(testInput)).rejects.toThrow(/no completed sessions found/i);
  });

  it('should throw error if some sessions do not exist', async () => {
    const testInput: CreateInvoiceInput = {
      user_id: userId,
      client_id: clientId,
      session_ids: [sessionIds[0], 99999],
      due_date: new Date('2024-02-15'),
      tax_amount: null
    };

    expect(createInvoice(testInput)).rejects.toThrow(/some sessions not found or not completed/i);
  });

  it('should handle single session invoice', async () => {
    const testInput: CreateInvoiceInput = {
      user_id: userId,
      client_id: clientId,
      session_ids: [sessionIds[0]],
      due_date: new Date('2024-02-15'),
      tax_amount: 5.00
    };

    const result = await createInvoice(testInput);

    expect(result.amount).toEqual(50.00);
    expect(result.tax_amount).toEqual(5.00);
    expect(result.total_amount).toEqual(55.00);

    // Verify only one line item
    const lineItems = await db.select()
      .from(invoiceLineItemsTable)
      .where(eq(invoiceLineItemsTable.invoice_id, result.id))
      .execute();

    expect(lineItems).toHaveLength(1);
  });
});