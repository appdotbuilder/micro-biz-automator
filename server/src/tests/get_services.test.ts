import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, servicesTable } from '../db/schema';
import { getServices } from '../handlers/get_services';
import { eq } from 'drizzle-orm';

describe('getServices', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return services for a specific user', async () => {
    // Create test user
    const [user] = await db.insert(usersTable)
      .values({
        phone_number: '+1234567890',
        business_type: 'tutor',
        business_name: 'Test Tutoring'
      })
      .returning()
      .execute();

    // Create test services for the user
    await db.insert(servicesTable)
      .values([
        {
          user_id: user.id,
          name: 'Math Tutoring',
          default_price: '50.00',
          default_duration: 60
        },
        {
          user_id: user.id,
          name: 'Physics Tutoring',
          default_price: '60.50',
          default_duration: 90
        }
      ])
      .execute();

    const result = await getServices(user.id);

    expect(result).toHaveLength(2);
    
    const mathService = result.find(s => s.name === 'Math Tutoring');
    expect(mathService).toBeDefined();
    expect(mathService!.default_price).toEqual(50.00);
    expect(typeof mathService!.default_price).toBe('number');
    expect(mathService!.default_duration).toEqual(60);
    expect(mathService!.user_id).toEqual(user.id);
    expect(mathService!.created_at).toBeInstanceOf(Date);

    const physicsService = result.find(s => s.name === 'Physics Tutoring');
    expect(physicsService).toBeDefined();
    expect(physicsService!.default_price).toEqual(60.50);
    expect(typeof physicsService!.default_price).toBe('number');
    expect(physicsService!.default_duration).toEqual(90);
    expect(physicsService!.user_id).toEqual(user.id);
  });

  it('should return empty array when user has no services', async () => {
    // Create test user
    const [user] = await db.insert(usersTable)
      .values({
        phone_number: '+1234567890',
        business_type: 'tutor',
        business_name: 'Test Tutoring'
      })
      .returning()
      .execute();

    const result = await getServices(user.id);

    expect(result).toHaveLength(0);
    expect(Array.isArray(result)).toBe(true);
  });

  it('should handle services with null default_price', async () => {
    // Create test user
    const [user] = await db.insert(usersTable)
      .values({
        phone_number: '+1234567890',
        business_type: 'trainer',
        business_name: 'Test Gym'
      })
      .returning()
      .execute();

    // Create service with null price
    await db.insert(servicesTable)
      .values({
        user_id: user.id,
        name: 'Consultation',
        default_price: null,
        default_duration: 30
      })
      .execute();

    const result = await getServices(user.id);

    expect(result).toHaveLength(1);
    expect(result[0].name).toEqual('Consultation');
    expect(result[0].default_price).toBeNull();
    expect(result[0].default_duration).toEqual(30);
  });

  it('should only return services for the specified user', async () => {
    // Create two test users
    const [user1] = await db.insert(usersTable)
      .values({
        phone_number: '+1234567890',
        business_type: 'tutor',
        business_name: 'Math Tutor'
      })
      .returning()
      .execute();

    const [user2] = await db.insert(usersTable)
      .values({
        phone_number: '+0987654321',
        business_type: 'trainer',
        business_name: 'Fitness Trainer'
      })
      .returning()
      .execute();

    // Create services for both users
    await db.insert(servicesTable)
      .values([
        {
          user_id: user1.id,
          name: 'Algebra Tutoring',
          default_price: '45.00',
          default_duration: 60
        },
        {
          user_id: user2.id,
          name: 'Personal Training',
          default_price: '80.00',
          default_duration: 60
        },
        {
          user_id: user1.id,
          name: 'Calculus Tutoring',
          default_price: '55.00',
          default_duration: 90
        }
      ])
      .execute();

    // Get services for user1
    const user1Services = await getServices(user1.id);
    expect(user1Services).toHaveLength(2);
    expect(user1Services.every(s => s.user_id === user1.id)).toBe(true);
    expect(user1Services.map(s => s.name).sort()).toEqual(['Algebra Tutoring', 'Calculus Tutoring']);

    // Get services for user2
    const user2Services = await getServices(user2.id);
    expect(user2Services).toHaveLength(1);
    expect(user2Services[0].user_id).toEqual(user2.id);
    expect(user2Services[0].name).toEqual('Personal Training');
  });

  it('should handle services with null default_duration', async () => {
    // Create test user
    const [user] = await db.insert(usersTable)
      .values({
        phone_number: '+1234567890',
        business_type: 'shop',
        business_name: 'Test Shop'
      })
      .returning()
      .execute();

    // Create service with null duration
    await db.insert(servicesTable)
      .values({
        user_id: user.id,
        name: 'Custom Service',
        default_price: '100.00',
        default_duration: null
      })
      .execute();

    const result = await getServices(user.id);

    expect(result).toHaveLength(1);
    expect(result[0].name).toEqual('Custom Service');
    expect(result[0].default_price).toEqual(100.00);
    expect(result[0].default_duration).toBeNull();
  });

  it('should save services to database correctly', async () => {
    // Create test user
    const [user] = await db.insert(usersTable)
      .values({
        phone_number: '+1234567890',
        business_type: 'tutor',
        business_name: 'Test Tutoring'
      })
      .returning()
      .execute();

    // Create test service
    await db.insert(servicesTable)
      .values({
        user_id: user.id,
        name: 'Test Service',
        default_price: '75.50',
        default_duration: 45
      })
      .execute();

    // Verify through handler
    const handlerResult = await getServices(user.id);
    expect(handlerResult).toHaveLength(1);

    // Verify directly in database
    const dbResult = await db.select()
      .from(servicesTable)
      .where(eq(servicesTable.user_id, user.id))
      .execute();

    expect(dbResult).toHaveLength(1);
    expect(dbResult[0].name).toEqual('Test Service');
    expect(parseFloat(dbResult[0].default_price!)).toEqual(75.50);
    expect(dbResult[0].default_duration).toEqual(45);
    expect(dbResult[0].created_at).toBeInstanceOf(Date);
  });
});