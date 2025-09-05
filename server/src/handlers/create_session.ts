import { db } from '../db';
import { sessionsTable, usersTable, clientsTable, servicesTable } from '../db/schema';
import { type CreateSessionInput, type Session } from '../schema';
import { eq, and } from 'drizzle-orm';

export const createSession = async (input: CreateSessionInput): Promise<Session> => {
  try {
    // Verify that the user exists
    const user = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (user.length === 0) {
      throw new Error(`User with id ${input.user_id} not found`);
    }

    // Verify that the client exists and belongs to the user
    const client = await db.select()
      .from(clientsTable)
      .where(and(
        eq(clientsTable.id, input.client_id),
        eq(clientsTable.user_id, input.user_id)
      ))
      .execute();

    if (client.length === 0) {
      throw new Error(`Client with id ${input.client_id} not found or does not belong to user`);
    }

    // Verify that the service exists and belongs to the user
    const service = await db.select()
      .from(servicesTable)
      .where(and(
        eq(servicesTable.id, input.service_id),
        eq(servicesTable.user_id, input.user_id)
      ))
      .execute();

    if (service.length === 0) {
      throw new Error(`Service with id ${input.service_id} not found or does not belong to user`);
    }

    // Insert the session record
    const result = await db.insert(sessionsTable)
      .values({
        user_id: input.user_id,
        client_id: input.client_id,
        service_id: input.service_id,
        date: input.date,
        start_time: input.start_time,
        duration: input.duration,
        price: input.price.toString(), // Convert number to string for numeric column
        location: input.location,
        status: 'scheduled',
        notes: input.notes
      })
      .returning()
      .execute();

    // Convert numeric fields back to numbers before returning
    const session = result[0];
    return {
      ...session,
      price: parseFloat(session.price) // Convert string back to number
    };
  } catch (error) {
    console.error('Session creation failed:', error);
    throw error;
  }
};