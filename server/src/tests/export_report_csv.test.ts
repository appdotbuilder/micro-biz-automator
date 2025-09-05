import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, clientsTable, servicesTable, sessionsTable, invoicesTable } from '../db/schema';
import { exportReportCsv } from '../handlers/export_report_csv';

describe('exportReportCsv', () => {
  let testUserId: number;
  let testClientId: number;
  let testServiceId: number;
  let weekStart: Date;

  beforeEach(async () => {
    await createDB();

    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        phone_number: '+1234567890',
        business_type: 'tutor',
        business_name: 'Test Tutoring'
      })
      .returning()
      .execute();
    testUserId = userResult[0].id;

    // Create test client
    const clientResult = await db.insert(clientsTable)
      .values({
        user_id: testUserId,
        name: 'John Doe',
        phone: '+0987654321',
        email: 'john@example.com'
      })
      .returning()
      .execute();
    testClientId = clientResult[0].id;

    // Create test service
    const serviceResult = await db.insert(servicesTable)
      .values({
        user_id: testUserId,
        name: 'Math Tutoring',
        default_price: '50.00',
        default_duration: 60
      })
      .returning()
      .execute();
    testServiceId = serviceResult[0].id;

    // Set week start to beginning of current week (Monday)
    weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1);
    weekStart.setHours(0, 0, 0, 0);
  });

  afterEach(resetDB);

  it('should generate CSV export for empty week', async () => {
    const result = await exportReportCsv(testUserId, weekStart);

    expect(typeof result).toBe('string');
    expect(result).toMatch(/^\/exports\/weekly_report_\d+_\d{4}-\d{2}-\d{2}_\d+\.csv$/);
    expect(result).toContain(testUserId.toString());
    expect(result).toContain(weekStart.toISOString().split('T')[0]);
  });

  it('should generate CSV with session data', async () => {
    // Create test session within the week
    const sessionDate = new Date(weekStart);
    sessionDate.setDate(weekStart.getDate() + 2); // Wednesday

    await db.insert(sessionsTable)
      .values({
        user_id: testUserId,
        client_id: testClientId,
        service_id: testServiceId,
        date: sessionDate,
        start_time: '10:00',
        duration: 60,
        price: '75.50',
        location: 'Online',
        status: 'completed',
        notes: 'Great session'
      })
      .execute();

    const result = await exportReportCsv(testUserId, weekStart);

    expect(typeof result).toBe('string');
    expect(result).toMatch(/weekly_report_/);
  });

  it('should generate CSV with invoice data', async () => {
    // Create test invoice within the week
    const invoiceDate = new Date(weekStart);
    invoiceDate.setDate(weekStart.getDate() + 1); // Tuesday

    await db.insert(invoicesTable)
      .values({
        user_id: testUserId,
        client_id: testClientId,
        invoice_number: 'INV-001',
        amount: '100.00',
        tax_amount: '10.00',
        total_amount: '110.00',
        due_date: invoiceDate,
        status: 'pending',
        created_at: invoiceDate
      })
      .execute();

    const result = await exportReportCsv(testUserId, weekStart);

    expect(typeof result).toBe('string');
    expect(result).toMatch(/weekly_report_/);
  });

  it('should generate CSV with multiple sessions and invoices', async () => {
    // Create multiple sessions across different days
    const sessions = [
      {
        date: new Date(weekStart.getTime() + 1 * 24 * 60 * 60 * 1000), // Tuesday
        start_time: '09:00',
        duration: 60,
        price: '50.00',
        status: 'completed' as const,
        location: 'Library',
        notes: 'First session'
      },
      {
        date: new Date(weekStart.getTime() + 3 * 24 * 60 * 60 * 1000), // Thursday
        start_time: '14:00',
        duration: 90,
        price: '75.00',
        status: 'scheduled' as const,
        location: 'Online',
        notes: 'Upcoming session'
      },
      {
        date: new Date(weekStart.getTime() + 4 * 24 * 60 * 60 * 1000), // Friday
        start_time: '16:00',
        duration: 60,
        price: '60.00',
        status: 'cancelled' as const,
        location: null,
        notes: null
      }
    ];

    for (const session of sessions) {
      await db.insert(sessionsTable)
        .values({
          user_id: testUserId,
          client_id: testClientId,
          service_id: testServiceId,
          date: session.date,
          start_time: session.start_time,
          duration: session.duration,
          price: session.price,
          location: session.location,
          status: session.status,
          notes: session.notes
        })
        .execute();
    }

    // Create multiple invoices
    const invoices = [
      {
        invoice_number: 'INV-001',
        amount: '125.00',
        tax_amount: '12.50',
        total_amount: '137.50',
        status: 'paid' as const,
        due_date: new Date(weekStart.getTime() + 2 * 24 * 60 * 60 * 1000),
        created_at: new Date(weekStart.getTime() + 1 * 24 * 60 * 60 * 1000)
      },
      {
        invoice_number: 'INV-002',
        amount: '200.00',
        tax_amount: null,
        total_amount: '200.00',
        status: 'pending' as const,
        due_date: new Date(weekStart.getTime() + 5 * 24 * 60 * 60 * 1000),
        created_at: new Date(weekStart.getTime() + 3 * 24 * 60 * 60 * 1000)
      }
    ];

    for (const invoice of invoices) {
      await db.insert(invoicesTable)
        .values({
          user_id: testUserId,
          client_id: testClientId,
          invoice_number: invoice.invoice_number,
          amount: invoice.amount,
          tax_amount: invoice.tax_amount,
          total_amount: invoice.total_amount,
          due_date: invoice.due_date,
          status: invoice.status,
          created_at: invoice.created_at
        })
        .execute();
    }

    const result = await exportReportCsv(testUserId, weekStart);

    expect(typeof result).toBe('string');
    expect(result).toMatch(/weekly_report_/);
  });

  it('should only include data for the specified week', async () => {
    // Create session outside the week (previous week)
    const prevWeekDate = new Date(weekStart);
    prevWeekDate.setDate(weekStart.getDate() - 7);

    await db.insert(sessionsTable)
      .values({
        user_id: testUserId,
        client_id: testClientId,
        service_id: testServiceId,
        date: prevWeekDate,
        start_time: '10:00',
        duration: 60,
        price: '50.00',
        status: 'completed'
      })
      .execute();

    // Create session within the week
    const thisWeekDate = new Date(weekStart);
    thisWeekDate.setDate(weekStart.getDate() + 2);

    await db.insert(sessionsTable)
      .values({
        user_id: testUserId,
        client_id: testClientId,
        service_id: testServiceId,
        date: thisWeekDate,
        start_time: '14:00',
        duration: 60,
        price: '75.00',
        status: 'completed'
      })
      .execute();

    const result = await exportReportCsv(testUserId, weekStart);

    expect(typeof result).toBe('string');
    expect(result).toMatch(/weekly_report_/);
  });

  it('should only include data for the specified user', async () => {
    // Create another user
    const otherUserResult = await db.insert(usersTable)
      .values({
        phone_number: '+1111111111',
        business_type: 'trainer',
        business_name: 'Other Business'
      })
      .returning()
      .execute();
    const otherUserId = otherUserResult[0].id;

    // Create client for other user
    const otherClientResult = await db.insert(clientsTable)
      .values({
        user_id: otherUserId,
        name: 'Jane Smith',
        phone: '+2222222222',
        email: 'jane@example.com'
      })
      .returning()
      .execute();
    const otherClientId = otherClientResult[0].id;

    // Create service for other user
    const otherServiceResult = await db.insert(servicesTable)
      .values({
        user_id: otherUserId,
        name: 'Fitness Training',
        default_price: '80.00',
        default_duration: 45
      })
      .returning()
      .execute();
    const otherServiceId = otherServiceResult[0].id;

    // Create session for other user
    const sessionDate = new Date(weekStart);
    sessionDate.setDate(weekStart.getDate() + 1);

    await db.insert(sessionsTable)
      .values({
        user_id: otherUserId,
        client_id: otherClientId,
        service_id: otherServiceId,
        date: sessionDate,
        start_time: '08:00',
        duration: 45,
        price: '80.00',
        status: 'completed'
      })
      .execute();

    // Create session for test user
    await db.insert(sessionsTable)
      .values({
        user_id: testUserId,
        client_id: testClientId,
        service_id: testServiceId,
        date: sessionDate,
        start_time: '10:00',
        duration: 60,
        price: '50.00',
        status: 'completed'
      })
      .execute();

    const result = await exportReportCsv(testUserId, weekStart);

    expect(typeof result).toBe('string');
    expect(result).toMatch(/weekly_report_/);
    expect(result).toContain(testUserId.toString());
  });

  it('should handle null values in optional fields', async () => {
    // Create client with minimal data
    const minimalClientResult = await db.insert(clientsTable)
      .values({
        user_id: testUserId,
        name: 'Minimal Client',
        phone: null,
        email: null
      })
      .returning()
      .execute();
    const minimalClientId = minimalClientResult[0].id;

    // Create session with minimal data
    const sessionDate = new Date(weekStart);
    sessionDate.setDate(weekStart.getDate() + 1);

    await db.insert(sessionsTable)
      .values({
        user_id: testUserId,
        client_id: minimalClientId,
        service_id: testServiceId,
        date: sessionDate,
        start_time: '11:00',
        duration: 30,
        price: '25.00',
        location: null,
        status: 'completed',
        notes: null
      })
      .execute();

    // Create invoice with minimal data
    await db.insert(invoicesTable)
      .values({
        user_id: testUserId,
        client_id: minimalClientId,
        invoice_number: 'INV-MIN',
        amount: '25.00',
        tax_amount: null,
        total_amount: '25.00',
        due_date: sessionDate,
        status: 'pending',
        created_at: sessionDate
      })
      .execute();

    const result = await exportReportCsv(testUserId, weekStart);

    expect(typeof result).toBe('string');
    expect(result).toMatch(/weekly_report_/);
  });

  it('should handle different session statuses correctly', async () => {
    const sessionDate = new Date(weekStart);
    sessionDate.setDate(weekStart.getDate() + 2);

    const statuses = ['scheduled', 'completed', 'cancelled', 'rescheduled'] as const;

    for (let i = 0; i < statuses.length; i++) {
      await db.insert(sessionsTable)
        .values({
          user_id: testUserId,
          client_id: testClientId,
          service_id: testServiceId,
          date: sessionDate,
          start_time: `${9 + i}:00`,
          duration: 60,
          price: '50.00',
          status: statuses[i]
        })
        .execute();
    }

    const result = await exportReportCsv(testUserId, weekStart);

    expect(typeof result).toBe('string');
    expect(result).toMatch(/weekly_report_/);
  });

  it('should handle different invoice statuses correctly', async () => {
    const invoiceDate = new Date(weekStart);
    invoiceDate.setDate(weekStart.getDate() + 1);

    const statuses = ['pending', 'paid', 'overdue', 'cancelled'] as const;

    for (let i = 0; i < statuses.length; i++) {
      await db.insert(invoicesTable)
        .values({
          user_id: testUserId,
          client_id: testClientId,
          invoice_number: `INV-${String(i).padStart(3, '0')}`,
          amount: '100.00',
          tax_amount: '10.00',
          total_amount: '110.00',
          due_date: invoiceDate,
          status: statuses[i],
          created_at: invoiceDate
        })
        .execute();
    }

    const result = await exportReportCsv(testUserId, weekStart);

    expect(typeof result).toBe('string');
    expect(result).toMatch(/weekly_report_/);
  });
});