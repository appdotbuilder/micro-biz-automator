import { db } from '../db';
import { invoicesTable, clientsTable } from '../db/schema';
import { type GetInvoicesInput, type Invoice } from '../schema';
import { eq, and, type SQL } from 'drizzle-orm';

export async function getInvoices(input: GetInvoicesInput): Promise<Invoice[]> {
  try {
    // Build conditions array
    const conditions: SQL<unknown>[] = [];
    
    // Always filter by user_id
    conditions.push(eq(invoicesTable.user_id, input.user_id));
    
    // Add optional status filter
    if (input.status) {
      conditions.push(eq(invoicesTable.status, input.status));
    }
    
    // Add optional client filter
    if (input.client_id) {
      conditions.push(eq(invoicesTable.client_id, input.client_id));
    }

    // Build and execute query
    const query = db.select()
      .from(invoicesTable)
      .where(conditions.length === 1 ? conditions[0] : and(...conditions));

    const results = await query.execute();

    // Convert numeric fields from strings to numbers
    return results.map(invoice => ({
      ...invoice,
      amount: parseFloat(invoice.amount),
      tax_amount: invoice.tax_amount ? parseFloat(invoice.tax_amount) : null,
      total_amount: parseFloat(invoice.total_amount)
    }));

  } catch (error) {
    console.error('Invoice retrieval failed:', error);
    throw error;
  }
}