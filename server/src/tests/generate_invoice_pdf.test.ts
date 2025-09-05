import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, clientsTable, servicesTable, invoicesTable, invoiceLineItemsTable, sessionsTable } from '../db/schema';
import { generateInvoicePdf } from '../handlers/generate_invoice_pdf';
import { eq } from 'drizzle-orm';

describe('generateInvoicePdf', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testUser: any;
  let testClient: any;
  let testService: any;
  let testSession: any;
  let testInvoice: any;

  beforeEach(async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        phone_number: '+911234567890',
        business_type: 'tutor',
        business_name: 'Math Tutoring Services'
      })
      .returning()
      .execute();
    testUser = userResult[0];

    // Create test client
    const clientResult = await db.insert(clientsTable)
      .values({
        user_id: testUser.id,
        name: 'John Doe',
        phone: '+919876543210',
        email: 'john@example.com'
      })
      .returning()
      .execute();
    testClient = clientResult[0];

    // Create test service
    const serviceResult = await db.insert(servicesTable)
      .values({
        user_id: testUser.id,
        name: 'Math Lesson',
        default_price: '50.00',
        default_duration: 60
      })
      .returning()
      .execute();
    testService = serviceResult[0];

    // Create test session
    const sessionResult = await db.insert(sessionsTable)
      .values({
        user_id: testUser.id,
        client_id: testClient.id,
        service_id: testService.id,
        date: new Date('2024-01-15'),
        start_time: '10:00',
        duration: 60,
        price: '50.00',
        status: 'completed'
      })
      .returning()
      .execute();
    testSession = sessionResult[0];

    // Create test invoice
    const invoiceResult = await db.insert(invoicesTable)
      .values({
        user_id: testUser.id,
        client_id: testClient.id,
        invoice_number: 'INV-2024-001',
        amount: '50.00',
        tax_amount: '5.00',
        total_amount: '55.00',
        due_date: new Date('2024-01-30'),
        status: 'pending'
      })
      .returning()
      .execute();
    testInvoice = invoiceResult[0];

    // Create test line item
    await db.insert(invoiceLineItemsTable)
      .values({
        invoice_id: testInvoice.id,
        session_id: testSession.id,
        description: 'Math Lesson - 60 minutes',
        quantity: 1,
        unit_price: '50.00',
        total: '50.00'
      })
      .execute();
  });

  it('should generate PDF path and QR code for valid invoice', async () => {
    const result = await generateInvoicePdf(testInvoice.id);

    // Verify PDF path structure
    expect(result.pdf_path).toMatch(/^\/invoices\/Math_Tutoring_Services\/INV-2024-001_John_Doe_\d{4}-\d{2}-\d{2}\.pdf$/);
    expect(result.pdf_path).toContain('Math_Tutoring_Services');
    expect(result.pdf_path).toContain('John_Doe');
    expect(result.pdf_path).toContain('INV-2024-001');

    // Verify QR code data structure
    expect(result.qr_code_data).toMatch(/^upi:\/\/pay\?/);
    expect(result.qr_code_data).toContain('pa=911234567890@paytm');
    expect(result.qr_code_data).toContain('pn=Math%20Tutoring%20Services');
    expect(result.qr_code_data).toContain('am=55');
    expect(result.qr_code_data).toContain('cu=INR');
    expect(result.qr_code_data).toContain('tn=Invoice%20INV-2024-001');
  });

  it('should handle business names with special characters', async () => {
    // Update business name with special characters
    await db.update(usersTable)
      .set({ business_name: 'Joe\'s "Best" Tutoring & More!' })
      .where(eq(usersTable.id, testUser.id))
      .execute();

    const result = await generateInvoicePdf(testInvoice.id);

    // Verify special characters are sanitized in path
    expect(result.pdf_path).toContain('Joe_s__Best__Tutoring___More_');
    expect(result.pdf_path).not.toContain('\'');
    expect(result.pdf_path).not.toContain('"');
    expect(result.pdf_path).not.toContain('&');

    // Verify business name is properly encoded in QR code
    expect(result.qr_code_data).toContain('pn=Joe\'s%20%22Best%22%20Tutoring%20%26%20More!');
  });

  it('should handle client names with special characters', async () => {
    // Update client name with special characters
    await db.update(clientsTable)
      .set({ name: 'María José-Smith' })
      .where(eq(clientsTable.id, testClient.id))
      .execute();

    const result = await generateInvoicePdf(testInvoice.id);

    // Verify special characters are sanitized in path
    expect(result.pdf_path).toContain('Mar_a_Jos__Smith');
    expect(result.pdf_path).not.toContain('í');
    expect(result.pdf_path).not.toContain('é');
  });

  it('should handle different invoice amounts correctly', async () => {
    // Create invoice with decimal amount
    const invoiceResult = await db.insert(invoicesTable)
      .values({
        user_id: testUser.id,
        client_id: testClient.id,
        invoice_number: 'INV-2024-002',
        amount: '123.45',
        tax_amount: '12.35',
        total_amount: '135.80',
        due_date: new Date('2024-01-30'),
        status: 'pending'
      })
      .returning()
      .execute();

    const result = await generateInvoicePdf(invoiceResult[0].id);

    // Verify amount is correctly included in QR code
    expect(result.qr_code_data).toContain('am=135.8');
  });

  it('should handle invoices with no tax amount', async () => {
    // Create invoice with no tax
    const invoiceResult = await db.insert(invoicesTable)
      .values({
        user_id: testUser.id,
        client_id: testClient.id,
        invoice_number: 'INV-2024-003',
        amount: '100.00',
        tax_amount: null,
        total_amount: '100.00',
        due_date: new Date('2024-01-30'),
        status: 'pending'
      })
      .returning()
      .execute();

    const result = await generateInvoicePdf(invoiceResult[0].id);

    // Should still generate valid result
    expect(result.pdf_path).toBeDefined();
    expect(result.qr_code_data).toContain('am=100');
  });

  it('should generate UPI ID from phone number correctly', async () => {
    // Create user with different phone format
    const userResult = await db.insert(usersTable)
      .values({
        phone_number: '+91-98765-43210',
        business_type: 'shop',
        business_name: 'Test Shop'
      })
      .returning()
      .execute();

    const clientResult = await db.insert(clientsTable)
      .values({
        user_id: userResult[0].id,
        name: 'Test Client',
        phone: '+919999999999'
      })
      .returning()
      .execute();

    const invoiceResult = await db.insert(invoicesTable)
      .values({
        user_id: userResult[0].id,
        client_id: clientResult[0].id,
        invoice_number: 'INV-2024-004',
        amount: '50.00',
        total_amount: '50.00',
        due_date: new Date('2024-01-30'),
        status: 'pending'
      })
      .returning()
      .execute();

    const result = await generateInvoicePdf(invoiceResult[0].id);

    // Verify phone number is cleaned for UPI ID
    expect(result.qr_code_data).toContain('pa=919876543210@paytm');
    expect(result.qr_code_data).not.toContain('+');
  });

  it('should throw error for non-existent invoice', async () => {
    await expect(generateInvoicePdf(99999))
      .rejects.toThrow(/Invoice with id 99999 not found/i);
  });

  it('should handle invoices with line items but no sessions', async () => {
    // Create line item without session reference (custom item)
    await db.insert(invoiceLineItemsTable)
      .values({
        invoice_id: testInvoice.id,
        session_id: null,
        description: 'Custom consultation fee',
        quantity: 1,
        unit_price: '25.00',
        total: '25.00'
      })
      .execute();

    const result = await generateInvoicePdf(testInvoice.id);

    // Should still generate valid result
    expect(result.pdf_path).toBeDefined();
    expect(result.qr_code_data).toBeDefined();
    expect(result.qr_code_data).toContain('am=55'); // Original total amount
  });

  it('should generate unique PDF paths for same day invoices', async () => {
    // Create another invoice for same client on same day
    const invoiceResult = await db.insert(invoicesTable)
      .values({
        user_id: testUser.id,
        client_id: testClient.id,
        invoice_number: 'INV-2024-005',
        amount: '75.00',
        total_amount: '75.00',
        due_date: new Date('2024-01-30'),
        status: 'pending'
      })
      .returning()
      .execute();

    const result1 = await generateInvoicePdf(testInvoice.id);
    const result2 = await generateInvoicePdf(invoiceResult[0].id);

    // Should have different invoice numbers in paths
    expect(result1.pdf_path).toContain('INV-2024-001');
    expect(result2.pdf_path).toContain('INV-2024-005');
    expect(result1.pdf_path).not.toEqual(result2.pdf_path);
  });
});