import { db } from '../db';
import { sessionsTable, invoicesTable, clientsTable, servicesTable } from '../db/schema';
import { type DashboardData } from '../schema';
import { eq, and, gte, lte, inArray } from 'drizzle-orm';

export const getDashboardData = async (userId: number): Promise<DashboardData> => {
  try {
    // Get today's date range (start and end of day)
    const today = new Date();
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const todayEnd = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);

    // Fetch today's sessions with client and service details
    const todaySessionsQuery = db.select()
      .from(sessionsTable)
      .innerJoin(clientsTable, eq(sessionsTable.client_id, clientsTable.id))
      .innerJoin(servicesTable, eq(sessionsTable.service_id, servicesTable.id))
      .where(
        and(
          eq(sessionsTable.user_id, userId),
          gte(sessionsTable.date, todayStart),
          lte(sessionsTable.date, todayEnd)
        )
      );

    const todaySessionsResults = await todaySessionsQuery.execute();

    // Transform today's sessions data and calculate total earnings
    const todaySessions = todaySessionsResults.map(result => ({
      ...result.sessions,
      price: parseFloat(result.sessions.price) // Convert numeric to number
    }));

    const totalEarningsToday = todaySessions
      .filter(session => session.status === 'completed')
      .reduce((sum, session) => sum + session.price, 0);

    // Fetch outstanding invoices (pending or overdue status)
    const outstandingInvoicesQuery = db.select()
      .from(invoicesTable)
      .innerJoin(clientsTable, eq(invoicesTable.client_id, clientsTable.id))
      .where(
        and(
          eq(invoicesTable.user_id, userId),
          inArray(invoicesTable.status, ['pending', 'overdue'])
        )
      );

    const outstandingInvoicesResults = await outstandingInvoicesQuery.execute();

    // Transform outstanding invoices data
    const outstandingInvoices = outstandingInvoicesResults.map(result => ({
      ...result.invoices,
      amount: parseFloat(result.invoices.amount), // Convert numeric to number
      tax_amount: result.invoices.tax_amount ? parseFloat(result.invoices.tax_amount) : null,
      total_amount: parseFloat(result.invoices.total_amount)
    }));

    // Calculate total outstanding amount
    const totalOutstanding = outstandingInvoices.reduce((sum, invoice) => sum + invoice.total_amount, 0);

    return {
      today_schedule: {
        sessions: todaySessions,
        total_earnings_today: totalEarningsToday
      },
      outstanding_payments: {
        invoices: outstandingInvoices,
        total_outstanding: totalOutstanding
      }
    };
  } catch (error) {
    console.error('Dashboard data fetch failed:', error);
    throw error;
  }
};