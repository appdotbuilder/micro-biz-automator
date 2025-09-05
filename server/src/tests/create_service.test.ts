import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { servicesTable, usersTable } from '../db/schema';
import { type CreateServiceInput } from '../schema';
import { createService } from '../handlers/create_service';
import { eq } from 'drizzle-orm';

describe('createService', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testUserId: number;

  beforeEach(async () => {
    // Create a test user first (required foreign key)
    const userResult = await db.insert(usersTable)
      .values({
        phone_number: '+1234567890',
        business_type: 'tutor',
        business_name: 'Test Tutoring Business'
      })
      .returning()
      .execute();
    
    testUserId = userResult[0].id;
  });

  it('should create a service with all fields', async () => {
    const testInput: CreateServiceInput = {
      user_id: testUserId,
      name: 'Math Tutoring',
      default_price: 50.00,
      default_duration: 60
    };

    const result = await createService(testInput);

    // Basic field validation
    expect(result.name).toEqual('Math Tutoring');
    expect(result.user_id).toEqual(testUserId);
    expect(result.default_price).toEqual(50.00);
    expect(typeof result.default_price).toBe('number');
    expect(result.default_duration).toEqual(60);
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should create a service with null optional fields', async () => {
    const testInput: CreateServiceInput = {
      user_id: testUserId,
      name: 'Basic Service',
      default_price: null,
      default_duration: null
    };

    const result = await createService(testInput);

    expect(result.name).toEqual('Basic Service');
    expect(result.user_id).toEqual(testUserId);
    expect(result.default_price).toBeNull();
    expect(result.default_duration).toBeNull();
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should save service to database correctly', async () => {
    const testInput: CreateServiceInput = {
      user_id: testUserId,
      name: 'Personal Training',
      default_price: 75.50,
      default_duration: 90
    };

    const result = await createService(testInput);

    // Query using proper drizzle syntax
    const services = await db.select()
      .from(servicesTable)
      .where(eq(servicesTable.id, result.id))
      .execute();

    expect(services).toHaveLength(1);
    
    const savedService = services[0];
    expect(savedService.name).toEqual('Personal Training');
    expect(savedService.user_id).toEqual(testUserId);
    expect(parseFloat(savedService.default_price!)).toEqual(75.50);
    expect(savedService.default_duration).toEqual(90);
    expect(savedService.created_at).toBeInstanceOf(Date);
  });

  it('should handle decimal prices correctly', async () => {
    const testInput: CreateServiceInput = {
      user_id: testUserId,
      name: 'Premium Service',
      default_price: 99.99,
      default_duration: 45
    };

    const result = await createService(testInput);

    expect(result.default_price).toEqual(99.99);
    expect(typeof result.default_price).toBe('number');

    // Verify in database
    const services = await db.select()
      .from(servicesTable)
      .where(eq(servicesTable.id, result.id))
      .execute();

    expect(parseFloat(services[0].default_price!)).toEqual(99.99);
  });

  it('should throw error when user_id does not exist', async () => {
    const testInput: CreateServiceInput = {
      user_id: 99999, // Non-existent user ID
      name: 'Invalid Service',
      default_price: 25.00,
      default_duration: 30
    };

    await expect(createService(testInput)).rejects.toThrow(/foreign key constraint/i);
  });

  it('should handle services with same name for different users', async () => {
    // Create another user
    const user2Result = await db.insert(usersTable)
      .values({
        phone_number: '+1987654321',
        business_type: 'trainer',
        business_name: 'Fitness Pro'
      })
      .returning()
      .execute();

    const user2Id = user2Result[0].id;

    // Create service for first user
    const service1Input: CreateServiceInput = {
      user_id: testUserId,
      name: 'Consultation',
      default_price: 100.00,
      default_duration: 60
    };

    const service1 = await createService(service1Input);

    // Create service with same name for second user
    const service2Input: CreateServiceInput = {
      user_id: user2Id,
      name: 'Consultation',
      default_price: 80.00,
      default_duration: 45
    };

    const service2 = await createService(service2Input);

    // Both should be created successfully
    expect(service1.name).toEqual('Consultation');
    expect(service1.user_id).toEqual(testUserId);
    expect(service1.default_price).toEqual(100.00);

    expect(service2.name).toEqual('Consultation');
    expect(service2.user_id).toEqual(user2Id);
    expect(service2.default_price).toEqual(80.00);

    // Verify both exist in database
    const allServices = await db.select()
      .from(servicesTable)
      .execute();

    expect(allServices).toHaveLength(2);
  });
});