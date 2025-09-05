import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, clientsTable, servicesTable, sessionsTable, invoicesTable } from '../db/schema';
import { getWeeklyReport } from '../handlers/get_weekly_report';

describe('getWeeklyReport', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Test user data
  const testUser = {
    phone_number: '+1234567890',
    business_type: 'tutor' as const,
    business_name: 'Test Tutoring'
  };

  const testClient = {
    name: 'John Doe',
    phone: '+1987654321',
    email: 'john@example.com'
  };

  const testService = {
    name: 'Math Tutoring',
    default_price: '50.00',
    default_duration: 60
  };

  it('should generate report with no data', async () => {
    // Create user
    const users = await db.insert(usersTable).values(testUser).returning();
    const userId = users[0].id;

    const weekStart = new Date('2024-01-01'); // Monday
    const result = await getWeeklyReport(userId, weekStart);

    expect(result.week_start).toEqual(new Date('2024-01-01T00:00:00.000Z'));
    expect(result.week_end).toEqual(new Date('2024-01-07T23:59:59.000Z'));
    expect(result.total_earnings).toEqual(0);
    expect(result.total_pending).toEqual(0);
    expect(result.completed_sessions).toEqual(0);
    expect(result.cancelled_sessions).toEqual(0);
    expect(result.daily_breakdown).toHaveLength(7);
    
    // Check all days have zero values
    result.daily_breakdown.forEach((day, index) => {
      const expectedDate = new Date('2024-01-01');
      expectedDate.setDate(expectedDate.getDate() + index);
      expect(day.date.toDateString()).toEqual(expectedDate.toDateString());
      expect(day.earnings).toEqual(0);
      expect(day.sessions_count).toEqual(0);
    });
  });

  it('should calculate weekly report with completed and cancelled sessions', async () => {
    // Create user, client, and service
    const users = await db.insert(usersTable).values(testUser).returning();
    const userId = users[0].id;

    const clients = await db.insert(clientsTable).values({
      ...testClient,
      user_id: userId
    }).returning();
    const clientId = clients[0].id;

    const services = await db.insert(servicesTable).values({
      ...testService,
      user_id: userId
    }).returning();
    const serviceId = services[0].id;

    const weekStart = new Date('2024-01-01'); // Monday

    // Create sessions across the week
    const sessionData = [
      {
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-01T10:00:00Z'), // Monday
        start_time: '10:00',
        duration: 60,
        price: '75.00',
        status: 'completed' as const,
        location: null,
        notes: null
      },
      {
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-03T14:00:00Z'), // Wednesday
        start_time: '14:00',
        duration: 90,
        price: '100.00',
        status: 'completed' as const,
        location: null,
        notes: null
      },
      {
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-05T16:00:00Z'), // Friday
        start_time: '16:00',
        duration: 60,
        price: '50.00',
        status: 'cancelled' as const,
        location: null,
        notes: null
      },
      {
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-07T11:00:00Z'), // Sunday
        start_time: '11:00',
        duration: 120,
        price: '150.00',
        status: 'completed' as const,
        location: null,
        notes: null
      }
    ];

    await db.insert(sessionsTable).values(sessionData);

    const result = await getWeeklyReport(userId, weekStart);

    expect(result.total_earnings).toEqual(325); // 75 + 100 + 150 (only completed)
    expect(result.completed_sessions).toEqual(3);
    expect(result.cancelled_sessions).toEqual(1);
    expect(result.daily_breakdown).toHaveLength(7);

    // Check specific days
    expect(result.daily_breakdown[0].earnings).toEqual(75); // Monday
    expect(result.daily_breakdown[0].sessions_count).toEqual(1);
    expect(result.daily_breakdown[1].earnings).toEqual(0); // Tuesday
    expect(result.daily_breakdown[1].sessions_count).toEqual(0);
    expect(result.daily_breakdown[2].earnings).toEqual(100); // Wednesday
    expect(result.daily_breakdown[2].sessions_count).toEqual(1);
    expect(result.daily_breakdown[4].earnings).toEqual(0); // Friday (cancelled, so no earnings)
    expect(result.daily_breakdown[4].sessions_count).toEqual(1);
    expect(result.daily_breakdown[6].earnings).toEqual(150); // Sunday
    expect(result.daily_breakdown[6].sessions_count).toEqual(1);
  });

  it('should calculate pending payments from invoices', async () => {
    // Create user and client
    const users = await db.insert(usersTable).values(testUser).returning();
    const userId = users[0].id;

    const clients = await db.insert(clientsTable).values({
      ...testClient,
      user_id: userId
    }).returning();
    const clientId = clients[0].id;

    // Create pending invoices
    const invoiceData = [
      {
        user_id: userId,
        client_id: clientId,
        invoice_number: 'INV-001',
        amount: '200.00',
        tax_amount: '20.00',
        total_amount: '220.00',
        due_date: new Date('2024-01-15'),
        status: 'pending' as const,
        pdf_path: null
      },
      {
        user_id: userId,
        client_id: clientId,
        invoice_number: 'INV-002',
        amount: '150.00',
        tax_amount: null,
        total_amount: '150.00',
        due_date: new Date('2024-01-20'),
        status: 'pending' as const,
        pdf_path: null
      },
      {
        user_id: userId,
        client_id: clientId,
        invoice_number: 'INV-003',
        amount: '100.00',
        tax_amount: '10.00',
        total_amount: '110.00',
        due_date: new Date('2024-01-25'),
        status: 'paid' as const, // This should not be included in pending
        pdf_path: null
      }
    ];

    await db.insert(invoicesTable).values(invoiceData);

    const weekStart = new Date('2024-01-01');
    const result = await getWeeklyReport(userId, weekStart);

    expect(result.total_pending).toEqual(370); // 220 + 150 (only pending invoices)
    expect(result.total_earnings).toEqual(0); // No completed sessions
    expect(result.completed_sessions).toEqual(0);
    expect(result.cancelled_sessions).toEqual(0);
  });

  it('should only include sessions from the specified week', async () => {
    // Create user, client, and service
    const users = await db.insert(usersTable).values(testUser).returning();
    const userId = users[0].id;

    const clients = await db.insert(clientsTable).values({
      ...testClient,
      user_id: userId
    }).returning();
    const clientId = clients[0].id;

    const services = await db.insert(servicesTable).values({
      ...testService,
      user_id: userId
    }).returning();
    const serviceId = services[0].id;

    const weekStart = new Date('2024-01-01'); // Week: Jan 1-7

    // Create sessions - some in week, some outside
    const sessionData = [
      {
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2023-12-31T10:00:00Z'), // Before week
        start_time: '10:00',
        duration: 60,
        price: '75.00',
        status: 'completed' as const,
        location: null,
        notes: null
      },
      {
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-02T14:00:00Z'), // In week
        start_time: '14:00',
        duration: 90,
        price: '100.00',
        status: 'completed' as const,
        location: null,
        notes: null
      },
      {
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-08T16:00:00Z'), // After week
        start_time: '16:00',
        duration: 60,
        price: '50.00',
        status: 'completed' as const,
        location: null,
        notes: null
      }
    ];

    await db.insert(sessionsTable).values(sessionData);

    const result = await getWeeklyReport(userId, weekStart);

    expect(result.total_earnings).toEqual(100); // Only the session from Jan 2
    expect(result.completed_sessions).toEqual(1);
    expect(result.cancelled_sessions).toEqual(0);
    
    // Check that only Tuesday has data
    expect(result.daily_breakdown[1].earnings).toEqual(100); // Tuesday (Jan 2)
    expect(result.daily_breakdown[1].sessions_count).toEqual(1);
    
    // All other days should be zero
    const otherDays = result.daily_breakdown.filter((_, index) => index !== 1);
    otherDays.forEach(day => {
      expect(day.earnings).toEqual(0);
      expect(day.sessions_count).toEqual(0);
    });
  });

  it('should handle different user isolation correctly', async () => {
    // Create two users
    const user1 = await db.insert(usersTable).values({
      ...testUser,
      phone_number: '+1111111111'
    }).returning();
    const user1Id = user1[0].id;

    const user2 = await db.insert(usersTable).values({
      ...testUser,
      phone_number: '+2222222222'
    }).returning();
    const user2Id = user2[0].id;

    // Create clients and services for both users
    const client1 = await db.insert(clientsTable).values({
      ...testClient,
      user_id: user1Id
    }).returning();
    const client1Id = client1[0].id;

    const client2 = await db.insert(clientsTable).values({
      ...testClient,
      user_id: user2Id,
      name: 'Jane Doe'
    }).returning();
    const client2Id = client2[0].id;

    const service1 = await db.insert(servicesTable).values({
      ...testService,
      user_id: user1Id
    }).returning();
    const service1Id = service1[0].id;

    const service2 = await db.insert(servicesTable).values({
      ...testService,
      user_id: user2Id
    }).returning();
    const service2Id = service2[0].id;

    const weekStart = new Date('2024-01-01');

    // Create sessions for both users
    const sessionData = [
      {
        user_id: user1Id,
        client_id: client1Id,
        service_id: service1Id,
        date: new Date('2024-01-01T10:00:00Z'),
        start_time: '10:00',
        duration: 60,
        price: '75.00',
        status: 'completed' as const,
        location: null,
        notes: null
      },
      {
        user_id: user2Id,
        client_id: client2Id,
        service_id: service2Id,
        date: new Date('2024-01-01T14:00:00Z'),
        start_time: '14:00',
        duration: 90,
        price: '200.00',
        status: 'completed' as const,
        location: null,
        notes: null
      }
    ];

    await db.insert(sessionsTable).values(sessionData);

    // Get report for user1 only
    const result = await getWeeklyReport(user1Id, weekStart);

    expect(result.total_earnings).toEqual(75); // Only user1's session
    expect(result.completed_sessions).toEqual(1);
    expect(result.daily_breakdown[0].earnings).toEqual(75); // Monday
    expect(result.daily_breakdown[0].sessions_count).toEqual(1);
  });
});