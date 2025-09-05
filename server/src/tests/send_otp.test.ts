import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { otpsTable } from '../db/schema';
import { type SendOtpInput } from '../schema';
import { sendOtp } from '../handlers/send_otp';
import { eq, and, gt } from 'drizzle-orm';

// Test input
const testInput: SendOtpInput = {
  phone_number: '+1234567890'
};

describe('sendOtp', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should generate and save OTP', async () => {
    const result = await sendOtp(testInput);

    // Verify basic fields
    expect(result.phone_number).toEqual('+1234567890');
    expect(result.code).toMatch(/^\d{6}$/); // 6-digit code
    expect(result.verified).toBe(false);
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.expires_at).toBeInstanceOf(Date);
    
    // Verify expiration is approximately 10 minutes from now
    const now = new Date();
    const timeDiff = result.expires_at.getTime() - now.getTime();
    expect(timeDiff).toBeGreaterThan(9 * 60 * 1000); // At least 9 minutes
    expect(timeDiff).toBeLessThan(11 * 60 * 1000); // At most 11 minutes
  });

  it('should save OTP to database', async () => {
    const result = await sendOtp(testInput);

    // Query database to verify OTP was saved
    const otps = await db.select()
      .from(otpsTable)
      .where(eq(otpsTable.id, result.id))
      .execute();

    expect(otps).toHaveLength(1);
    expect(otps[0].phone_number).toEqual('+1234567890');
    expect(otps[0].code).toEqual(result.code);
    expect(otps[0].verified).toBe(false);
    expect(otps[0].expires_at).toBeInstanceOf(Date);
  });

  it('should invalidate existing OTPs for same phone number', async () => {
    // Create first OTP
    const firstOtp = await sendOtp(testInput);

    // Create second OTP for same phone number
    const secondOtp = await sendOtp(testInput);

    // Verify both OTPs exist in database
    const allOtps = await db.select()
      .from(otpsTable)
      .where(eq(otpsTable.phone_number, testInput.phone_number))
      .execute();

    expect(allOtps).toHaveLength(2);

    // First OTP should be marked as verified (invalidated)
    const firstOtpFromDb = allOtps.find(otp => otp.id === firstOtp.id);
    expect(firstOtpFromDb?.verified).toBe(true);

    // Second OTP should be active
    const secondOtpFromDb = allOtps.find(otp => otp.id === secondOtp.id);
    expect(secondOtpFromDb?.verified).toBe(false);
  });

  it('should generate unique codes for different requests', async () => {
    const firstInput: SendOtpInput = { phone_number: '+1111111111' };
    const secondInput: SendOtpInput = { phone_number: '+2222222222' };

    const firstResult = await sendOtp(firstInput);
    const secondResult = await sendOtp(secondInput);

    // Codes should be different (extremely unlikely to be same with random generation)
    expect(firstResult.code).not.toEqual(secondResult.code);
    expect(firstResult.phone_number).not.toEqual(secondResult.phone_number);
  });

  it('should handle multiple OTPs for different phone numbers', async () => {
    const input1: SendOtpInput = { phone_number: '+1111111111' };
    const input2: SendOtpInput = { phone_number: '+2222222222' };

    await sendOtp(input1);
    await sendOtp(input2);

    // Verify both OTPs exist and are active
    const activeOtps = await db.select()
      .from(otpsTable)
      .where(
        and(
          eq(otpsTable.verified, false),
          gt(otpsTable.expires_at, new Date())
        )
      )
      .execute();

    expect(activeOtps).toHaveLength(2);

    const phoneNumbers = activeOtps.map(otp => otp.phone_number).sort();
    expect(phoneNumbers).toEqual(['+1111111111', '+2222222222']);
  });

  it('should set expiration time correctly', async () => {
    const beforeRequest = new Date();
    const result = await sendOtp(testInput);
    const afterRequest = new Date();

    // Check that expiration is approximately 10 minutes from request time
    const expectedMinExpiry = new Date(beforeRequest.getTime() + 10 * 60 * 1000);
    const expectedMaxExpiry = new Date(afterRequest.getTime() + 10 * 60 * 1000);

    expect(result.expires_at.getTime()).toBeGreaterThanOrEqual(expectedMinExpiry.getTime());
    expect(result.expires_at.getTime()).toBeLessThanOrEqual(expectedMaxExpiry.getTime());
  });

  it('should generate 6-digit numeric codes', async () => {
    // Generate multiple OTPs to test code format consistency
    const results = await Promise.all([
      sendOtp({ phone_number: '+1111111111' }),
      sendOtp({ phone_number: '+2222222222' }),
      sendOtp({ phone_number: '+3333333333' })
    ]);

    results.forEach(result => {
      expect(result.code).toMatch(/^\d{6}$/);
      expect(result.code.length).toBe(6);
      expect(parseInt(result.code)).toBeGreaterThanOrEqual(100000);
      expect(parseInt(result.code)).toBeLessThanOrEqual(999999);
    });
  });
});