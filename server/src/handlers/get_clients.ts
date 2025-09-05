import { db } from '../db';
import { clientsTable } from '../db/schema';
import { type Client } from '../schema';
import { eq } from 'drizzle-orm';

export const getClients = async (userId: number): Promise<Client[]> => {
  try {
    // Query clients for the specified user
    const results = await db.select()
      .from(clientsTable)
      .where(eq(clientsTable.user_id, userId))
      .execute();

    // Return clients with proper type conversion
    return results.map(client => ({
      ...client,
      // Note: No numeric conversions needed for clients table
      // phone and email are already nullable strings
    }));
  } catch (error) {
    console.error('Failed to get clients:', error);
    throw error;
  }
};