import { db } from '../db';
import { sessionsTable, invoicesTable } from '../db/schema';
import { type WeeklyReport } from '../schema';
import { eq, and, gte, lte, sql, SQL } from 'drizzle-orm';

export async function getWeeklyReport(userId: number, weekStart: Date): Promise<WeeklyReport> {
  try {
    // Calculate week end (6 days after start)
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999); // End of day
    
    // Set weekStart to beginning of day
    const weekStartBegin = new Date(weekStart);
    weekStartBegin.setHours(0, 0, 0, 0);

    // Base conditions for the week and user
    const weekConditions: SQL<unknown>[] = [
      eq(sessionsTable.user_id, userId),
      gte(sessionsTable.date, weekStartBegin),
      lte(sessionsTable.date, weekEnd)
    ];

    // Query for completed sessions (earnings)
    const completedSessions = await db.select({
      total_earnings: sql<string>`COALESCE(SUM(${sessionsTable.price}), 0)`,
      count: sql<string>`COUNT(*)`
    })
    .from(sessionsTable)
    .where(and(
      ...weekConditions,
      eq(sessionsTable.status, 'completed')
    ))
    .execute();

    // Query for cancelled sessions count
    const cancelledSessions = await db.select({
      count: sql<string>`COUNT(*)`
    })
    .from(sessionsTable)
    .where(and(
      ...weekConditions,
      eq(sessionsTable.status, 'cancelled')
    ))
    .execute();

    // Query for pending payments (outstanding invoices)
    const pendingPayments = await db.select({
      total_pending: sql<string>`COALESCE(SUM(${invoicesTable.total_amount}), 0)`
    })
    .from(invoicesTable)
    .where(and(
      eq(invoicesTable.user_id, userId),
      eq(invoicesTable.status, 'pending')
    ))
    .execute();

    // Query for daily breakdown
    const dailyData = await db.select({
      date: sql<Date>`DATE(${sessionsTable.date})`,
      earnings: sql<string>`COALESCE(SUM(CASE WHEN ${sessionsTable.status} = 'completed' THEN ${sessionsTable.price} ELSE 0 END), 0)`,
      sessions_count: sql<string>`COUNT(*)`
    })
    .from(sessionsTable)
    .where(and(...weekConditions))
    .groupBy(sql`DATE(${sessionsTable.date})`)
    .orderBy(sql`DATE(${sessionsTable.date})`)
    .execute();

    // Create a complete daily breakdown for all 7 days
    const dailyBreakdown = [];
    for (let i = 0; i < 7; i++) {
      const currentDate = new Date(weekStartBegin);
      currentDate.setDate(currentDate.getDate() + i);
      
      // Find existing data for this date
      const existingData = dailyData.find(day => {
        const dayDate = new Date(day.date);
        return dayDate.toDateString() === currentDate.toDateString();
      });

      dailyBreakdown.push({
        date: new Date(currentDate),
        earnings: existingData ? parseFloat(existingData.earnings) : 0,
        sessions_count: existingData ? parseInt(existingData.sessions_count) : 0
      });
    }

    return {
      week_start: weekStartBegin,
      week_end: new Date(weekEnd.getTime() - 999), // Remove the milliseconds for clean end time
      total_earnings: parseFloat(completedSessions[0].total_earnings),
      total_pending: parseFloat(pendingPayments[0].total_pending),
      completed_sessions: parseInt(completedSessions[0].count),
      cancelled_sessions: parseInt(cancelledSessions[0].count),
      daily_breakdown: dailyBreakdown
    };
  } catch (error) {
    console.error('Weekly report generation failed:', error);
    throw error;
  }
}