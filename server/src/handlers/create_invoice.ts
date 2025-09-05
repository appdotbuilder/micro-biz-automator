import { db } from '../db';
import { invoicesTable, invoiceLineItemsTable, sessionsTable, clientsTable, usersTable } from '../db/schema';
import { type CreateInvoiceInput, type Invoice } from '../schema';
import { eq, inArray, and } from 'drizzle-orm';

export const createInvoice = async (input: CreateInvoiceInput): Promise<Invoice> => {
  try {
    // 1. Validate that user exists
    const user = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (user.length === 0) {
      throw new Error('User not found');
    }

    // 2. Validate that client exists and belongs to the user
    const client = await db.select()
      .from(clientsTable)
      .where(and(
        eq(clientsTable.id, input.client_id),
        eq(clientsTable.user_id, input.user_id)
      ))
      .execute();

    if (client.length === 0) {
      throw new Error('Client not found or does not belong to user');
    }

    // 3. Fetch session details for the provided session IDs
    const sessions = await db.select()
      .from(sessionsTable)
      .where(and(
        inArray(sessionsTable.id, input.session_ids),
        eq(sessionsTable.user_id, input.user_id),
        eq(sessionsTable.client_id, input.client_id),
        eq(sessionsTable.status, 'completed') // Only completed sessions can be invoiced
      ))
      .execute();

    if (sessions.length === 0) {
      throw new Error('No completed sessions found for the provided IDs');
    }

    if (sessions.length !== input.session_ids.length) {
      throw new Error('Some sessions not found or not completed');
    }

    // 4. Calculate total amount from sessions
    const totalAmount = sessions.reduce((sum, session) => {
      return sum + parseFloat(session.price);
    }, 0);

    // 5. Calculate tax and total
    const taxAmount = input.tax_amount;
    const finalTotal = totalAmount + (taxAmount || 0);

    // 6. Generate unique invoice number
    const timestamp = Date.now();
    const invoiceNumber = `INV-${input.user_id}-${timestamp}`;

    // 7. Create invoice record
    const invoiceResult = await db.insert(invoicesTable)
      .values({
        user_id: input.user_id,
        client_id: input.client_id,
        invoice_number: invoiceNumber,
        amount: totalAmount.toString(),
        tax_amount: taxAmount ? taxAmount.toString() : null,
        total_amount: finalTotal.toString(),
        due_date: input.due_date,
        status: 'pending',
        pdf_path: null // PDF generation would be implemented separately
      })
      .returning()
      .execute();

    const invoice = invoiceResult[0];

    // 8. Create line items for each session
    const lineItemsData = sessions.map(session => ({
      invoice_id: invoice.id,
      session_id: session.id,
      description: `Session on ${session.date.toISOString().split('T')[0]} at ${session.start_time}`,
      quantity: 1,
      unit_price: session.price,
      total: session.price
    }));

    await db.insert(invoiceLineItemsTable)
      .values(lineItemsData)
      .execute();

    // 9. Return the invoice with numeric conversions
    return {
      ...invoice,
      amount: parseFloat(invoice.amount),
      tax_amount: invoice.tax_amount ? parseFloat(invoice.tax_amount) : null,
      total_amount: parseFloat(invoice.total_amount)
    };
  } catch (error) {
    console.error('Invoice creation failed:', error);
    throw error;
  }
};