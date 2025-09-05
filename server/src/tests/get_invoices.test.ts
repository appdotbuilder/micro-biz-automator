import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, clientsTable, invoicesTable } from '../db/schema';
import { type GetInvoicesInput } from '../schema';
import { getInvoices } from '../handlers/get_invoices';

describe('getInvoices', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should get invoices for a user', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        phone_number: '+1234567890',
        business_type: 'tutor',
        business_name: 'Test Business'
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create test client
    const clientResult = await db.insert(clientsTable)
      .values({
        user_id: userId,
        name: 'Test Client'
      })
      .returning()
      .execute();
    const clientId = clientResult[0].id;

    // Create test invoices
    await db.insert(invoicesTable)
      .values([
        {
          user_id: userId,
          client_id: clientId,
          invoice_number: 'INV-001',
          amount: '100.50',
          tax_amount: '10.05',
          total_amount: '110.55',
          due_date: new Date('2024-01-15'),
          status: 'pending'
        },
        {
          user_id: userId,
          client_id: clientId,
          invoice_number: 'INV-002',
          amount: '200.00',
          tax_amount: null,
          total_amount: '200.00',
          due_date: new Date('2024-01-20'),
          status: 'paid'
        }
      ])
      .execute();

    const input: GetInvoicesInput = {
      user_id: userId
    };

    const result = await getInvoices(input);

    // Should return both invoices
    expect(result).toHaveLength(2);
    
    // Check numeric conversions
    expect(typeof result[0].amount).toBe('number');
    expect(typeof result[0].total_amount).toBe('number');
    expect(result[0].tax_amount).toBe(10.05);
    expect(result[1].tax_amount).toBe(null);
    
    // Check invoice details
    const invoice1 = result.find(inv => inv.invoice_number === 'INV-001');
    expect(invoice1).toBeDefined();
    expect(invoice1!.amount).toBe(100.50);
    expect(invoice1!.total_amount).toBe(110.55);
    expect(invoice1!.status).toBe('pending');
    
    const invoice2 = result.find(inv => inv.invoice_number === 'INV-002');
    expect(invoice2).toBeDefined();
    expect(invoice2!.amount).toBe(200.00);
    expect(invoice2!.total_amount).toBe(200.00);
    expect(invoice2!.status).toBe('paid');
  });

  it('should filter invoices by status', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        phone_number: '+1234567890',
        business_type: 'tutor',
        business_name: 'Test Business'
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create test client
    const clientResult = await db.insert(clientsTable)
      .values({
        user_id: userId,
        name: 'Test Client'
      })
      .returning()
      .execute();
    const clientId = clientResult[0].id;

    // Create invoices with different statuses
    await db.insert(invoicesTable)
      .values([
        {
          user_id: userId,
          client_id: clientId,
          invoice_number: 'INV-001',
          amount: '100.00',
          tax_amount: null,
          total_amount: '100.00',
          due_date: new Date('2024-01-15'),
          status: 'pending'
        },
        {
          user_id: userId,
          client_id: clientId,
          invoice_number: 'INV-002',
          amount: '200.00',
          tax_amount: null,
          total_amount: '200.00',
          due_date: new Date('2024-01-20'),
          status: 'paid'
        },
        {
          user_id: userId,
          client_id: clientId,
          invoice_number: 'INV-003',
          amount: '150.00',
          tax_amount: null,
          total_amount: '150.00',
          due_date: new Date('2024-01-25'),
          status: 'overdue'
        }
      ])
      .execute();

    const input: GetInvoicesInput = {
      user_id: userId,
      status: 'pending'
    };

    const result = await getInvoices(input);

    expect(result).toHaveLength(1);
    expect(result[0].status).toBe('pending');
    expect(result[0].invoice_number).toBe('INV-001');
    expect(result[0].amount).toBe(100.00);
  });

  it('should filter invoices by client_id', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        phone_number: '+1234567890',
        business_type: 'tutor',
        business_name: 'Test Business'
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create two test clients
    const clientResults = await db.insert(clientsTable)
      .values([
        {
          user_id: userId,
          name: 'Test Client 1'
        },
        {
          user_id: userId,
          name: 'Test Client 2'
        }
      ])
      .returning()
      .execute();
    const client1Id = clientResults[0].id;
    const client2Id = clientResults[1].id;

    // Create invoices for both clients
    await db.insert(invoicesTable)
      .values([
        {
          user_id: userId,
          client_id: client1Id,
          invoice_number: 'INV-001',
          amount: '100.00',
          tax_amount: null,
          total_amount: '100.00',
          due_date: new Date('2024-01-15'),
          status: 'pending'
        },
        {
          user_id: userId,
          client_id: client2Id,
          invoice_number: 'INV-002',
          amount: '200.00',
          tax_amount: null,
          total_amount: '200.00',
          due_date: new Date('2024-01-20'),
          status: 'paid'
        },
        {
          user_id: userId,
          client_id: client1Id,
          invoice_number: 'INV-003',
          amount: '150.00',
          tax_amount: null,
          total_amount: '150.00',
          due_date: new Date('2024-01-25'),
          status: 'paid'
        }
      ])
      .execute();

    const input: GetInvoicesInput = {
      user_id: userId,
      client_id: client1Id
    };

    const result = await getInvoices(input);

    expect(result).toHaveLength(2);
    result.forEach(invoice => {
      expect(invoice.client_id).toBe(client1Id);
    });
    
    // Should contain both invoices for client 1
    const invoiceNumbers = result.map(inv => inv.invoice_number).sort();
    expect(invoiceNumbers).toEqual(['INV-001', 'INV-003']);
  });

  it('should filter by both status and client_id', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        phone_number: '+1234567890',
        business_type: 'tutor',
        business_name: 'Test Business'
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create two test clients
    const clientResults = await db.insert(clientsTable)
      .values([
        {
          user_id: userId,
          name: 'Test Client 1'
        },
        {
          user_id: userId,
          name: 'Test Client 2'
        }
      ])
      .returning()
      .execute();
    const client1Id = clientResults[0].id;
    const client2Id = clientResults[1].id;

    // Create invoices with various combinations
    await db.insert(invoicesTable)
      .values([
        {
          user_id: userId,
          client_id: client1Id,
          invoice_number: 'INV-001',
          amount: '100.00',
          tax_amount: null,
          total_amount: '100.00',
          due_date: new Date('2024-01-15'),
          status: 'pending'
        },
        {
          user_id: userId,
          client_id: client1Id,
          invoice_number: 'INV-002',
          amount: '200.00',
          tax_amount: null,
          total_amount: '200.00',
          due_date: new Date('2024-01-20'),
          status: 'paid'
        },
        {
          user_id: userId,
          client_id: client2Id,
          invoice_number: 'INV-003',
          amount: '150.00',
          tax_amount: null,
          total_amount: '150.00',
          due_date: new Date('2024-01-25'),
          status: 'pending'
        }
      ])
      .execute();

    const input: GetInvoicesInput = {
      user_id: userId,
      client_id: client1Id,
      status: 'pending'
    };

    const result = await getInvoices(input);

    expect(result).toHaveLength(1);
    expect(result[0].client_id).toBe(client1Id);
    expect(result[0].status).toBe('pending');
    expect(result[0].invoice_number).toBe('INV-001');
    expect(result[0].amount).toBe(100.00);
  });

  it('should return empty array when no invoices match criteria', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        phone_number: '+1234567890',
        business_type: 'tutor',
        business_name: 'Test Business'
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    const input: GetInvoicesInput = {
      user_id: userId,
      status: 'paid'
    };

    const result = await getInvoices(input);

    expect(result).toHaveLength(0);
    expect(Array.isArray(result)).toBe(true);
  });

  it('should only return invoices for the specified user', async () => {
    // Create two test users
    const userResults = await db.insert(usersTable)
      .values([
        {
          phone_number: '+1234567890',
          business_type: 'tutor',
          business_name: 'Test Business 1'
        },
        {
          phone_number: '+1234567891',
          business_type: 'shop',
          business_name: 'Test Business 2'
        }
      ])
      .returning()
      .execute();
    const user1Id = userResults[0].id;
    const user2Id = userResults[1].id;

    // Create clients for both users
    const clientResults = await db.insert(clientsTable)
      .values([
        {
          user_id: user1Id,
          name: 'Client for User 1'
        },
        {
          user_id: user2Id,
          name: 'Client for User 2'
        }
      ])
      .returning()
      .execute();
    const client1Id = clientResults[0].id;
    const client2Id = clientResults[1].id;

    // Create invoices for both users
    await db.insert(invoicesTable)
      .values([
        {
          user_id: user1Id,
          client_id: client1Id,
          invoice_number: 'INV-USER1-001',
          amount: '100.00',
          tax_amount: null,
          total_amount: '100.00',
          due_date: new Date('2024-01-15'),
          status: 'pending'
        },
        {
          user_id: user2Id,
          client_id: client2Id,
          invoice_number: 'INV-USER2-001',
          amount: '200.00',
          tax_amount: null,
          total_amount: '200.00',
          due_date: new Date('2024-01-20'),
          status: 'pending'
        }
      ])
      .execute();

    const input: GetInvoicesInput = {
      user_id: user1Id
    };

    const result = await getInvoices(input);

    expect(result).toHaveLength(1);
    expect(result[0].user_id).toBe(user1Id);
    expect(result[0].invoice_number).toBe('INV-USER1-001');
  });
});