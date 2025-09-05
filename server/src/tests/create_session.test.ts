import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, clientsTable, servicesTable, sessionsTable } from '../db/schema';
import { type CreateSessionInput, type User, type Client, type Service } from '../schema';
import { createSession } from '../handlers/create_session';
import { eq } from 'drizzle-orm';

// Test data
let testUser: User;
let testClient: Client;
let testService: Service;

const baseSessionInput = {
  date: new Date('2024-01-15T10:00:00Z'),
  start_time: '14:30',
  duration: 60,
  price: 75.50,
  location: 'Downtown Studio',
  notes: 'First lesson with new student'
};

describe('createSession', () => {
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
    testUser = userResult[0];

    // Create test client
    const clientResult = await db.insert(clientsTable)
      .values({
        user_id: testUser.id,
        name: 'John Doe',
        phone: '+0987654321',
        email: 'john@example.com'
      })
      .returning()
      .execute();
    testClient = clientResult[0];

    // Create test service
    const serviceResult = await db.insert(servicesTable)
      .values({
        user_id: testUser.id,
        name: 'Math Tutoring',
        default_price: '50.00',
        default_duration: 60
      })
      .returning()
      .execute();
    testService = {
      ...serviceResult[0],
      default_price: serviceResult[0].default_price ? parseFloat(serviceResult[0].default_price) : null
    };
  });

  afterEach(resetDB);

  it('should create a session successfully', async () => {
    const input: CreateSessionInput = {
      user_id: testUser.id,
      client_id: testClient.id,
      service_id: testService.id,
      ...baseSessionInput
    };

    const result = await createSession(input);

    // Verify basic fields
    expect(result.user_id).toEqual(testUser.id);
    expect(result.client_id).toEqual(testClient.id);
    expect(result.service_id).toEqual(testService.id);
    expect(result.date).toEqual(input.date);
    expect(result.start_time).toEqual('14:30');
    expect(result.duration).toEqual(60);
    expect(result.price).toEqual(75.50);
    expect(typeof result.price).toEqual('number');
    expect(result.location).toEqual('Downtown Studio');
    expect(result.status).toEqual('scheduled');
    expect(result.notes).toEqual('First lesson with new student');
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save session to database correctly', async () => {
    const input: CreateSessionInput = {
      user_id: testUser.id,
      client_id: testClient.id,
      service_id: testService.id,
      ...baseSessionInput
    };

    const result = await createSession(input);

    // Query the session from database
    const sessions = await db.select()
      .from(sessionsTable)
      .where(eq(sessionsTable.id, result.id))
      .execute();

    expect(sessions).toHaveLength(1);
    const savedSession = sessions[0];
    expect(savedSession.user_id).toEqual(testUser.id);
    expect(savedSession.client_id).toEqual(testClient.id);
    expect(savedSession.service_id).toEqual(testService.id);
    expect(savedSession.date).toEqual(input.date);
    expect(savedSession.start_time).toEqual('14:30');
    expect(savedSession.duration).toEqual(60);
    expect(parseFloat(savedSession.price)).toEqual(75.50);
    expect(savedSession.location).toEqual('Downtown Studio');
    expect(savedSession.status).toEqual('scheduled');
    expect(savedSession.notes).toEqual('First lesson with new student');
    expect(savedSession.created_at).toBeInstanceOf(Date);
    expect(savedSession.updated_at).toBeInstanceOf(Date);
  });

  it('should create session with null optional fields', async () => {
    const input: CreateSessionInput = {
      user_id: testUser.id,
      client_id: testClient.id,
      service_id: testService.id,
      date: new Date('2024-01-15T10:00:00Z'),
      start_time: '09:00',
      duration: 45,
      price: 25.00,
      location: null,
      notes: null
    };

    const result = await createSession(input);

    expect(result.location).toBeNull();
    expect(result.notes).toBeNull();
    expect(result.price).toEqual(25.00);
    expect(result.duration).toEqual(45);
    expect(result.start_time).toEqual('09:00');
  });

  it('should handle decimal prices correctly', async () => {
    const input: CreateSessionInput = {
      user_id: testUser.id,
      client_id: testClient.id,
      service_id: testService.id,
      date: new Date('2024-01-15T10:00:00Z'),
      start_time: '10:00',
      duration: 30,
      price: 123.45,
      location: 'Test Location',
      notes: 'Test notes'
    };

    const result = await createSession(input);

    expect(result.price).toEqual(123.45);
    expect(typeof result.price).toEqual('number');

    // Verify in database
    const sessions = await db.select()
      .from(sessionsTable)
      .where(eq(sessionsTable.id, result.id))
      .execute();
    
    expect(parseFloat(sessions[0].price)).toEqual(123.45);
  });

  it('should throw error if user does not exist', async () => {
    const input: CreateSessionInput = {
      user_id: 99999, // Non-existent user
      client_id: testClient.id,
      service_id: testService.id,
      ...baseSessionInput
    };

    await expect(createSession(input))
      .rejects.toThrow(/user with id 99999 not found/i);
  });

  it('should throw error if client does not exist', async () => {
    const input: CreateSessionInput = {
      user_id: testUser.id,
      client_id: 99999, // Non-existent client
      service_id: testService.id,
      ...baseSessionInput
    };

    await expect(createSession(input))
      .rejects.toThrow(/client with id 99999 not found/i);
  });

  it('should throw error if client does not belong to user', async () => {
    // Create another user
    const otherUserResult = await db.insert(usersTable)
      .values({
        phone_number: '+9876543210',
        business_type: 'trainer',
        business_name: 'Other Business'
      })
      .returning()
      .execute();
    const otherUser = otherUserResult[0];

    // Create client for other user
    const otherClientResult = await db.insert(clientsTable)
      .values({
        user_id: otherUser.id,
        name: 'Jane Smith',
        phone: '+1111111111',
        email: 'jane@example.com'
      })
      .returning()
      .execute();
    const otherClient = otherClientResult[0];

    const input: CreateSessionInput = {
      user_id: testUser.id,
      client_id: otherClient.id, // Client belongs to different user
      service_id: testService.id,
      ...baseSessionInput
    };

    await expect(createSession(input))
      .rejects.toThrow(/client with id .* not found or does not belong to user/i);
  });

  it('should throw error if service does not exist', async () => {
    const input: CreateSessionInput = {
      user_id: testUser.id,
      client_id: testClient.id,
      service_id: 99999, // Non-existent service
      ...baseSessionInput
    };

    await expect(createSession(input))
      .rejects.toThrow(/service with id 99999 not found/i);
  });

  it('should throw error if service does not belong to user', async () => {
    // Create another user
    const otherUserResult = await db.insert(usersTable)
      .values({
        phone_number: '+1111222333',
        business_type: 'shop',
        business_name: 'Another Business'
      })
      .returning()
      .execute();
    const otherUser = otherUserResult[0];

    // Create service for other user
    const otherServiceResult = await db.insert(servicesTable)
      .values({
        user_id: otherUser.id,
        name: 'Other Service',
        default_price: '100.00',
        default_duration: 120
      })
      .returning()
      .execute();
    const otherService = otherServiceResult[0];

    const input: CreateSessionInput = {
      user_id: testUser.id,
      client_id: testClient.id,
      service_id: otherService.id, // Service belongs to different user
      ...baseSessionInput
    };

    await expect(createSession(input))
      .rejects.toThrow(/service with id .* not found or does not belong to user/i);
  });

  it('should create multiple sessions for same client and service', async () => {
    const input1: CreateSessionInput = {
      user_id: testUser.id,
      client_id: testClient.id,
      service_id: testService.id,
      date: new Date('2024-01-15T10:00:00Z'),
      start_time: '09:00',
      duration: 60,
      price: 50.00,
      location: 'Location 1',
      notes: 'Session 1'
    };

    const input2: CreateSessionInput = {
      user_id: testUser.id,
      client_id: testClient.id,
      service_id: testService.id,
      date: new Date('2024-01-16T10:00:00Z'),
      start_time: '10:00',
      duration: 45,
      price: 60.00,
      location: 'Location 2',
      notes: 'Session 2'
    };

    const result1 = await createSession(input1);
    const result2 = await createSession(input2);

    // Both sessions should be created successfully
    expect(result1.id).toBeDefined();
    expect(result2.id).toBeDefined();
    expect(result1.id).not.toEqual(result2.id);
    
    // Verify distinct session details
    expect(result1.notes).toEqual('Session 1');
    expect(result2.notes).toEqual('Session 2');
    expect(result1.price).toEqual(50.00);
    expect(result2.price).toEqual(60.00);
  });
});