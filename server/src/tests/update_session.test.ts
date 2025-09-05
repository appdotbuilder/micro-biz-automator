import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, clientsTable, servicesTable, sessionsTable } from '../db/schema';
import { type UpdateSessionInput } from '../schema';
import { updateSession } from '../handlers/update_session';
import { eq } from 'drizzle-orm';

// Test data setup
const testUser = {
  phone_number: '+1234567890',
  business_type: 'tutor' as const,
  business_name: 'Test Tutoring'
};

const testClient = {
  name: 'Test Client',
  phone: '+1987654321',
  email: 'client@test.com'
};

const testService = {
  name: 'Math Tutoring',
  default_price: 50.00,
  default_duration: 60
};

const testSession = {
  date: new Date('2024-01-15T10:00:00Z'),
  start_time: '10:00',
  duration: 60,
  price: 50.00,
  location: 'Library',
  status: 'scheduled' as const,
  notes: 'Initial lesson'
};

describe('updateSession', () => {
  let userId: number;
  let clientId: number;
  let serviceId: number;
  let sessionId: number;

  beforeEach(async () => {
    await createDB();

    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    userId = userResult[0].id;

    // Create test client
    const clientResult = await db.insert(clientsTable)
      .values({ ...testClient, user_id: userId })
      .returning()
      .execute();
    clientId = clientResult[0].id;

    // Create test service
    const serviceResult = await db.insert(servicesTable)
      .values({
        ...testService,
        user_id: userId,
        default_price: testService.default_price.toString()
      })
      .returning()
      .execute();
    serviceId = serviceResult[0].id;

    // Create test session
    const sessionResult = await db.insert(sessionsTable)
      .values({
        ...testSession,
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        price: testSession.price.toString()
      })
      .returning()
      .execute();
    sessionId = sessionResult[0].id;
  });

  afterEach(resetDB);

  it('should update session date and time', async () => {
    const newDate = new Date('2024-01-20T14:00:00Z');
    const updateInput: UpdateSessionInput = {
      id: sessionId,
      date: newDate,
      start_time: '14:30'
    };

    const result = await updateSession(updateInput);

    expect(result.id).toEqual(sessionId);
    expect(result.date).toEqual(newDate);
    expect(result.start_time).toEqual('14:30');
    expect(result.price).toEqual(50.00); // Original price unchanged
    expect(result.duration).toEqual(60); // Original duration unchanged
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update session status to cancelled', async () => {
    const updateInput: UpdateSessionInput = {
      id: sessionId,
      status: 'cancelled'
    };

    const result = await updateSession(updateInput);

    expect(result.id).toEqual(sessionId);
    expect(result.status).toEqual('cancelled');
    expect(result.date).toEqual(testSession.date); // Original date unchanged
    expect(result.start_time).toEqual('10:00'); // Original time unchanged
  });

  it('should update session price and duration', async () => {
    const updateInput: UpdateSessionInput = {
      id: sessionId,
      price: 75.50,
      duration: 90
    };

    const result = await updateSession(updateInput);

    expect(result.id).toEqual(sessionId);
    expect(result.price).toEqual(75.50);
    expect(typeof result.price).toEqual('number');
    expect(result.duration).toEqual(90);
    expect(result.status).toEqual('scheduled'); // Original status unchanged
  });

  it('should update session location and notes', async () => {
    const updateInput: UpdateSessionInput = {
      id: sessionId,
      location: 'Online Zoom',
      notes: 'Session moved online due to weather'
    };

    const result = await updateSession(updateInput);

    expect(result.id).toEqual(sessionId);
    expect(result.location).toEqual('Online Zoom');
    expect(result.notes).toEqual('Session moved online due to weather');
    expect(result.price).toEqual(50.00); // Original price unchanged
  });

  it('should update multiple fields at once', async () => {
    const newDate = new Date('2024-01-25T16:00:00Z');
    const updateInput: UpdateSessionInput = {
      id: sessionId,
      date: newDate,
      start_time: '16:00',
      duration: 120,
      price: 100.00,
      location: 'Student Home',
      status: 'rescheduled',
      notes: 'Extended session as requested'
    };

    const result = await updateSession(updateInput);

    expect(result.id).toEqual(sessionId);
    expect(result.date).toEqual(newDate);
    expect(result.start_time).toEqual('16:00');
    expect(result.duration).toEqual(120);
    expect(result.price).toEqual(100.00);
    expect(result.location).toEqual('Student Home');
    expect(result.status).toEqual('rescheduled');
    expect(result.notes).toEqual('Extended session as requested');
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should handle null values for optional fields', async () => {
    const updateInput: UpdateSessionInput = {
      id: sessionId,
      location: null,
      notes: null
    };

    const result = await updateSession(updateInput);

    expect(result.id).toEqual(sessionId);
    expect(result.location).toBeNull();
    expect(result.notes).toBeNull();
    expect(result.price).toEqual(50.00); // Original price unchanged
  });

  it('should persist changes in database', async () => {
    const updateInput: UpdateSessionInput = {
      id: sessionId,
      status: 'completed',
      notes: 'Session completed successfully'
    };

    await updateSession(updateInput);

    // Verify changes persisted in database
    const sessions = await db.select()
      .from(sessionsTable)
      .where(eq(sessionsTable.id, sessionId))
      .execute();

    expect(sessions).toHaveLength(1);
    expect(sessions[0].status).toEqual('completed');
    expect(sessions[0].notes).toEqual('Session completed successfully');
    expect(sessions[0].updated_at).toBeInstanceOf(Date);
  });

  it('should throw error for non-existent session', async () => {
    const updateInput: UpdateSessionInput = {
      id: 999999,
      status: 'cancelled'
    };

    await expect(updateSession(updateInput)).rejects.toThrow(/Session with id 999999 not found/i);
  });

  it('should update only updated_at when no other fields provided', async () => {
    const originalSession = await db.select()
      .from(sessionsTable)
      .where(eq(sessionsTable.id, sessionId))
      .execute();

    const updateInput: UpdateSessionInput = {
      id: sessionId
    };

    const result = await updateSession(updateInput);

    expect(result.id).toEqual(sessionId);
    expect(result.date).toEqual(originalSession[0].date);
    expect(result.start_time).toEqual(originalSession[0].start_time);
    expect(result.price).toEqual(parseFloat(originalSession[0].price));
    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.updated_at > originalSession[0].updated_at!).toBe(true);
  });
});