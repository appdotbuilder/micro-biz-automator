import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { otpsTable, usersTable } from '../db/schema';
import { type LoginInput, type CreateUserInput } from '../schema';
import { verifyLogin } from '../handlers/verify_login';
import { eq } from 'drizzle-orm';

// Test input data
const testUser: CreateUserInput = {
  phone_number: '+1234567890',
  business_type: 'tutor',
  business_name: 'Test Tutoring Business'
};

const validOtpCode = '123456';
const invalidOtpCode = '000000';

const createTestUser = async () => {
  const result = await db.insert(usersTable)
    .values({
      phone_number: testUser.phone_number,
      business_type: testUser.business_type,
      business_name: testUser.business_name
    })
    .returning()
    .execute();
  return result[0];
};

const createValidOtp = async (phoneNumber: string, code: string, expiresInMinutes: number = 10) => {
  const expiresAt = new Date();
  expiresAt.setMinutes(expiresAt.getMinutes() + expiresInMinutes);
  
  const result = await db.insert(otpsTable)
    .values({
      phone_number: phoneNumber,
      code: code,
      expires_at: expiresAt,
      verified: false
    })
    .returning()
    .execute();
  return result[0];
};

describe('verifyLogin', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should verify valid OTP and return user', async () => {
    // Create test user and valid OTP
    const user = await createTestUser();
    await createValidOtp(testUser.phone_number, validOtpCode);

    const loginInput: LoginInput = {
      phone_number: testUser.phone_number,
      otp_code: validOtpCode
    };

    const result = await verifyLogin(loginInput);

    // Should return the user
    expect(result).not.toBeNull();
    expect(result!.id).toEqual(user.id);
    expect(result!.phone_number).toEqual(testUser.phone_number);
    expect(result!.business_type).toEqual(testUser.business_type);
    expect(result!.business_name).toEqual(testUser.business_name);
    expect(result!.created_at).toBeInstanceOf(Date);
    expect(result!.updated_at).toBeInstanceOf(Date);
  });

  it('should mark OTP as verified after successful verification', async () => {
    // Create test user and valid OTP
    await createTestUser();
    const otp = await createValidOtp(testUser.phone_number, validOtpCode);

    const loginInput: LoginInput = {
      phone_number: testUser.phone_number,
      otp_code: validOtpCode
    };

    await verifyLogin(loginInput);

    // Check that OTP was marked as verified
    const updatedOtp = await db.select()
      .from(otpsTable)
      .where(eq(otpsTable.id, otp.id))
      .execute();

    expect(updatedOtp[0].verified).toBe(true);
  });

  it('should return null for invalid OTP code', async () => {
    // Create test user and valid OTP
    await createTestUser();
    await createValidOtp(testUser.phone_number, validOtpCode);

    const loginInput: LoginInput = {
      phone_number: testUser.phone_number,
      otp_code: invalidOtpCode
    };

    const result = await verifyLogin(loginInput);

    expect(result).toBeNull();
  });

  it('should return null for non-existent phone number', async () => {
    const loginInput: LoginInput = {
      phone_number: '+9999999999',
      otp_code: validOtpCode
    };

    const result = await verifyLogin(loginInput);

    expect(result).toBeNull();
  });

  it('should return null for expired OTP', async () => {
    // Create test user and expired OTP
    await createTestUser();
    await createValidOtp(testUser.phone_number, validOtpCode, -10); // Expired 10 minutes ago

    const loginInput: LoginInput = {
      phone_number: testUser.phone_number,
      otp_code: validOtpCode
    };

    const result = await verifyLogin(loginInput);

    expect(result).toBeNull();
  });

  it('should return null for already verified OTP', async () => {
    // Create test user and valid OTP, then mark it as verified
    await createTestUser();
    const otp = await createValidOtp(testUser.phone_number, validOtpCode);
    
    // Mark OTP as already verified
    await db.update(otpsTable)
      .set({ verified: true })
      .where(eq(otpsTable.id, otp.id))
      .execute();

    const loginInput: LoginInput = {
      phone_number: testUser.phone_number,
      otp_code: validOtpCode
    };

    const result = await verifyLogin(loginInput);

    expect(result).toBeNull();
  });

  it('should return null when OTP is valid but user does not exist', async () => {
    // Create valid OTP without creating a user
    await createValidOtp(testUser.phone_number, validOtpCode);

    const loginInput: LoginInput = {
      phone_number: testUser.phone_number,
      otp_code: validOtpCode
    };

    const result = await verifyLogin(loginInput);

    expect(result).toBeNull();

    // Verify OTP was still marked as verified
    const otpResult = await db.select()
      .from(otpsTable)
      .where(eq(otpsTable.phone_number, testUser.phone_number))
      .execute();

    expect(otpResult[0].verified).toBe(true);
  });

  it('should handle multiple OTPs and use the most recent valid one', async () => {
    // Create test user
    await createTestUser();
    
    // Create multiple OTPs - one expired, one valid
    await createValidOtp(testUser.phone_number, '111111', -5); // Expired
    const validOtp = await createValidOtp(testUser.phone_number, validOtpCode, 10); // Valid

    const loginInput: LoginInput = {
      phone_number: testUser.phone_number,
      otp_code: validOtpCode
    };

    const result = await verifyLogin(loginInput);

    expect(result).not.toBeNull();
    expect(result!.phone_number).toEqual(testUser.phone_number);

    // Verify the correct OTP was marked as verified
    const verifiedOtp = await db.select()
      .from(otpsTable)
      .where(eq(otpsTable.id, validOtp.id))
      .execute();

    expect(verifiedOtp[0].verified).toBe(true);
  });

  it('should not verify OTP twice', async () => {
    // Create test user and valid OTP
    const user = await createTestUser();
    await createValidOtp(testUser.phone_number, validOtpCode);

    const loginInput: LoginInput = {
      phone_number: testUser.phone_number,
      otp_code: validOtpCode
    };

    // First verification should succeed
    const firstResult = await verifyLogin(loginInput);
    expect(firstResult).not.toBeNull();
    expect(firstResult!.id).toEqual(user.id);

    // Second verification with same OTP should fail
    const secondResult = await verifyLogin(loginInput);
    expect(secondResult).toBeNull();
  });
});