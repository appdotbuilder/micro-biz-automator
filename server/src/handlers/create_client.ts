import { db } from '../db';
import { clientsTable } from '../db/schema';
import { type CreateClientInput, type Client } from '../schema';

export const createClient = async (input: CreateClientInput): Promise<Client> => {
  try {
    // Insert client record
    const result = await db.insert(clientsTable)
      .values({
        user_id: input.user_id,
        name: input.name,
        phone: input.phone,
        email: input.email
      })
      .returning()
      .execute();

    // Return the created client
    const client = result[0];
    return client;
  } catch (error) {
    console.error('Client creation failed:', error);
    throw error;
  }
};