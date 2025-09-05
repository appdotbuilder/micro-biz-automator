import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { trpc } from '@/utils/trpc';
import type { User, Client, Session, CreateInvoiceInput } from '../../../server/src/schema';

interface QuickInvoiceDialogProps {
  user: User;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function QuickInvoiceDialog({ user, open, onOpenChange, onSuccess }: QuickInvoiceDialogProps) {
  const [clients, setClients] = useState<Client[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [selectedSessionIds, setSelectedSessionIds] = useState<number[]>([]);
  const [dueDate, setDueDate] = useState('');
  const [taxAmount, setTaxAmount] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const loadClients = useCallback(async () => {
    try {
      const clientData = await trpc.getClients.query({ userId: user.id });
      setClients(clientData);
    } catch (error) {
      console.error('Failed to load clients:', error);
    }
  }, [user.id]);

  const loadSessions = useCallback(async (clientId: number) => {
    try {
      const sessionData = await trpc.getSessions.query({ 
        user_id: user.id, 
        client_id: clientId,
        status: 'completed' // Only completed sessions can be invoiced
      });
      setSessions(sessionData);
    } catch (error) {
      console.error('Failed to load sessions:', error);
    }
  }, [user.id]);

  useEffect(() => {
    if (open) {
      loadClients();
      // Set default due date to 30 days from now
      const defaultDueDate = new Date();
      defaultDueDate.setDate(defaultDueDate.getDate() + 30);
      setDueDate(defaultDueDate.toISOString().split('T')[0]);
    }
  }, [open, loadClients]);

  useEffect(() => {
    if (selectedClientId) {
      loadSessions(parseInt(selectedClientId, 10));
    } else {
      setSessions([]);
    }
    setSelectedSessionIds([]);
  }, [selectedClientId, loadSessions]);

  const handleSessionToggle = (sessionId: number) => {
    setSelectedSessionIds(prev => 
      prev.includes(sessionId) 
        ? prev.filter(id => id !== sessionId)
        : [...prev, sessionId]
    );
  };

  const calculateTotal = () => {
    const selectedSessions = sessions.filter(s => selectedSessionIds.includes(s.id));
    const subtotal = selectedSessions.reduce((sum, session) => sum + session.price, 0);
    const tax = taxAmount ? parseFloat(taxAmount) : 0;
    return { subtotal, tax, total: subtotal + tax };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    if (!selectedClientId || selectedSessionIds.length === 0) {
      setError('Please select a client and at least one session');
      setIsLoading(false);
      return;
    }

    try {
      const invoiceData: CreateInvoiceInput = {
        user_id: user.id,
        client_id: parseInt(selectedClientId, 10),
        session_ids: selectedSessionIds,
        due_date: new Date(dueDate),
        tax_amount: taxAmount ? parseFloat(taxAmount) : null
      };

      await trpc.createInvoice.mutate(invoiceData);
      
      // Reset form
      setSelectedClientId('');
      setSelectedSessionIds([]);
      setTaxAmount('');
      
      onSuccess();
    } catch (error) {
      setError('Failed to create invoice. Please try again.');
      console.error('Create invoice error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const { subtotal, tax, total } = calculateTotal();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>⚡ Quick Invoice</DialogTitle>
          <DialogDescription>
            Generate an invoice for completed sessions
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-md">
            <p className="text-sm text-red-600">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="client">Select Client</Label>
            <Select value={selectedClientId} onValueChange={setSelectedClientId}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a client..." />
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

          {sessions.length > 0 && (
            <div>
              <Label>Select Sessions to Invoice</Label>
              <div className="mt-2 space-y-2 max-h-40 overflow-y-auto border rounded-md p-2">
                {sessions.map((session) => (
                  <div key={session.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={`session-${session.id}`}
                      checked={selectedSessionIds.includes(session.id)}
                      onCheckedChange={() => handleSessionToggle(session.id)}
                    />
                    <label 
                      htmlFor={`session-${session.id}`}
                      className="text-sm flex-1 cursor-pointer"
                    >
                      {session.date.toLocaleDateString()} - Service #{session.service_id} - ${session.price.toFixed(2)}
                    </label>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <Label htmlFor="dueDate">Due Date</Label>
            <Input
              id="dueDate"
              type="date"
              value={dueDate}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDueDate(e.target.value)}
              required
            />
          </div>

          <div>
            <Label htmlFor="taxAmount">Tax Amount (optional)</Label>
            <Input
              id="taxAmount"
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              value={taxAmount}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTaxAmount(e.target.value)}
            />
          </div>

          {selectedSessionIds.length > 0 && (
            <div className="bg-gray-50 p-3 rounded-md space-y-1">
              <div className="flex justify-between text-sm">
                <span>Subtotal:</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              {tax > 0 && (
                <div className="flex justify-between text-sm">
                  <span>Tax:</span>
                  <span>${tax.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold border-t pt-1">
                <span>Total:</span>
                <span>${total.toFixed(2)}</span>
              </div>
            </div>
          )}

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
              disabled={isLoading || selectedSessionIds.length === 0}
            >
              {isLoading ? 'Creating...' : 'Create Invoice'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}