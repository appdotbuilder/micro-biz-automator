import { db } from '../db';
import { sessionsTable, clientsTable, servicesTable } from '../db/schema';
import { type GetSessionsInput, type Session } from '../schema';
import { eq, gte, lte, and, type SQL } from 'drizzle-orm';

export async function getSessions(input: GetSessionsInput): Promise<Session[]> {
  try {
    // Build conditions array for filtering
    const conditions: SQL<unknown>[] = [];
    
    // Always filter by user_id
    conditions.push(eq(sessionsTable.user_id, input.user_id));

    // Add optional filters
    if (input.date_from) {
      conditions.push(gte(sessionsTable.date, input.date_from));
    }

    if (input.date_to) {
      conditions.push(lte(sessionsTable.date, input.date_to));
    }

    if (input.status) {
      conditions.push(eq(sessionsTable.status, input.status));
    }

    if (input.client_id) {
      conditions.push(eq(sessionsTable.client_id, input.client_id));
    }

    // Build and execute query with joins and where clause
    const whereClause = conditions.length === 1 ? conditions[0] : and(...conditions);
    
    const results = await db.select()
      .from(sessionsTable)
      .innerJoin(clientsTable, eq(sessionsTable.client_id, clientsTable.id))
      .innerJoin(servicesTable, eq(sessionsTable.service_id, servicesTable.id))
      .where(whereClause)
      .execute();

    // Transform results to match Session schema with numeric conversions
    return results.map(result => ({
      id: result.sessions.id,
      user_id: result.sessions.user_id,
      client_id: result.sessions.client_id,
      service_id: result.sessions.service_id,
      date: result.sessions.date,
      start_time: result.sessions.start_time,
      duration: result.sessions.duration,
      price: parseFloat(result.sessions.price), // Convert numeric to number
      location: result.sessions.location,
      status: result.sessions.status,
      notes: result.sessions.notes,
      created_at: result.sessions.created_at,
      updated_at: result.sessions.updated_at
    }));
  } catch (error) {
    console.error('Failed to get sessions:', error);
    throw error;
  }
}