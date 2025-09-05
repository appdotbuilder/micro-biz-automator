import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, clientsTable, servicesTable, sessionsTable } from '../db/schema';
import { type GetSessionsInput } from '../schema';
import { getSessions } from '../handlers/get_sessions';

// Test data setup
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

describe('getSessions', () => {
  let userId: number;
  let clientId: number;
  let serviceId: number;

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
      .values({
        ...testClient,
        user_id: userId
      })
      .returning()
      .execute();
    clientId = clientResult[0].id;

    // Create test service
    const serviceResult = await db.insert(servicesTable)
      .values({
        ...testService,
        user_id: userId
      })
      .returning()
      .execute();
    serviceId = serviceResult[0].id;
  });

  afterEach(resetDB);

  it('should return empty array when no sessions exist', async () => {
    const input: GetSessionsInput = {
      user_id: userId
    };

    const result = await getSessions(input);
    expect(result).toEqual([]);
  });

  it('should return all sessions for a user', async () => {
    // Create test sessions
    const session1Data = {
      user_id: userId,
      client_id: clientId,
      service_id: serviceId,
      date: new Date('2024-01-15T10:00:00Z'),
      start_time: '10:00',
      duration: 60,
      price: '75.50',
      location: 'Office A',
      status: 'scheduled' as const,
      notes: 'Regular session'
    };

    const session2Data = {
      user_id: userId,
      client_id: clientId,
      service_id: serviceId,
      date: new Date('2024-01-16T14:00:00Z'),
      start_time: '14:00',
      duration: 90,
      price: '100.00',
      location: 'Online',
      status: 'completed' as const,
      notes: 'Advanced topics'
    };

    await db.insert(sessionsTable)
      .values([session1Data, session2Data])
      .execute();

    const input: GetSessionsInput = {
      user_id: userId
    };

    const result = await getSessions(input);
    
    expect(result).toHaveLength(2);
    
    // Verify first session
    const session1 = result.find(s => s.start_time === '10:00');
    expect(session1).toBeDefined();
    expect(session1!.user_id).toBe(userId);
    expect(session1!.client_id).toBe(clientId);
    expect(session1!.service_id).toBe(serviceId);
    expect(session1!.date).toEqual(new Date('2024-01-15T10:00:00Z'));
    expect(session1!.duration).toBe(60);
    expect(session1!.price).toBe(75.50); // Numeric conversion test
    expect(typeof session1!.price).toBe('number');
    expect(session1!.location).toBe('Office A');
    expect(session1!.status).toBe('scheduled');
    expect(session1!.notes).toBe('Regular session');

    // Verify second session
    const session2 = result.find(s => s.start_time === '14:00');
    expect(session2).toBeDefined();
    expect(session2!.price).toBe(100.00); // Numeric conversion test
    expect(typeof session2!.price).toBe('number');
    expect(session2!.status).toBe('completed');
  });

  it('should filter sessions by date range', async () => {
    // Create sessions on different dates
    const sessions = [
      {
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-10T10:00:00Z'),
        start_time: '10:00',
        duration: 60,
        price: '50.00',
        status: 'completed' as const
      },
      {
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-15T11:00:00Z'),
        start_time: '11:00',
        duration: 60,
        price: '50.00',
        status: 'scheduled' as const
      },
      {
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-20T12:00:00Z'),
        start_time: '12:00',
        duration: 60,
        price: '50.00',
        status: 'scheduled' as const
      }
    ];

    await db.insert(sessionsTable)
      .values(sessions)
      .execute();

    const input: GetSessionsInput = {
      user_id: userId,
      date_from: new Date('2024-01-12T00:00:00Z'),
      date_to: new Date('2024-01-18T23:59:59Z')
    };

    const result = await getSessions(input);
    
    expect(result).toHaveLength(1);
    expect(result[0].start_time).toBe('11:00');
    expect(result[0].date).toEqual(new Date('2024-01-15T11:00:00Z'));
  });

  it('should filter sessions by status', async () => {
    // Create sessions with different statuses
    const sessions = [
      {
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-15T10:00:00Z'),
        start_time: '10:00',
        duration: 60,
        price: '50.00',
        status: 'scheduled' as const
      },
      {
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-15T11:00:00Z'),
        start_time: '11:00',
        duration: 60,
        price: '50.00',
        status: 'completed' as const
      },
      {
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-15T12:00:00Z'),
        start_time: '12:00',
        duration: 60,
        price: '50.00',
        status: 'cancelled' as const
      }
    ];

    await db.insert(sessionsTable)
      .values(sessions)
      .execute();

    const input: GetSessionsInput = {
      user_id: userId,
      status: 'completed'
    };

    const result = await getSessions(input);
    
    expect(result).toHaveLength(1);
    expect(result[0].status).toBe('completed');
    expect(result[0].start_time).toBe('11:00');
  });

  it('should filter sessions by client_id', async () => {
    // Create another client
    const client2Result = await db.insert(clientsTable)
      .values({
        user_id: userId,
        name: 'Jane Smith',
        phone: '+1555666777',
        email: 'jane@example.com'
      })
      .returning()
      .execute();
    const client2Id = client2Result[0].id;

    // Create sessions for different clients
    const sessions = [
      {
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-15T10:00:00Z'),
        start_time: '10:00',
        duration: 60,
        price: '50.00',
        status: 'scheduled' as const
      },
      {
        user_id: userId,
        client_id: client2Id,
        service_id: serviceId,
        date: new Date('2024-01-15T11:00:00Z'),
        start_time: '11:00',
        duration: 60,
        price: '50.00',
        status: 'scheduled' as const
      }
    ];

    await db.insert(sessionsTable)
      .values(sessions)
      .execute();

    const input: GetSessionsInput = {
      user_id: userId,
      client_id: client2Id
    };

    const result = await getSessions(input);
    
    expect(result).toHaveLength(1);
    expect(result[0].client_id).toBe(client2Id);
    expect(result[0].start_time).toBe('11:00');
  });

  it('should filter sessions with multiple criteria', async () => {
    // Create sessions with various combinations
    const sessions = [
      {
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-15T10:00:00Z'),
        start_time: '10:00',
        duration: 60,
        price: '50.00',
        status: 'scheduled' as const
      },
      {
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-15T11:00:00Z'),
        start_time: '11:00',
        duration: 60,
        price: '50.00',
        status: 'completed' as const
      },
      {
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-20T10:00:00Z'),
        start_time: '10:00',
        duration: 60,
        price: '50.00',
        status: 'scheduled' as const
      }
    ];

    await db.insert(sessionsTable)
      .values(sessions)
      .execute();

    const input: GetSessionsInput = {
      user_id: userId,
      date_from: new Date('2024-01-14T00:00:00Z'),
      date_to: new Date('2024-01-16T23:59:59Z'),
      status: 'scheduled'
    };

    const result = await getSessions(input);
    
    expect(result).toHaveLength(1);
    expect(result[0].start_time).toBe('10:00');
    expect(result[0].date).toEqual(new Date('2024-01-15T10:00:00Z'));
    expect(result[0].status).toBe('scheduled');
  });

  it('should return sessions only for the specified user', async () => {
    // Create another user
    const user2Result = await db.insert(usersTable)
      .values({
        phone_number: '+1111222333',
        business_type: 'trainer',
        business_name: 'Test Training'
      })
      .returning()
      .execute();
    const user2Id = user2Result[0].id;

    // Create client for user2
    const client2Result = await db.insert(clientsTable)
      .values({
        user_id: user2Id,
        name: 'User 2 Client',
        phone: '+1444555666',
        email: 'client2@example.com'
      })
      .returning()
      .execute();
    const client2Id = client2Result[0].id;

    // Create service for user2
    const service2Result = await db.insert(servicesTable)
      .values({
        user_id: user2Id,
        name: 'Training Service',
        default_price: '40.00',
        default_duration: 45
      })
      .returning()
      .execute();
    const service2Id = service2Result[0].id;

    // Create sessions for both users
    const sessions = [
      {
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-15T10:00:00Z'),
        start_time: '10:00',
        duration: 60,
        price: '50.00',
        status: 'scheduled' as const
      },
      {
        user_id: user2Id,
        client_id: client2Id,
        service_id: service2Id,
        date: new Date('2024-01-15T11:00:00Z'),
        start_time: '11:00',
        duration: 45,
        price: '40.00',
        status: 'scheduled' as const
      }
    ];

    await db.insert(sessionsTable)
      .values(sessions)
      .execute();

    const input: GetSessionsInput = {
      user_id: userId
    };

    const result = await getSessions(input);
    
    expect(result).toHaveLength(1);
    expect(result[0].user_id).toBe(userId);
    expect(result[0].start_time).toBe('10:00');
    expect(result[0].price).toBe(50.00);
  });

  it('should handle date filtering with only date_from', async () => {
    const sessions = [
      {
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-10T10:00:00Z'),
        start_time: '10:00',
        duration: 60,
        price: '50.00',
        status: 'scheduled' as const
      },
      {
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-20T11:00:00Z'),
        start_time: '11:00',
        duration: 60,
        price: '50.00',
        status: 'scheduled' as const
      }
    ];

    await db.insert(sessionsTable)
      .values(sessions)
      .execute();

    const input: GetSessionsInput = {
      user_id: userId,
      date_from: new Date('2024-01-15T00:00:00Z')
    };

    const result = await getSessions(input);
    
    expect(result).toHaveLength(1);
    expect(result[0].start_time).toBe('11:00');
    expect(result[0].date).toEqual(new Date('2024-01-20T11:00:00Z'));
  });

  it('should handle date filtering with only date_to', async () => {
    const sessions = [
      {
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-10T10:00:00Z'),
        start_time: '10:00',
        duration: 60,
        price: '50.00',
        status: 'scheduled' as const
      },
      {
        user_id: userId,
        client_id: clientId,
        service_id: serviceId,
        date: new Date('2024-01-20T11:00:00Z'),
        start_time: '11:00',
        duration: 60,
        price: '50.00',
        status: 'scheduled' as const
      }
    ];

    await db.insert(sessionsTable)
      .values(sessions)
      .execute();

    const input: GetSessionsInput = {
      user_id: userId,
      date_to: new Date('2024-01-15T23:59:59Z')
    };

    const result = await getSessions(input);
    
    expect(result).toHaveLength(1);
    expect(result[0].start_time).toBe('10:00');
    expect(result[0].date).toEqual(new Date('2024-01-10T10:00:00Z'));
  });
});