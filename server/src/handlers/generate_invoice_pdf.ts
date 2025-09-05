import { db } from '../db';
import { invoicesTable, clientsTable, usersTable, invoiceLineItemsTable, sessionsTable, servicesTable } from '../db/schema';
import { eq } from 'drizzle-orm';

export interface InvoicePdfResult {
  pdf_path: string;
  qr_code_data: string;
}

export async function generateInvoicePdf(invoiceId: number): Promise<InvoicePdfResult> {
  try {
    // Fetch invoice with all related data
    const invoiceResults = await db.select()
      .from(invoicesTable)
      .innerJoin(clientsTable, eq(invoicesTable.client_id, clientsTable.id))
      .innerJoin(usersTable, eq(invoicesTable.user_id, usersTable.id))
      .where(eq(invoicesTable.id, invoiceId))
      .execute();

    if (invoiceResults.length === 0) {
      throw new Error(`Invoice with id ${invoiceId} not found`);
    }

    const invoiceResult = invoiceResults[0];
    const invoice = invoiceResult.invoices;
    const client = invoiceResult.clients;
    const user = invoiceResult.users;

    // Fetch line items with session details
    const lineItemResults = await db.select()
      .from(invoiceLineItemsTable)
      .leftJoin(sessionsTable, eq(invoiceLineItemsTable.session_id, sessionsTable.id))
      .leftJoin(servicesTable, eq(sessionsTable.service_id, servicesTable.id))
      .where(eq(invoiceLineItemsTable.invoice_id, invoiceId))
      .execute();

    // Generate PDF path based on invoice data
    const sanitizedBusinessName = user.business_name.replace(/[^a-zA-Z0-9]/g, '_');
    const sanitizedClientName = client.name.replace(/[^a-zA-Z0-9]/g, '_');
    const invoiceDate = new Date().toISOString().split('T')[0];
    
    const pdf_path = `/invoices/${sanitizedBusinessName}/${invoice.invoice_number}_${sanitizedClientName}_${invoiceDate}.pdf`;

    // Generate payment QR code data based on business type and invoice amount
    const totalAmount = parseFloat(invoice.total_amount);
    let qr_code_data: string;

    // Generate UPI payment QR for Indian businesses (default)
    // In production, this would be configurable based on business preferences
    const businessContact = user.phone_number.replace(/\D/g, ''); // Remove non-digits
    const upiId = `${businessContact}@paytm`; // Mock UPI ID based on phone
    
    qr_code_data = `upi://pay?pa=${upiId}&pn=${encodeURIComponent(user.business_name)}&am=${totalAmount}&cu=INR&tn=Invoice%20${encodeURIComponent(invoice.invoice_number)}`;

    // Alternative QR formats for different business types could be:
    // - PayPal: `https://www.paypal.me/${businessName}/${totalAmount}`
    // - Stripe: Custom payment link format
    // - Bank transfer: Account details encoded

    return {
      pdf_path,
      qr_code_data
    };

  } catch (error) {
    console.error('Invoice PDF generation failed:', error);
    throw error;
  }
}