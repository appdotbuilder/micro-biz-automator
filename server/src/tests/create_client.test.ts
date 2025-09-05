import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { clientsTable, usersTable } from '../db/schema';
import { type CreateClientInput } from '../schema';
import { createClient } from '../handlers/create_client';
import { eq } from 'drizzle-orm';

// Test data
const testUser = {
  phone_number: '+1234567890',
  business_type: 'tutor' as const,
  business_name: 'Test Business'
};

const testClientInput: CreateClientInput = {
  user_id: 1,
  name: 'John Doe',
  phone: '+1987654321',
  email: 'john@example.com'
};

const testClientInputMinimal: CreateClientInput = {
  user_id: 1,
  name: 'Jane Smith',
  phone: null,
  email: null
};

describe('createClient', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  beforeEach(async () => {
    // Create a test user for foreign key reference
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    
    // Update test input with actual user ID
    testClientInput.user_id = userResult[0].id;
    testClientInputMinimal.user_id = userResult[0].id;
  });

  it('should create a client with all fields', async () => {
    const result = await createClient(testClientInput);

    // Basic field validation
    expect(result.name).toEqual('John Doe');
    expect(result.phone).toEqual('+1987654321');
    expect(result.email).toEqual('john@example.com');
    expect(result.user_id).toEqual(testClientInput.user_id);
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should create a client with minimal fields (nulls allowed)', async () => {
    const result = await createClient(testClientInputMinimal);

    // Basic field validation
    expect(result.name).toEqual('Jane Smith');
    expect(result.phone).toBeNull();
    expect(result.email).toBeNull();
    expect(result.user_id).toEqual(testClientInputMinimal.user_id);
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should save client to database', async () => {
    const result = await createClient(testClientInput);

    // Query using proper drizzle syntax
    const clients = await db.select()
      .from(clientsTable)
      .where(eq(clientsTable.id, result.id))
      .execute();

    expect(clients).toHaveLength(1);
    expect(clients[0].name).toEqual('John Doe');
    expect(clients[0].phone).toEqual('+1987654321');
    expect(clients[0].email).toEqual('john@example.com');
    expect(clients[0].user_id).toEqual(testClientInput.user_id);
    expect(clients[0].created_at).toBeInstanceOf(Date);
  });

  it('should handle clients with same name for different users', async () => {
    // Create a second user
    const secondUserResult = await db.insert(usersTable)
      .values({
        phone_number: '+1555555555',
        business_type: 'shop' as const,
        business_name: 'Second Business'
      })
      .returning()
      .execute();

    // Create client for first user
    const firstClient = await createClient(testClientInput);

    // Create client with same name for second user
    const secondClientInput: CreateClientInput = {
      user_id: secondUserResult[0].id,
      name: 'John Doe', // Same name as first client
      phone: '+1111111111',
      email: 'different@example.com'
    };

    const secondClient = await createClient(secondClientInput);

    expect(firstClient.name).toEqual(secondClient.name);
    expect(firstClient.user_id).not.toEqual(secondClient.user_id);
    expect(firstClient.email).not.toEqual(secondClient.email);
    expect(firstClient.id).not.toEqual(secondClient.id);
  });

  it('should query clients by user_id correctly', async () => {
    // Create multiple clients for the user
    await createClient(testClientInput);
    await createClient(testClientInputMinimal);

    // Create another user and client
    const secondUserResult = await db.insert(usersTable)
      .values({
        phone_number: '+1555555555',
        business_type: 'trainer' as const,
        business_name: 'Trainer Business'
      })
      .returning()
      .execute();

    await createClient({
      user_id: secondUserResult[0].id,
      name: 'Other User Client',
      phone: null,
      email: null
    });

    // Query clients for first user only
    const userClients = await db.select()
      .from(clientsTable)
      .where(eq(clientsTable.user_id, testClientInput.user_id))
      .execute();

    expect(userClients).toHaveLength(2);
    userClients.forEach(client => {
      expect(client.user_id).toEqual(testClientInput.user_id);
      expect(client.created_at).toBeInstanceOf(Date);
    });

    // Verify names match our created clients
    const clientNames = userClients.map(client => client.name).sort();
    expect(clientNames).toEqual(['Jane Smith', 'John Doe']);
  });

  it('should throw error for non-existent user_id', async () => {
    const invalidInput: CreateClientInput = {
      user_id: 99999, // Non-existent user ID
      name: 'Test Client',
      phone: null,
      email: null
    };

    await expect(createClient(invalidInput)).rejects.toThrow(/violates foreign key constraint/i);
  });
});