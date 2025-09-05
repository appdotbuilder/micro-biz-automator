import { db } from '../db';
import { sessionsTable } from '../db/schema';
import { type UpdateSessionInput, type Session } from '../schema';
import { eq } from 'drizzle-orm';

export const updateSession = async (input: UpdateSessionInput): Promise<Session> => {
  try {
    // Build update data object with only provided fields
    const updateData: any = {};
    
    if (input.date !== undefined) {
      updateData.date = input.date;
    }
    
    if (input.start_time !== undefined) {
      updateData.start_time = input.start_time;
    }
    
    if (input.duration !== undefined) {
      updateData.duration = input.duration;
    }
    
    if (input.price !== undefined) {
      updateData.price = input.price.toString(); // Convert number to string for numeric column
    }
    
    if (input.location !== undefined) {
      updateData.location = input.location;
    }
    
    if (input.status !== undefined) {
      updateData.status = input.status;
    }
    
    if (input.notes !== undefined) {
      updateData.notes = input.notes;
    }
    
    // Always update the updated_at timestamp
    updateData.updated_at = new Date();

    // Update session record
    const result = await db.update(sessionsTable)
      .set(updateData)
      .where(eq(sessionsTable.id, input.id))
      .returning()
      .execute();

    if (result.length === 0) {
      throw new Error(`Session with id ${input.id} not found`);
    }

    // Convert numeric fields back to numbers before returning
    const session = result[0];
    return {
      ...session,
      price: parseFloat(session.price) // Convert string back to number
    };
  } catch (error) {
    console.error('Session update failed:', error);
    throw error;
  }
};