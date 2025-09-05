import { db } from '../db';
import { otpsTable } from '../db/schema';
import { type SendOtpInput, type OTP } from '../schema';
import { eq } from 'drizzle-orm';

export const sendOtp = async (input: SendOtpInput): Promise<OTP> => {
  try {
    // Generate a random 6-digit OTP code
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    
    // Set expiration time to 10 minutes from now
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    
    // Invalidate any existing OTPs for this phone number
    await db.update(otpsTable)
      .set({ verified: true }) // Mark as verified to prevent reuse
      .where(eq(otpsTable.phone_number, input.phone_number))
      .execute();
    
    // Insert new OTP record
    const result = await db.insert(otpsTable)
      .values({
        phone_number: input.phone_number,
        code: otpCode,
        expires_at: expiresAt,
        verified: false
      })
      .returning()
      .execute();
    
    const otp = result[0];
    
    // In production, this would integrate with SMS service (Twilio, AWS SNS, etc.)
    // For development/testing, we just store it in the database
    console.log(`OTP for ${input.phone_number}: ${otpCode}`);
    
    return otp;
  } catch (error) {
    console.error('OTP generation failed:', error);
    throw error;
  }
};