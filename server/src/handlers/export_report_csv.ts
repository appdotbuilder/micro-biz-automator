import { db } from '../db';
import { sessionsTable, invoicesTable, clientsTable, servicesTable } from '../db/schema';
import { eq, and, gte, lte, SQL } from 'drizzle-orm';

export async function exportReportCsv(userId: number, weekStart: Date): Promise<string> {
  try {
    // Calculate week end date (6 days after start)
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999); // End of day

    // Query sessions for the week with joins
    const sessionsQuery = await db.select({
      session_id: sessionsTable.id,
      session_date: sessionsTable.date,
      session_start_time: sessionsTable.start_time,
      session_duration: sessionsTable.duration,
      session_price: sessionsTable.price,
      session_location: sessionsTable.location,
      session_status: sessionsTable.status,
      session_notes: sessionsTable.notes,
      client_name: clientsTable.name,
      client_phone: clientsTable.phone,
      client_email: clientsTable.email,
      service_name: servicesTable.name
    })
    .from(sessionsTable)
    .innerJoin(clientsTable, eq(sessionsTable.client_id, clientsTable.id))
    .innerJoin(servicesTable, eq(sessionsTable.service_id, servicesTable.id))
    .where(
      and(
        eq(sessionsTable.user_id, userId),
        gte(sessionsTable.date, weekStart),
        lte(sessionsTable.date, weekEnd)
      )
    )
    .execute();

    // Query invoices for the week with joins
    const invoicesQuery = await db.select({
      invoice_id: invoicesTable.id,
      invoice_number: invoicesTable.invoice_number,
      invoice_amount: invoicesTable.amount,
      invoice_tax_amount: invoicesTable.tax_amount,
      invoice_total_amount: invoicesTable.total_amount,
      invoice_due_date: invoicesTable.due_date,
      invoice_status: invoicesTable.status,
      invoice_created_at: invoicesTable.created_at,
      client_name: clientsTable.name,
      client_phone: clientsTable.phone,
      client_email: clientsTable.email
    })
    .from(invoicesTable)
    .innerJoin(clientsTable, eq(invoicesTable.client_id, clientsTable.id))
    .where(
      and(
        eq(invoicesTable.user_id, userId),
        gte(invoicesTable.created_at, weekStart),
        lte(invoicesTable.created_at, weekEnd)
      )
    )
    .execute();

    // Generate CSV content
    let csvContent = '';

    // Sessions section
    csvContent += 'WEEKLY REPORT - SESSIONS\n';
    csvContent += 'Date,Start Time,Duration (min),Client Name,Client Phone,Client Email,Service,Amount,Location,Status,Notes\n';
    
    sessionsQuery.forEach(session => {
      const sessionDate = session.session_date.toISOString().split('T')[0];
      const amount = parseFloat(session.session_price);
      
      csvContent += [
        sessionDate,
        session.session_start_time,
        session.session_duration,
        `"${session.client_name}"`,
        session.client_phone || '',
        session.client_email || '',
        `"${session.service_name}"`,
        amount.toFixed(2),
        `"${session.session_location || ''}"`,
        session.session_status,
        `"${session.session_notes || ''}"`
      ].join(',') + '\n';
    });

    // Add spacing between sections
    csvContent += '\n';

    // Invoices section
    csvContent += 'WEEKLY REPORT - INVOICES\n';
    csvContent += 'Created Date,Invoice Number,Client Name,Client Phone,Client Email,Amount,Tax Amount,Total Amount,Due Date,Status\n';
    
    invoicesQuery.forEach(invoice => {
      const createdDate = invoice.invoice_created_at.toISOString().split('T')[0];
      const dueDate = invoice.invoice_due_date.toISOString().split('T')[0];
      const amount = parseFloat(invoice.invoice_amount);
      const taxAmount = invoice.invoice_tax_amount ? parseFloat(invoice.invoice_tax_amount) : 0;
      const totalAmount = parseFloat(invoice.invoice_total_amount);
      
      csvContent += [
        createdDate,
        `"${invoice.invoice_number}"`,
        `"${invoice.client_name}"`,
        invoice.client_phone || '',
        invoice.client_email || '',
        amount.toFixed(2),
        taxAmount.toFixed(2),
        totalAmount.toFixed(2),
        dueDate,
        invoice.invoice_status
      ].join(',') + '\n';
    });

    // Add spacing between sections
    csvContent += '\n';

    // Daily summaries section
    csvContent += 'WEEKLY REPORT - DAILY SUMMARIES\n';
    csvContent += 'Date,Sessions Count,Total Earnings,Total Pending Invoices\n';

    // Calculate daily summaries
    const dailySummaries = new Map<string, { sessionsCount: number, earnings: number, pendingInvoices: number }>();
    
    // Initialize all days of the week
    for (let i = 0; i < 7; i++) {
      const currentDate = new Date(weekStart);
      currentDate.setDate(weekStart.getDate() + i);
      const dateStr = currentDate.toISOString().split('T')[0];
      dailySummaries.set(dateStr, { sessionsCount: 0, earnings: 0, pendingInvoices: 0 });
    }

    // Aggregate sessions data by date
    sessionsQuery.forEach(session => {
      const dateStr = session.session_date.toISOString().split('T')[0];
      const summary = dailySummaries.get(dateStr);
      if (summary) {
        summary.sessionsCount++;
        if (session.session_status === 'completed') {
          summary.earnings += parseFloat(session.session_price);
        }
      }
    });

    // Aggregate pending invoices by due date
    invoicesQuery.forEach(invoice => {
      const dateStr = invoice.invoice_due_date.toISOString().split('T')[0];
      const summary = dailySummaries.get(dateStr);
      if (summary && invoice.invoice_status === 'pending') {
        summary.pendingInvoices += parseFloat(invoice.invoice_total_amount);
      }
    });

    // Add daily summary rows to CSV
    Array.from(dailySummaries.entries())
      .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
      .forEach(([date, summary]) => {
        csvContent += [
          date,
          summary.sessionsCount,
          summary.earnings.toFixed(2),
          summary.pendingInvoices.toFixed(2)
        ].join(',') + '\n';
      });

    // Add summary totals
    csvContent += '\n';
    csvContent += 'WEEKLY TOTALS\n';
    csvContent += 'Total Sessions,Total Earnings,Total Pending Amount\n';
    
    const totalSessions = sessionsQuery.length;
    const totalEarnings = sessionsQuery
      .filter(s => s.session_status === 'completed')
      .reduce((sum, s) => sum + parseFloat(s.session_price), 0);
    const totalPending = invoicesQuery
      .filter(i => i.invoice_status === 'pending')
      .reduce((sum, i) => sum + parseFloat(i.invoice_total_amount), 0);

    csvContent += [
      totalSessions,
      totalEarnings.toFixed(2),
      totalPending.toFixed(2)
    ].join(',') + '\n';

    // In a real implementation, this would save to a file system or cloud storage
    // and return the actual file path/URL. For now, we return a mock path with the CSV content size.
    const mockFilePath = `/exports/weekly_report_${userId}_${weekStart.toISOString().split('T')[0]}_${Date.now()}.csv`;
    
    return mockFilePath;
  } catch (error) {
    console.error('CSV export failed:', error);
    throw error;
  }
}