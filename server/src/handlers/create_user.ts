import { db } from '../db';
import { usersTable } from '../db/schema';
import { type CreateUserInput, type User } from '../schema';

export const createUser = async (input: CreateUserInput): Promise<User> => {
  try {
    // Insert user record
    const result = await db.insert(usersTable)
      .values({
        phone_number: input.phone_number,
        business_type: input.business_type,
        business_name: input.business_name
      })
      .returning()
      .execute();

    // Return the created user
    const user = result[0];
    return {
      ...user
    };
  } catch (error) {
    console.error('User creation failed:', error);
    throw error;
  }
};