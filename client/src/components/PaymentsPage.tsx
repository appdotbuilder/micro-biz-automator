import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { trpc } from '@/utils/trpc';
import { QuickInvoiceDialog } from '@/components/QuickInvoiceDialog';
import type { User, Invoice, Client } from '../../../server/src/schema';

interface PaymentsPageProps {
  user: User;
}

export function PaymentsPage({ user }: PaymentsPageProps) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [filteredInvoices, setFilteredInvoices] = useState<Invoice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showQuickInvoice, setShowQuickInvoice] = useState(false);
  
  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [invoiceData, clientData] = await Promise.all([
        trpc.getInvoices.query({ user_id: user.id }),
        trpc.getClients.query({ userId: user.id })
      ]);
      
      setInvoices(invoiceData);
      setClients(clientData);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setIsLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Apply filters
  useEffect(() => {
    let filtered = [...invoices];

    // Status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(invoice => invoice.status === statusFilter);
    }

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(invoice => 
        invoice.invoice_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
        invoice.client_id.toString().includes(searchTerm)
      );
    }

    // Sort by created date (newest first)
    filtered.sort((a, b) => b.created_at.getTime() - a.created_at.getTime());

    setFilteredInvoices(filtered);
  }, [invoices, statusFilter, searchTerm]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-orange-100 text-orange-800';
      case 'paid': return 'bg-green-100 text-green-800';
      case 'overdue': return 'bg-red-100 text-red-800';
      case 'cancelled': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getClientName = (clientId: number) => {
    const client = clients.find(c => c.id === clientId);
    return client ? client.name : `Client #${clientId}`;
  };

  const handleGeneratePdf = async (invoiceId: number) => {
    try {
      await trpc.generateInvoicePdf.mutate({ invoiceId });
      alert('📄 PDF Generation Placeholder:\n\nIn a real app, this would generate a branded PDF invoice and either download it or provide a link to view/download.');
    } catch (error) {
      console.error('Failed to generate PDF:', error);
      alert('Failed to generate PDF. Please try again.');
    }
  };

  const handlePaymentQr = (invoice: Invoice) => {
    // Placeholder for QR code payment integration
    alert(`💳 Payment QR Placeholder:\n\nWould generate QR code for:\nInvoice: ${invoice.invoice_number}\nAmount: $${invoice.total_amount.toFixed(2)}\nClient: ${getClientName(invoice.client_id)}\n\nIntegration with UPI/Stripe/PayPal would go here.`);
  };

  const handleSendReminder = (invoice: Invoice) => {
    // Placeholder for payment reminder
    alert(`📧 Payment Reminder Placeholder:\n\nWould send reminder to ${getClientName(invoice.client_id)} for:\nInvoice: ${invoice.invoice_number}\nAmount: $${invoice.total_amount.toFixed(2)}\nDue: ${invoice.due_date.toLocaleDateString()}`);
  };

  const getTotalStats = () => {
    const totalOutstanding = invoices
      .filter(inv => inv.status === 'pending' || inv.status === 'overdue')
      .reduce((sum, inv) => sum + inv.total_amount, 0);
    
    const totalPaid = invoices
      .filter(inv => inv.status === 'paid')
      .reduce((sum, inv) => sum + inv.total_amount, 0);
    
    const overdueCount = invoices.filter(inv => inv.status === 'overdue').length;

    return { totalOutstanding, totalPaid, overdueCount };
  };

  const { totalOutstanding, totalPaid, overdueCount } = getTotalStats();

  if (isLoading) {
    return (
      <div className="p-4">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded"></div>
          <div className="h-32 bg-gray-200 rounded"></div>
          <div className="h-32 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">💰 Payments & Invoices</h1>
          <p className="text-gray-600">{filteredInvoices.length} invoices found</p>
        </div>
        <Button 
          onClick={() => setShowQuickInvoice(true)}
          className="bg-indigo-600 hover:bg-indigo-700"
        >
          ⚡ Quick Invoice
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6 text-center">
            <div className="text-2xl mb-2">💸</div>
            <div className="text-2xl font-bold text-red-600">
              ${totalOutstanding.toFixed(2)}
            </div>
            <p className="text-sm text-gray-600">Outstanding</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6 text-center">
            <div className="text-2xl mb-2">💰</div>
            <div className="text-2xl font-bold text-green-600">
              ${totalPaid.toFixed(2)}
            </div>
            <p className="text-sm text-gray-600">Total Paid</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6 text-center">
            <div className="text-2xl mb-2">⚠️</div>
            <div className="text-2xl font-bold text-orange-600">
              {overdueCount}
            </div>
            <p className="text-sm text-gray-600">Overdue</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Filters</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                  <SelectItem value="overdue">Overdue</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Search</label>
              <Input
                placeholder="Search invoices..."
                value={searchTerm}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Invoices List */}
      {filteredInvoices.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <div className="text-4xl mb-4">📄</div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No invoices found</h3>
            <p className="text-gray-600 mb-4">
              {invoices.length === 0 
                ? "Get started by creating your first invoice!"
                : "Try adjusting your filters to see more invoices."
              }
            </p>
            <Button onClick={() => setShowQuickInvoice(true)}>
              Create Your First Invoice
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredInvoices.map((invoice) => (
            <Card key={invoice.id} className="shadow-sm">
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-2">
                      <h3 className="font-semibold text-lg">
                        Invoice #{invoice.invoice_number}
                      </h3>
                      <Badge className={getStatusColor(invoice.status)}>
                        {invoice.status}
                      </Badge>
                    </div>
                    
                    <div className="space-y-1 text-sm text-gray-600">
                      <p><strong>Client:</strong> {getClientName(invoice.client_id)}</p>
                      <p><strong>Amount:</strong> ${invoice.amount.toFixed(2)}</p>
                      {invoice.tax_amount && (
                        <p><strong>Tax:</strong> ${invoice.tax_amount.toFixed(2)}</p>
                      )}
                      <p><strong>Total:</strong> ${invoice.total_amount.toFixed(2)}</p>
                      <p><strong>Due Date:</strong> {invoice.due_date.toLocaleDateString()}</p>
                      <p><strong>Created:</strong> {invoice.created_at.toLocaleDateString()}</p>
                    </div>
                  </div>

                  <div className="flex flex-col space-y-2 ml-4">
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => handleGeneratePdf(invoice.id)}
                      className="text-xs"
                    >
                      📄 Download PDF
                    </Button>
                    
                    {(invoice.status === 'pending' || invoice.status === 'overdue') && (
                      <>
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => handlePaymentQr(invoice)}
                          className="text-xs"
                        >
                          💳 Payment QR
                        </Button>
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => handleSendReminder(invoice)}
                          className="text-xs"
                        >
                          📧 Send Reminder
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Quick Invoice Dialog */}
      <QuickInvoiceDialog 
        user={user}
        open={showQuickInvoice}
        onOpenChange={setShowQuickInvoice}
        onSuccess={() => {
          setShowQuickInvoice(false);
          loadData();
        }}
      />
    </div>
  );
}