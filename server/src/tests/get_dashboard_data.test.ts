import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, clientsTable, servicesTable, sessionsTable, invoicesTable } from '../db/schema';
import { getDashboardData } from '../handlers/get_dashboard_data';

describe('getDashboardData', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty dashboard data for user with no data', async () => {
    // Create a user
    const user = await db.insert(usersTable)
      .values({
        phone_number: '1234567890',
        business_type: 'tutor',
        business_name: 'Test Tutor'
      })
      .returning()
      .execute();

    const result = await getDashboardData(user[0].id);

    expect(result.today_schedule.sessions).toHaveLength(0);
    expect(result.today_schedule.total_earnings_today).toBe(0);
    expect(result.outstanding_payments.invoices).toHaveLength(0);
    expect(result.outstanding_payments.total_outstanding).toBe(0);
  });

  it('should fetch today\'s sessions and calculate earnings correctly', async () => {
    // Create prerequisite data
    const user = await db.insert(usersTable)
      .values({
        phone_number: '1234567890',
        business_type: 'tutor',
        business_name: 'Test Tutor'
      })
      .returning()
      .execute();

    const client = await db.insert(clientsTable)
      .values({
        user_id: user[0].id,
        name: 'John Doe',
        phone: '9876543210',
        email: 'john@example.com'
      })
      .returning()
      .execute();

    const service = await db.insert(servicesTable)
      .values({
        user_id: user[0].id,
        name: 'Math Tutoring',
        default_price: '50.00',
        default_duration: 60
      })
      .returning()
      .execute();

    // Create today's sessions
    const today = new Date();
    const todaySession1 = await db.insert(sessionsTable)
      .values({
        user_id: user[0].id,
        client_id: client[0].id,
        service_id: service[0].id,
        date: today,
        start_time: '10:00',
        duration: 60,
        price: '50.00',
        status: 'completed'
      })
      .returning()
      .execute();

    const todaySession2 = await db.insert(sessionsTable)
      .values({
        user_id: user[0].id,
        client_id: client[0].id,
        service_id: service[0].id,
        date: today,
        start_time: '14:00',
        duration: 60,
        price: '75.00',
        status: 'scheduled'
      })
      .returning()
      .execute();

    // Create yesterday's session (should not appear in today's data)
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    await db.insert(sessionsTable)
      .values({
        user_id: user[0].id,
        client_id: client[0].id,
        service_id: service[0].id,
        date: yesterday,
        start_time: '10:00',
        duration: 60,
        price: '30.00',
        status: 'completed'
      })
      .execute();

    const result = await getDashboardData(user[0].id);

    // Should have 2 sessions for today
    expect(result.today_schedule.sessions).toHaveLength(2);
    
    // Check session data
    const sessions = result.today_schedule.sessions;
    expect(sessions.some(s => s.id === todaySession1[0].id)).toBe(true);
    expect(sessions.some(s => s.id === todaySession2[0].id)).toBe(true);
    
    // Check price conversion to numbers
    sessions.forEach(session => {
      expect(typeof session.price).toBe('number');
    });

    // Only completed sessions should contribute to earnings
    expect(result.today_schedule.total_earnings_today).toBe(50.00);
  });

  it('should fetch outstanding invoices and calculate total correctly', async () => {
    // Create prerequisite data
    const user = await db.insert(usersTable)
      .values({
        phone_number: '1234567890',
        business_type: 'tutor',
        business_name: 'Test Tutor'
      })
      .returning()
      .execute();

    const client = await db.insert(clientsTable)
      .values({
        user_id: user[0].id,
        name: 'Jane Smith',
        phone: '5555551234',
        email: 'jane@example.com'
      })
      .returning()
      .execute();

    // Create outstanding invoices
    const invoice1 = await db.insert(invoicesTable)
      .values({
        user_id: user[0].id,
        client_id: client[0].id,
        invoice_number: 'INV-001',
        amount: '100.00',
        tax_amount: '10.00',
        total_amount: '110.00',
        due_date: new Date(),
        status: 'pending'
      })
      .returning()
      .execute();

    const invoice2 = await db.insert(invoicesTable)
      .values({
        user_id: user[0].id,
        client_id: client[0].id,
        invoice_number: 'INV-002',
        amount: '200.00',
        tax_amount: null,
        total_amount: '200.00',
        due_date: new Date(),
        status: 'overdue'
      })
      .returning()
      .execute();

    // Create paid invoice (should not appear in outstanding)
    await db.insert(invoicesTable)
      .values({
        user_id: user[0].id,
        client_id: client[0].id,
        invoice_number: 'INV-003',
        amount: '150.00',
        tax_amount: '15.00',
        total_amount: '165.00',
        due_date: new Date(),
        status: 'paid'
      })
      .execute();

    const result = await getDashboardData(user[0].id);

    // Should have 2 outstanding invoices
    expect(result.outstanding_payments.invoices).toHaveLength(2);
    
    const invoices = result.outstanding_payments.invoices;
    expect(invoices.some(i => i.id === invoice1[0].id)).toBe(true);
    expect(invoices.some(i => i.id === invoice2[0].id)).toBe(true);
    
    // Check numeric conversions
    invoices.forEach(invoice => {
      expect(typeof invoice.amount).toBe('number');
      expect(typeof invoice.total_amount).toBe('number');
      if (invoice.tax_amount !== null) {
        expect(typeof invoice.tax_amount).toBe('number');
      }
    });

    // Total outstanding should be sum of pending and overdue invoices
    expect(result.outstanding_payments.total_outstanding).toBe(310.00);
  });

  it('should return data only for the specified user', async () => {
    // Create two users
    const user1 = await db.insert(usersTable)
      .values({
        phone_number: '1111111111',
        business_type: 'tutor',
        business_name: 'User 1 Tutor'
      })
      .returning()
      .execute();

    const user2 = await db.insert(usersTable)
      .values({
        phone_number: '2222222222',
        business_type: 'trainer',
        business_name: 'User 2 Trainer'
      })
      .returning()
      .execute();

    // Create clients for both users
    const client1 = await db.insert(clientsTable)
      .values({
        user_id: user1[0].id,
        name: 'Client 1',
        phone: '3333333333',
        email: 'client1@example.com'
      })
      .returning()
      .execute();

    const client2 = await db.insert(clientsTable)
      .values({
        user_id: user2[0].id,
        name: 'Client 2',
        phone: '4444444444',
        email: 'client2@example.com'
      })
      .returning()
      .execute();

    // Create services for both users
    const service1 = await db.insert(servicesTable)
      .values({
        user_id: user1[0].id,
        name: 'Service 1',
        default_price: '40.00',
        default_duration: 45
      })
      .returning()
      .execute();

    const service2 = await db.insert(servicesTable)
      .values({
        user_id: user2[0].id,
        name: 'Service 2',
        default_price: '60.00',
        default_duration: 90
      })
      .returning()
      .execute();

    // Create today's sessions for both users
    const today = new Date();
    await db.insert(sessionsTable)
      .values({
        user_id: user1[0].id,
        client_id: client1[0].id,
        service_id: service1[0].id,
        date: today,
        start_time: '10:00',
        duration: 45,
        price: '40.00',
        status: 'completed'
      })
      .execute();

    await db.insert(sessionsTable)
      .values({
        user_id: user2[0].id,
        client_id: client2[0].id,
        service_id: service2[0].id,
        date: today,
        start_time: '11:00',
        duration: 90,
        price: '60.00',
        status: 'completed'
      })
      .execute();

    // Create invoices for both users
    await db.insert(invoicesTable)
      .values({
        user_id: user1[0].id,
        client_id: client1[0].id,
        invoice_number: 'INV-USER1-001',
        amount: '80.00',
        tax_amount: null,
        total_amount: '80.00',
        due_date: new Date(),
        status: 'pending'
      })
      .execute();

    await db.insert(invoicesTable)
      .values({
        user_id: user2[0].id,
        client_id: client2[0].id,
        invoice_number: 'INV-USER2-001',
        amount: '120.00',
        tax_amount: null,
        total_amount: '120.00',
        due_date: new Date(),
        status: 'pending'
      })
      .execute();

    // Get dashboard data for user1
    const result = await getDashboardData(user1[0].id);

    // Should only have user1's data
    expect(result.today_schedule.sessions).toHaveLength(1);
    expect(result.today_schedule.total_earnings_today).toBe(40.00);
    expect(result.outstanding_payments.invoices).toHaveLength(1);
    expect(result.outstanding_payments.total_outstanding).toBe(80.00);

    // Verify it's user1's data
    expect(result.today_schedule.sessions[0].user_id).toBe(user1[0].id);
    expect(result.outstanding_payments.invoices[0].user_id).toBe(user1[0].id);
  });

  it('should handle date boundaries correctly for today\'s sessions', async () => {
    // Create prerequisite data
    const user = await db.insert(usersTable)
      .values({
        phone_number: '1234567890',
        business_type: 'tutor',
        business_name: 'Test Tutor'
      })
      .returning()
      .execute();

    const client = await db.insert(clientsTable)
      .values({
        user_id: user[0].id,
        name: 'Test Client',
        phone: '9876543210',
        email: 'test@example.com'
      })
      .returning()
      .execute();

    const service = await db.insert(servicesTable)
      .values({
        user_id: user[0].id,
        name: 'Test Service',
        default_price: '25.00',
        default_duration: 30
      })
      .returning()
      .execute();

    // Create sessions at different times
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 0, 0);
    const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Session at start of today
    await db.insert(sessionsTable)
      .values({
        user_id: user[0].id,
        client_id: client[0].id,
        service_id: service[0].id,
        date: startOfDay,
        start_time: '00:01',
        duration: 30,
        price: '25.00',
        status: 'scheduled'
      })
      .execute();

    // Session at end of today
    await db.insert(sessionsTable)
      .values({
        user_id: user[0].id,
        client_id: client[0].id,
        service_id: service[0].id,
        date: endOfDay,
        start_time: '23:30',
        duration: 30,
        price: '25.00',
        status: 'scheduled'
      })
      .execute();

    // Session tomorrow (should not be included)
    await db.insert(sessionsTable)
      .values({
        user_id: user[0].id,
        client_id: client[0].id,
        service_id: service[0].id,
        date: tomorrow,
        start_time: '09:00',
        duration: 30,
        price: '25.00',
        status: 'scheduled'
      })
      .execute();

    const result = await getDashboardData(user[0].id);

    // Should only include today's sessions
    expect(result.today_schedule.sessions).toHaveLength(2);
  });
});