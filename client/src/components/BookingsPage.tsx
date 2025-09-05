import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { trpc } from '@/utils/trpc';
import { AddSessionDialog } from '@/components/AddSessionDialog';
import { EditSessionDialog } from '@/components/EditSessionDialog';
import type { User, Session, Client, Service } from '../../../server/src/schema';

interface BookingsPageProps {
  user: User;
}

export function BookingsPage({ user }: BookingsPageProps) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [filteredSessions, setFilteredSessions] = useState<Session[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingSession, setEditingSession] = useState<Session | null>(null);
  
  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [sessionData, clientData, serviceData] = await Promise.all([
        trpc.getSessions.query({ user_id: user.id }),
        trpc.getClients.query({ userId: user.id }),
        trpc.getServices.query({ userId: user.id })
      ]);
      
      setSessions(sessionData);
      setClients(clientData);
      setServices(serviceData);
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
    let filtered = [...sessions];

    // Status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(session => session.status === statusFilter);
    }

    // Date filter
    if (dateFilter) {
      const filterDate = new Date(dateFilter);
      filtered = filtered.filter(session => 
        session.date.toDateString() === filterDate.toDateString()
      );
    }

    // Search filter (by client ID for now - in real app would search by client name)
    if (searchTerm) {
      filtered = filtered.filter(session => 
        session.client_id.toString().includes(searchTerm) ||
        session.service_id.toString().includes(searchTerm) ||
        session.location?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        session.notes?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Sort by date and time
    filtered.sort((a, b) => {
      const dateCompare = a.date.getTime() - b.date.getTime();
      if (dateCompare !== 0) return dateCompare;
      return a.start_time.localeCompare(b.start_time);
    });

    setFilteredSessions(filtered);
  }, [sessions, statusFilter, searchTerm, dateFilter]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'scheduled': return 'bg-blue-100 text-blue-800';
      case 'completed': return 'bg-green-100 text-green-800';
      case 'cancelled': return 'bg-red-100 text-red-800';
      case 'rescheduled': return 'bg-yellow-100 text-yellow-800';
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

  const getClientName = (clientId: number) => {
    const client = clients.find(c => c.id === clientId);
    return client ? client.name : `Client #${clientId}`;
  };

  const getServiceName = (serviceId: number) => {
    const service = services.find(s => s.id === serviceId);
    return service ? service.name : `Service #${serviceId}`;
  };

  const handleSessionAction = async (sessionId: number, action: 'complete' | 'cancel' | 'reschedule') => {
    try {
      let newStatus;
      switch (action) {
        case 'complete':
          newStatus = 'completed';
          break;
        case 'cancel':
          newStatus = 'cancelled';
          break;
        case 'reschedule':
          newStatus = 'rescheduled';
          break;
        default:
          return;
      }

      await trpc.updateSession.mutate({
        id: sessionId,
        status: newStatus as 'completed' | 'cancelled' | 'rescheduled'
      });

      // Refresh data
      loadData();
    } catch (error) {
      console.error(`Failed to ${action} session:`, error);
    }
  };

  const handleSmsPlaceholder = (session: Session) => {
    // Placeholder for SMS/WhatsApp integration
    alert(`📱 SMS/WhatsApp integration placeholder:\n\nWould send confirmation to ${getClientName(session.client_id)} for:\n${getServiceName(session.service_id)}\n${session.date.toLocaleDateString()} at ${formatTime(session.start_time)}`);
  };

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
          <h1 className="text-2xl font-bold text-gray-900">📅 Sessions & Bookings</h1>
          <p className="text-gray-600">{filteredSessions.length} sessions found</p>
        </div>
        <Button 
          onClick={() => setShowAddDialog(true)}
          className="bg-indigo-600 hover:bg-indigo-700"
        >
          + Add Session
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Filters</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="scheduled">Scheduled</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                  <SelectItem value="rescheduled">Rescheduled</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
              <Input
                type="date"
                value={dateFilter}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDateFilter(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Search</label>
              <Input
                placeholder="Search sessions..."
                value={searchTerm}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Sessions List */}
      {filteredSessions.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <div className="text-4xl mb-4">📅</div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No sessions found</h3>
            <p className="text-gray-600 mb-4">
              {sessions.length === 0 
                ? "Get started by adding your first session!"
                : "Try adjusting your filters to see more sessions."
              }
            </p>
            <Button onClick={() => setShowAddDialog(true)}>
              Add Your First Session
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredSessions.map((session) => (
            <Card key={session.id} className="shadow-sm">
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-2">
                      <h3 className="font-semibold text-lg">{getClientName(session.client_id)}</h3>
                      <Badge className={getStatusColor(session.status)}>
                        {session.status}
                      </Badge>
                    </div>
                    
                    <div className="space-y-1 text-sm text-gray-600">
                      <p><strong>Service:</strong> {getServiceName(session.service_id)}</p>
                      <p><strong>Date & Time:</strong> {session.date.toLocaleDateString()} at {formatTime(session.start_time)}</p>
                      <p><strong>Duration:</strong> {session.duration} minutes</p>
                      <p><strong>Price:</strong> ${session.price.toFixed(2)}</p>
                      {session.location && (
                        <p><strong>Location:</strong> 📍 {session.location}</p>
                      )}
                      {session.notes && (
                        <p><strong>Notes:</strong> {session.notes}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col space-y-2 ml-4">
                    {session.status === 'scheduled' && (
                      <>
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => handleSmsPlaceholder(session)}
                          className="text-xs"
                        >
                          📱 Send SMS
                        </Button>
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => setEditingSession(session)}
                          className="text-xs"
                        >
                          ✏️ Edit
                        </Button>
                        <Button 
                          size="sm" 
                          onClick={() => handleSessionAction(session.id, 'complete')}
                          className="text-xs bg-green-600 hover:bg-green-700"
                        >
                          ✅ Complete
                        </Button>
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => handleSessionAction(session.id, 'cancel')}
                          className="text-xs text-red-600 border-red-200 hover:bg-red-50"
                        >
                          ❌ Cancel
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

      {/* Add Session Dialog */}
      <AddSessionDialog
        user={user}
        clients={clients}
        services={services}
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        onSuccess={() => {
          setShowAddDialog(false);
          loadData();
        }}
      />

      {/* Edit Session Dialog */}
      {editingSession && (
        <EditSessionDialog
          user={user}
          session={editingSession}
          clients={clients}
          services={services}
          open={!!editingSession}
          onOpenChange={(open) => !open && setEditingSession(null)}
          onSuccess={() => {
            setEditingSession(null);
            loadData();
          }}
        />
      )}
    </div>
  );
}