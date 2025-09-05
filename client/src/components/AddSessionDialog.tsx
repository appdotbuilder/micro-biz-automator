import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { trpc } from '@/utils/trpc';
import type { User, Client, Service, CreateSessionInput } from '../../../server/src/schema';

interface AddSessionDialogProps {
  user: User;
  clients: Client[];
  services: Service[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function AddSessionDialog({ user, clients, services, open, onOpenChange, onSuccess }: AddSessionDialogProps) {
  const [formData, setFormData] = useState<Partial<CreateSessionInput>>({
    user_id: user.id,
    client_id: undefined,
    service_id: undefined,
    date: undefined,
    start_time: '',
    duration: 60,
    price: 0,
    location: '',
    notes: ''
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    // Validate required fields
    if (!formData.client_id || !formData.service_id || !formData.date || !formData.start_time || !formData.duration || !formData.price) {
      setError('Please fill in all required fields');
      setIsLoading(false);
      return;
    }

    try {
      const sessionData: CreateSessionInput = {
        user_id: user.id,
        client_id: formData.client_id,
        service_id: formData.service_id,
        date: new Date(formData.date),
        start_time: formData.start_time,
        duration: formData.duration,
        price: formData.price,
        location: formData.location || null,
        notes: formData.notes || null
      };

      await trpc.createSession.mutate(sessionData);
      
      // Reset form
      setFormData({
        user_id: user.id,
        client_id: undefined,
        service_id: undefined,
        date: undefined,
        start_time: '',
        duration: 60,
        price: 0,
        location: '',
        notes: ''
      });
      
      onSuccess();
    } catch (error) {
      setError('Failed to create session. Please try again.');
      console.error('Create session error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleServiceChange = (serviceId: string) => {
    const service = services.find(s => s.id === parseInt(serviceId, 10));
    setFormData(prev => ({
      ...prev,
      service_id: parseInt(serviceId, 10),
      duration: service?.default_duration || 60,
      price: service?.default_price || 0
    }));
  };

  // Get today's date as default minimum
  const today = new Date().toISOString().split('T')[0];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>📅 Add New Session</DialogTitle>
          <DialogDescription>
            Schedule a new session with your client
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-md">
            <p className="text-sm text-red-600">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="client">Client *</Label>
            <Select 
              value={formData.client_id?.toString() || ''} 
              onValueChange={(value) => setFormData(prev => ({ ...prev, client_id: parseInt(value, 10) }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a client..." />
              </SelectTrigger>
              <SelectContent>
                {clients.map((client) => (
                  <SelectItem key={client.id} value={client.id.toString()}>
                    {client.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="service">Service *</Label>
            <Select 
              value={formData.service_id?.toString() || ''} 
              onValueChange={handleServiceChange}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a service..." />
              </SelectTrigger>
              <SelectContent>
                {services.map((service) => (
                  <SelectItem key={service.id} value={service.id.toString()}>
                    {service.name}
                    {service.default_price && ` - $${service.default_price}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="date">Date *</Label>
              <Input
                id="date"
                type="date"
                min={today}
                value={formData.date ? new Date(formData.date).toISOString().split('T')[0] : ''}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => 
                  setFormData(prev => ({ ...prev, date: new Date(e.target.value) }))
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
              value={formData.location || ''}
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
              value={formData.notes || ''}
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
              {isLoading ? 'Creating...' : 'Create Session'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}