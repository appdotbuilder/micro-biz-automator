import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { trpc } from '@/utils/trpc';
import { QuickInvoiceDialog } from '@/components/QuickInvoiceDialog';
import type { User, DashboardData, Session, Invoice } from '../../../server/src/schema';

interface DashboardProps {
  user: User;
}

export function Dashboard({ user }: DashboardProps) {
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showQuickInvoice, setShowQuickInvoice] = useState(false);

  const loadDashboardData = useCallback(async () => {
    try {
      const data = await trpc.getDashboardData.query({ userId: user.id });
      setDashboardData(data);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'scheduled': return 'bg-blue-100 text-blue-800';
      case 'completed': return 'bg-green-100 text-green-800';
      case 'cancelled': return 'bg-red-100 text-red-800';
      case 'rescheduled': return 'bg-yellow-100 text-yellow-800';
      case 'pending': return 'bg-orange-100 text-orange-800';
      case 'paid': return 'bg-green-100 text-green-800';
      case 'overdue': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatTime = (timeString: string) => {
    const [hours, minutes] = timeString.split(':');
    const hour = parseInt(hours, 10);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  if (isLoading) {
    return (
      <div className="p-4 space-y-4">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded mb-4"></div>
          <div className="space-y-4">
            <div className="h-32 bg-gray-200 rounded"></div>
            <div className="h-32 bg-gray-200 rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-6 max-w-4xl mx-auto">
      {/* Welcome Section */}
      <div className="text-center py-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          Good {new Date().getHours() < 12 ? 'Morning' : new Date().getHours() < 17 ? 'Afternoon' : 'Evening'}! 👋
        </h1>
        <p className="text-gray-600">Here's what's happening with your business today</p>
      </div>

      {/* Quick Actions */}
      <div className="flex justify-center mb-6">
        <Button 
          onClick={() => setShowQuickInvoice(true)}
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-lg font-semibold shadow-lg"
        >
          ⚡ Quick Invoice
        </Button>
      </div>

      {/* Today's Schedule */}
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <span>📅</span>
            <span>Today's Schedule</span>
          </CardTitle>
          <CardDescription>
            {dashboardData?.today_schedule.sessions.length || 0} sessions scheduled
          </CardDescription>
        </CardHeader>
        <CardContent>
          {dashboardData?.today_schedule.sessions.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <span className="text-4xl mb-2 block">🌅</span>
              <p>No sessions scheduled for today</p>
              <p className="text-sm">Time to relax or plan ahead!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {dashboardData?.today_schedule.sessions.map((session: Session) => (
                <div key={session.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-1">
                      <span className="font-medium">Client #{session.client_id}</span>
                      <Badge className={getStatusColor(session.status)}>
                        {session.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-600">
                      {formatTime(session.start_time)} • {session.duration} min • ${session.price.toFixed(2)}
                    </p>
                    {session.location && (
                      <p className="text-xs text-gray-500">📍 {session.location}</p>
                    )}
                  </div>
                </div>
              ))}
              <div className="mt-4 pt-3 border-t">
                <div className="flex justify-between items-center">
                  <span className="font-medium">Today's Earnings:</span>
                  <span className="text-lg font-bold text-green-600">
                    ${dashboardData?.today_schedule.total_earnings_today.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Outstanding Payments */}
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <span>💰</span>
            <span>Outstanding Payments</span>
          </CardTitle>
          <CardDescription>
            {dashboardData?.outstanding_payments.invoices.length || 0} pending invoices
          </CardDescription>
        </CardHeader>
        <CardContent>
          {dashboardData?.outstanding_payments.invoices.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <span className="text-4xl mb-2 block">✅</span>
              <p>All caught up!</p>
              <p className="text-sm">No outstanding payments</p>
            </div>
          ) : (
            <div className="space-y-3">
              {dashboardData?.outstanding_payments.invoices.map((invoice: Invoice) => (
                <div key={invoice.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-1">
                      <span className="font-medium">Invoice #{invoice.invoice_number}</span>
                      <Badge className={getStatusColor(invoice.status)}>
                        {invoice.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-600">
                      Client #{invoice.client_id} • Due: {invoice.due_date.toLocaleDateString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-lg">${invoice.total_amount.toFixed(2)}</p>
                  </div>
                </div>
              ))}
              <div className="mt-4 pt-3 border-t">
                <div className="flex justify-between items-center">
                  <span className="font-medium">Total Outstanding:</span>
                  <span className="text-lg font-bold text-red-600">
                    ${dashboardData?.outstanding_payments.total_outstanding.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 gap-4">
        <Card className="text-center">
          <CardContent className="pt-6">
            <div className="text-2xl mb-2">📈</div>
            <div className="text-2xl font-bold text-green-600">
              ${dashboardData?.today_schedule.total_earnings_today.toFixed(2)}
            </div>
            <p className="text-sm text-gray-600">Today's Revenue</p>
          </CardContent>
        </Card>

        <Card className="text-center">
          <CardContent className="pt-6">
            <div className="text-2xl mb-2">⏰</div>
            <div className="text-2xl font-bold text-blue-600">
              {dashboardData?.today_schedule.sessions.length || 0}
            </div>
            <p className="text-sm text-gray-600">Sessions Today</p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Invoice Dialog */}
      <QuickInvoiceDialog 
        user={user}
        open={showQuickInvoice}
        onOpenChange={setShowQuickInvoice}
        onSuccess={() => {
          setShowQuickInvoice(false);
          loadDashboardData(); // Refresh data
        }}
      />
    </div>
  );
}