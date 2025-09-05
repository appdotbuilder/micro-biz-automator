import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, clientsTable } from '../db/schema';
import { getClients } from '../handlers/get_clients';
import { eq } from 'drizzle-orm';

describe('getClients', () => {
  let testUserId: number;
  let otherUserId: number;

  beforeEach(async () => {
    await createDB();
    
    // Create test users
    const users = await db.insert(usersTable)
      .values([
        {
          phone_number: '+1234567890',
          business_type: 'tutor',
          business_name: 'Test Tutoring'
        },
        {
          phone_number: '+0987654321',
          business_type: 'trainer',
          business_name: 'Other Training'
        }
      ])
      .returning()
      .execute();
    
    testUserId = users[0].id;
    otherUserId = users[1].id;
  });

  afterEach(resetDB);

  it('should return empty array when user has no clients', async () => {
    const result = await getClients(testUserId);

    expect(result).toEqual([]);
  });

  it('should return all clients for a user', async () => {
    // Create test clients for the user
    await db.insert(clientsTable)
      .values([
        {
          user_id: testUserId,
          name: 'John Doe',
          phone: '+1111111111',
          email: 'john@example.com'
        },
        {
          user_id: testUserId,
          name: 'Jane Smith',
          phone: '+2222222222',
          email: 'jane@example.com'
        },
        {
          user_id: testUserId,
          name: 'Bob Wilson',
          phone: null,
          email: null
        }
      ])
      .execute();

    const result = await getClients(testUserId);

    expect(result).toHaveLength(3);
    expect(result[0].name).toEqual('John Doe');
    expect(result[0].phone).toEqual('+1111111111');
    expect(result[0].email).toEqual('john@example.com');
    expect(result[0].user_id).toEqual(testUserId);
    expect(result[0].id).toBeDefined();
    expect(result[0].created_at).toBeInstanceOf(Date);

    expect(result[1].name).toEqual('Jane Smith');
    expect(result[1].phone).toEqual('+2222222222');
    expect(result[1].email).toEqual('jane@example.com');

    expect(result[2].name).toEqual('Bob Wilson');
    expect(result[2].phone).toBeNull();
    expect(result[2].email).toBeNull();
  });

  it('should only return clients belonging to the specified user', async () => {
    // Create clients for both users
    await db.insert(clientsTable)
      .values([
        {
          user_id: testUserId,
          name: 'User 1 Client',
          phone: '+1111111111',
          email: 'client1@example.com'
        },
        {
          user_id: otherUserId,
          name: 'User 2 Client',
          phone: '+2222222222',
          email: 'client2@example.com'
        }
      ])
      .execute();

    const result = await getClients(testUserId);

    expect(result).toHaveLength(1);
    expect(result[0].name).toEqual('User 1 Client');
    expect(result[0].user_id).toEqual(testUserId);
  });

  it('should handle nullable phone and email fields correctly', async () => {
    await db.insert(clientsTable)
      .values([
        {
          user_id: testUserId,
          name: 'Client with Phone',
          phone: '+1234567890',
          email: null
        },
        {
          user_id: testUserId,
          name: 'Client with Email',
          phone: null,
          email: 'client@example.com'
        },
        {
          user_id: testUserId,
          name: 'Client with Neither',
          phone: null,
          email: null
        }
      ])
      .execute();

    const result = await getClients(testUserId);

    expect(result).toHaveLength(3);
    
    const phoneClient = result.find(c => c.name === 'Client with Phone');
    expect(phoneClient?.phone).toEqual('+1234567890');
    expect(phoneClient?.email).toBeNull();

    const emailClient = result.find(c => c.name === 'Client with Email');
    expect(emailClient?.phone).toBeNull();
    expect(emailClient?.email).toEqual('client@example.com');

    const neitherClient = result.find(c => c.name === 'Client with Neither');
    expect(neitherClient?.phone).toBeNull();
    expect(neitherClient?.email).toBeNull();
  });

  it('should return clients in insertion order', async () => {
    const clientNames = ['Alice', 'Bob', 'Charlie', 'Diana'];
    
    // Insert clients in specific order
    for (const name of clientNames) {
      await db.insert(clientsTable)
        .values({
          user_id: testUserId,
          name: name,
          phone: null,
          email: null
        })
        .execute();
    }

    const result = await getClients(testUserId);

    expect(result).toHaveLength(4);
    const resultNames = result.map(c => c.name);
    expect(resultNames).toEqual(clientNames);
  });

  it('should verify clients are saved in database correctly', async () => {
    await db.insert(clientsTable)
      .values({
        user_id: testUserId,
        name: 'Test Client',
        phone: '+1234567890',
        email: 'test@example.com'
      })
      .execute();

    const result = await getClients(testUserId);

    // Verify data matches what's in database
    const dbClients = await db.select()
      .from(clientsTable)
      .where(eq(clientsTable.user_id, testUserId))
      .execute();

    expect(result).toHaveLength(1);
    expect(dbClients).toHaveLength(1);
    expect(result[0].id).toEqual(dbClients[0].id);
    expect(result[0].name).toEqual(dbClients[0].name);
    expect(result[0].phone).toEqual(dbClients[0].phone);
    expect(result[0].email).toEqual(dbClients[0].email);
    expect(result[0].user_id).toEqual(dbClients[0].user_id);
    expect(result[0].created_at).toEqual(dbClients[0].created_at);
  });
});