import { z } from "zod";
import { connectDb } from "@/lib/db";
import { clientKey, rateLimit, readJson } from "@/lib/http";
import { sendSmsOtp } from "@/lib/sms-otp";

const schema = z.object({ phone: z.string().regex(/^01\d{9}$/, "Enter a valid 11-digit Bangladesh mobile number.") });

export async function POST(request: Request) {
  if (!rateLimit(clientKey(request, "checkout-otp-send"), 5, 60_000)) {
    return Response.json({ error: "Too many OTP requests. Please try again shortly." }, { status: 429 });
  }
  try {
    const parsed = await readJson(request, schema);
    if ("error" in parsed) return parsed.error;
    await connectDb();
    const result = await sendSmsOtp(parsed.data.phone);
    return Response.json({ ok: true, ...result });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "";
    const isCooldown = detail.includes("wait at least 60 seconds");
    const isDisabled = detail.includes("currently disabled");
    const isConfigurationError = detail.includes("not configured");
    const message = isCooldown || isDisabled || isConfigurationError
      ? detail
      : "We couldn't send your verification SMS. Your order has not been placed. Please try again later or contact the store.";
    const status = isCooldown ? 429 : isDisabled ? 409 : isConfigurationError ? 503 : 502;
    if (status === 502) console.error("POST /api/checkout/otp/send error:", error);
    return Response.json({ error: message }, { status });
  }
}
