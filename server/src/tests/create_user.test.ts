import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type CreateUserInput } from '../schema';
import { createUser } from '../handlers/create_user';
import { eq } from 'drizzle-orm';

// Test inputs for different business types
const tutorInput: CreateUserInput = {
  phone_number: '+1234567890',
  business_type: 'tutor',
  business_name: 'Math Tutor Services'
};

const shopInput: CreateUserInput = {
  phone_number: '+1987654321',
  business_type: 'shop',
  business_name: 'Corner Convenience Store'
};

const trainerInput: CreateUserInput = {
  phone_number: '+1555666777',
  business_type: 'trainer',
  business_name: 'FitLife Personal Training'
};

describe('createUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a tutor user', async () => {
    const result = await createUser(tutorInput);

    // Basic field validation
    expect(result.phone_number).toEqual('+1234567890');
    expect(result.business_type).toEqual('tutor');
    expect(result.business_name).toEqual('Math Tutor Services');
    expect(result.id).toBeDefined();
    expect(typeof result.id).toBe('number');
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should create a shop user', async () => {
    const result = await createUser(shopInput);

    expect(result.phone_number).toEqual('+1987654321');
    expect(result.business_type).toEqual('shop');
    expect(result.business_name).toEqual('Corner Convenience Store');
    expect(result.id).toBeDefined();
    expect(typeof result.id).toBe('number');
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should create a trainer user', async () => {
    const result = await createUser(trainerInput);

    expect(result.phone_number).toEqual('+1555666777');
    expect(result.business_type).toEqual('trainer');
    expect(result.business_name).toEqual('FitLife Personal Training');
    expect(result.id).toBeDefined();
    expect(typeof result.id).toBe('number');
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save user to database', async () => {
    const result = await createUser(tutorInput);

    // Query using proper drizzle syntax
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, result.id))
      .execute();

    expect(users).toHaveLength(1);
    expect(users[0].phone_number).toEqual('+1234567890');
    expect(users[0].business_type).toEqual('tutor');
    expect(users[0].business_name).toEqual('Math Tutor Services');
    expect(users[0].created_at).toBeInstanceOf(Date);
    expect(users[0].updated_at).toBeInstanceOf(Date);
  });

  it('should generate unique IDs for multiple users', async () => {
    const user1 = await createUser(tutorInput);
    const user2 = await createUser(shopInput);
    const user3 = await createUser(trainerInput);

    expect(user1.id).not.toEqual(user2.id);
    expect(user2.id).not.toEqual(user3.id);
    expect(user1.id).not.toEqual(user3.id);

    // Verify all users exist in database
    const users = await db.select()
      .from(usersTable)
      .execute();

    expect(users).toHaveLength(3);
    
    const userIds = users.map(u => u.id);
    expect(userIds).toContain(user1.id);
    expect(userIds).toContain(user2.id);
    expect(userIds).toContain(user3.id);
  });

  it('should enforce phone number uniqueness', async () => {
    // Create first user
    await createUser(tutorInput);

    // Try to create another user with same phone number
    const duplicateInput: CreateUserInput = {
      phone_number: '+1234567890', // Same as tutorInput
      business_type: 'shop',
      business_name: 'Different Business'
    };

    // Should throw error due to unique constraint
    await expect(createUser(duplicateInput)).rejects.toThrow(/unique/i);
  });

  it('should handle timestamps correctly', async () => {
    const beforeCreation = new Date();
    const result = await createUser(tutorInput);
    const afterCreation = new Date();

    // Timestamps should be within reasonable range
    expect(result.created_at.getTime()).toBeGreaterThanOrEqual(beforeCreation.getTime());
    expect(result.created_at.getTime()).toBeLessThanOrEqual(afterCreation.getTime());
    expect(result.updated_at.getTime()).toBeGreaterThanOrEqual(beforeCreation.getTime());
    expect(result.updated_at.getTime()).toBeLessThanOrEqual(afterCreation.getTime());

    // Initially, created_at and updated_at should be very close
    const timeDiff = Math.abs(result.updated_at.getTime() - result.created_at.getTime());
    expect(timeDiff).toBeLessThan(1000); // Less than 1 second difference
  });

  it('should create users with all valid business types', async () => {
    const businessTypes = ['tutor', 'shop', 'trainer'] as const;
    const createdUsers: any[] = [];

    for (const businessType of businessTypes) {
      const input: CreateUserInput = {
        phone_number: `+155${businessType.length}${Math.random().toString().slice(-6)}`,
        business_type: businessType,
        business_name: `Test ${businessType.charAt(0).toUpperCase() + businessType.slice(1)} Business`
      };

      const user = await createUser(input);
      expect(user.business_type).toEqual(businessType);
      createdUsers.push(user);
    }

    // Verify all users exist in database
    const allUsers = await db.select()
      .from(usersTable)
      .execute();

    expect(allUsers).toHaveLength(businessTypes.length);
    
    // Check each business type is represented
    for (const businessType of businessTypes) {
      const usersWithType = allUsers.filter(u => u.business_type === businessType);
      expect(usersWithType).toHaveLength(1);
    }
  });
});