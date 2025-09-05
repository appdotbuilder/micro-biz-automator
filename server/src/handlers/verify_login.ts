import { db } from '../db';
import { otpsTable, usersTable } from '../db/schema';
import { type LoginInput, type User } from '../schema';
import { eq, and } from 'drizzle-orm';

export const verifyLogin = async (input: LoginInput): Promise<User | null> => {
  try {
    // Step 1: Check if OTP exists and is valid (not expired, not already verified)
    const otpResult = await db.select()
      .from(otpsTable)
      .where(
        and(
          eq(otpsTable.phone_number, input.phone_number),
          eq(otpsTable.code, input.otp_code),
          eq(otpsTable.verified, false)
        )
      )
      .orderBy(otpsTable.created_at)
      .limit(1)
      .execute();

    if (otpResult.length === 0) {
      // No valid OTP found
      return null;
    }

    const otp = otpResult[0];

    // Step 2: Check if OTP has expired
    const now = new Date();
    if (now > otp.expires_at) {
      // OTP has expired
      return null;
    }

    // Step 3: Mark OTP as verified
    await db.update(otpsTable)
      .set({ verified: true })
      .where(eq(otpsTable.id, otp.id))
      .execute();

    // Step 4: Return the user associated with the phone number
    const userResult = await db.select()
      .from(usersTable)
      .where(eq(usersTable.phone_number, input.phone_number))
      .limit(1)
      .execute();

    if (userResult.length === 0) {
      // OTP is valid but user doesn't exist - this might trigger user creation flow
      return null;
    }

    return userResult[0];
  } catch (error) {
    console.error('Login verification failed:', error);
    throw error;
  }
};