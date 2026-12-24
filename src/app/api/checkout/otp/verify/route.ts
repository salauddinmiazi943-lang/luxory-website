import { z } from "zod";
import { connectDb } from "@/lib/db";
import { apiError, clientKey, rateLimit, readJson } from "@/lib/http";
import { verifySmsOtp } from "@/lib/sms-otp";

const schema = z.object({
  phone: z.string().regex(/^01\d{9}$/, "Enter a valid 11-digit Bangladesh mobile number."),
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit OTP."),
});

export async function POST(request: Request) {
  if (!rateLimit(clientKey(request, "checkout-otp-verify"), 10, 60_000)) {
    return Response.json({ error: "Too many verification attempts. Please try again shortly." }, { status: 429 });
  }
  try {
    const parsed = await readJson(request, schema);
    if ("error" in parsed) return parsed.error;
    await connectDb();
    const verificationToken = await verifySmsOtp(parsed.data.phone, parsed.data.code);
    if (!verificationToken) return Response.json({ error: "The OTP is incorrect or expired. Request a new code and try again." }, { status: 400 });
    return Response.json({ ok: true, verificationToken });
  } catch (error) {
    return apiError(error);
  }
}
