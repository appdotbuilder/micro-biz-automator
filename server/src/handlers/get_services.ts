import { db } from '../db';
import { servicesTable } from '../db/schema';
import { eq } from 'drizzle-orm';
import { type Service } from '../schema';

export const getServices = async (userId: number): Promise<Service[]> => {
  try {
    const results = await db.select()
      .from(servicesTable)
      .where(eq(servicesTable.user_id, userId))
      .execute();

    // Convert numeric fields back to numbers before returning
    return results.map(service => ({
      ...service,
      default_price: service.default_price ? parseFloat(service.default_price) : null
    }));
  } catch (error) {
    console.error('Failed to fetch services:', error);
    throw error;
  }
};