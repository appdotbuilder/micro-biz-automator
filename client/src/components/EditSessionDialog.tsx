import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { trpc } from '@/utils/trpc';
import type { User, Client, Service, Session, UpdateSessionInput } from '../../../server/src/schema';

interface EditSessionDialogProps {
  user: User;
  session: Session;
  clients: Client[];
  services: Service[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function EditSessionDialog({ session, clients, services, open, onOpenChange, onSuccess }: EditSessionDialogProps) {
  const [formData, setFormData] = useState({
    date: session.date.toISOString().split('T')[0],
    start_time: session.start_time,
    duration: session.duration,
    price: session.price,
    location: session.location || '',
    notes: session.notes || ''
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const updateData: UpdateSessionInput = {
        id: session.id,
        date: new Date(formData.date),
        start_time: formData.start_time,
        duration: formData.duration,
        price: formData.price,
        location: formData.location || null,
        notes: formData.notes || null
      };

      await trpc.updateSession.mutate(updateData);
      onSuccess();
    } catch (error) {
      setError('Failed to update session. Please try again.');
      console.error('Update session error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const getClientName = (clientId: number) => {
    const client = clients.find(c => c.id === clientId);
    return client ? client.name : `Client #${clientId}`;
  };

  const getServiceName = (serviceId: number) => {
    const service = services.find(s => s.id === serviceId);
    return service ? service.name : `Service #${serviceId}`;
  };

  // Get today's date as default minimum
  const today = new Date().toISOString().split('T')[0];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>✏️ Edit Session</DialogTitle>
          <DialogDescription>
            Update session details for {getClientName(session.client_id)}
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-md">
            <p className="text-sm text-red-600">{error}</p>
          </div>
        )}

        {/* Session Info */}
        <div className="bg-gray-50 p-3 rounded-md text-sm">
          <p><strong>Client:</strong> {getClientName(session.client_id)}</p>
          <p><strong>Service:</strong> {getServiceName(session.service_id)}</p>
          <p><strong>Status:</strong> {session.status}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="date">Date *</Label>
              <Input
                id="date"
                type="date"
                min={today}
                value={formData.date}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => 
                  setFormData(prev => ({ ...prev, date: e.target.value }))
                }
                required
              />
            </div>

            <div>
              <Label htmlFor="time">Start Time *</Label>
              <Input
                id="time"
                type="time"
                value={formData.start_time}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => 
                  setFormData(prev => ({ ...prev, start_time: e.target.value }))
                }
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="duration">Duration (minutes) *</Label>
              <Input
                id="duration"
                type="number"
                min="15"
                max="480"
                value={formData.duration}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => 
                  setFormData(prev => ({ ...prev, duration: parseInt(e.target.value, 10) || 60 }))
                }
                required
              />
            </div>

            <div>
              <Label htmlFor="price">Price ($) *</Label>
              <Input
                id="price"
                type="number"
                min="0"
                step="0.01"
                value={formData.price}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => 
                  setFormData(prev => ({ ...prev, price: parseFloat(e.target.value) || 0 }))
                }
                required
              />
            </div>
          </div>

          <div>
            <Label htmlFor="location">Location</Label>
            <Input
              id="location"
              type="text"
              placeholder="Session location (optional)"
              value={formData.location}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => 
                setFormData(prev => ({ ...prev, location: e.target.value }))
              }
            />
          </div>

          <div>
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              placeholder="Additional notes (optional)"
              value={formData.notes}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => 
                setFormData(prev => ({ ...prev, notes: e.target.value }))
              }
              rows={3}
            />
          </div>

          <div className="flex space-x-2 pt-4">
            <Button 
              type="button" 
              variant="outline" 
              className="flex-1"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              className="flex-1"
              disabled={isLoading}
            >
              {isLoading ? 'Updating...' : 'Update Session'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}