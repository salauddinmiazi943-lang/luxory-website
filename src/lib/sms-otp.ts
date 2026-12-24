import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import { SmsOtpChallenge, SmsOtpRateLimit, SmsOtpSettings } from "@/lib/models";

const DEFAULT_MESSAGE = "Your Luxora verification code is {otp}. It expires in 5 minutes.";
const OTP_LIFETIME_MS = 5 * 60_000;
type BulkSmsResponse = { response_code?: number; error_message?: string; success_message?: string };

export type SmsOtpConfiguration = {
  enabled: boolean;
  senderId: string;
  messageTemplate: string;
  orderConfirmationSmsEnabled: boolean;
  orderConfirmationMessageTemplate: string;
  encryptedApiKey: string;
  updatedBy: string;
};

export async function getSmsOtpConfiguration(): Promise<SmsOtpConfiguration> {
  const saved = await SmsOtpSettings.findById("sms-otp").lean();
  return {
    enabled: saved?.enabled ?? false,
    senderId: saved?.senderId ?? "",
    messageTemplate: saved?.messageTemplate || DEFAULT_MESSAGE,
    orderConfirmationSmsEnabled: saved?.orderConfirmationSmsEnabled ?? false,
    orderConfirmationMessageTemplate: saved?.orderConfirmationMessageTemplate
      || "ধন্যবাদ, আপনার অর্ডার নিশ্চিত হয়েছে। অর্ডার নম্বর: {orderNumber}, মোট টাকা: ৳{total}।",
    encryptedApiKey: saved?.encryptedApiKey ?? "",
    updatedBy: saved?.updatedBy ?? "",
  };
}

export function hasSmsOtpApiKey(configuration: SmsOtpConfiguration) {
  return Boolean(configuration.encryptedApiKey || process.env.BULKSMSBD_API_KEY?.trim());
}

function encryptionKey() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error("JWT_SECRET must be set to encrypt SMS settings.");
  return createHash("sha256").update(`luxora-sms-settings:${secret}`).digest();
}

export function encryptSmsApiKey(apiKey: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(apiKey, "utf8"), cipher.final()]);
  return `${iv.toString("hex")}.${cipher.getAuthTag().toString("hex")}.${ciphertext.toString("hex")}`;
}

function decryptSmsApiKey(value: string) {
  const [ivHex, tagHex, ciphertextHex] = value.split(".");
  if (!ivHex || !tagHex || !ciphertextHex) throw new Error("Stored BulkSMSBD API key is invalid.");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertextHex, "hex")), decipher.final()]).toString("utf8");
}

function otpHash(phone: string, value: string) {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error("JWT_SECRET must be set to protect SMS verification codes.");
  return createHmac("sha256", secret).update(`${phone}:${value}`).digest("hex");
}

function dailyKey() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

async function reserveSend(phone: string) {
  const now = new Date();
  const previousDay = dailyKey();
  const cutoff = new Date(now.getTime() - 60_000);
  const cleanupAt = new Date(now.getTime() + 48 * 60 * 60_000);
  const result = await SmsOtpRateLimit.findOneAndUpdate(
    { _id: phone },
    [
      {
        $set: {
          _dayCount: { $cond: [{ $eq: ["$dayKey", previousDay] }, { $ifNull: ["$count", 0] }, 0] },
          _cooldownPassed: { $or: [{ $eq: [{ $type: "$lastSentAt" }, "missing"] }, { $lte: ["$lastSentAt", cutoff] }] },
        },
      },
      {
        $set: {
          sendAllowed: { $and: [{ $lt: ["$_dayCount", 5] }, "$_cooldownPassed"] },
        },
      },
      {
        $set: {
          dayKey: previousDay,
          count: { $cond: ["$sendAllowed", { $add: ["$_dayCount", 1] }, "$_dayCount"] },
          lastSentAt: { $cond: ["$sendAllowed", now, "$lastSentAt"] },
          cleanupAt: { $cond: ["$sendAllowed", cleanupAt, "$cleanupAt"] },
        },
      },
      { $unset: ["_dayCount", "_cooldownPassed"] },
    ],
    { upsert: true, new: true },
  ).lean();
  return result?.sendAllowed === true;
}

async function sendBulkSms(phone: string, message: string, configuration: SmsOtpConfiguration) {
  const apiKey = configuration.encryptedApiKey
    ? decryptSmsApiKey(configuration.encryptedApiKey)
    : process.env.BULKSMSBD_API_KEY?.trim();
  if (!apiKey) throw new Error("SMS verification is enabled, but the BulkSMSBD API key is not configured.");
  if (!configuration.senderId.trim()) throw new Error("SMS verification is enabled, but the sender ID is not configured.");

  const body = new URLSearchParams({
    api_key: apiKey,
    type: "text",
    number: `88${phone}`,
    senderid: configuration.senderId,
    message,
  });
  let response: Response;
  try {
    response = await fetch("https://bulksmsbd.net/api/smsapi", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
  } catch {
    throw new Error("BulkSMSBD could not be reached.");
  }
  const text = await response.text();
  let result: BulkSmsResponse | null = null;
  try {
    result = text ? JSON.parse(text) as BulkSmsResponse : null;
  } catch {
    result = null;
  }
  if (!response.ok || (result?.response_code !== undefined && result.response_code !== 202)
    || (!result && /error|failed|invalid/i.test(text))) {
    throw new Error(result?.error_message || `BulkSMSBD could not send the verification SMS${response.status ? ` (HTTP ${response.status})` : ""}.`);
  }
}

export async function sendSmsOtp(phone: string) {
  const configuration = await getSmsOtpConfiguration();
  if (!configuration.enabled) throw new Error("SMS verification is currently disabled.");
  if (!hasSmsOtpApiKey(configuration) || !configuration.senderId.trim()) {
    throw new Error("SMS verification is enabled but not fully configured. Please contact the store.");
  }
  if (!await reserveSend(phone)) {
    throw new Error("Please wait at least 60 seconds before requesting another code. A maximum of 5 codes can be sent to this number per day.");
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const expiresAt = new Date(Date.now() + OTP_LIFETIME_MS);
  await SmsOtpChallenge.findOneAndUpdate(
    { _id: phone },
    { $set: { codeHash: otpHash(phone, code), expiresAt, attempts: 0 }, $unset: { verifiedAt: 1, verifiedTokenHash: 1, consumedAt: 1 } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  const message = configuration.messageTemplate.replace(/\{otp\}/g, code);
  try {
    await sendBulkSms(phone, message, configuration);
  } catch (error) {
    await SmsOtpChallenge.updateOne({ _id: phone, codeHash: otpHash(phone, code) }, { $set: { expiresAt: new Date() }, $unset: { codeHash: 1 } });
    throw error;
  }
  return { expiresInSeconds: OTP_LIFETIME_MS / 1000, resendAfterSeconds: 60 };
}

export async function sendSmsNotification(phone: string, message: string, savedConfiguration?: SmsOtpConfiguration) {
  const configuration = savedConfiguration ?? await getSmsOtpConfiguration();
  if (!hasSmsOtpApiKey(configuration) || !configuration.senderId.trim()) {
    throw new Error("BulkSMSBD API key or sender ID is not configured.");
  }
  await sendBulkSms(phone, message, configuration);
}

export async function verifySmsOtp(phone: string, code: string) {
  const now = new Date();
  const token = randomBytes(32).toString("hex");
  const codeHash = otpHash(phone, code);
  const verified = await SmsOtpChallenge.findOneAndUpdate(
    { _id: phone, codeHash, expiresAt: { $gt: now }, attempts: { $lt: 5 }, verifiedAt: { $exists: false }, consumedAt: { $exists: false } },
    { $set: { verifiedAt: now, verifiedTokenHash: otpHash(phone, token) } },
    { new: true },
  );
  if (!verified) {
    await SmsOtpChallenge.updateOne(
      { _id: phone, expiresAt: { $gt: now }, attempts: { $lt: 5 }, verifiedAt: { $exists: false }, consumedAt: { $exists: false } },
      { $inc: { attempts: 1 } },
    );
    return null;
  }
  return token;
}

export function smsOtpTokenHash(phone: string, token: string) {
  return otpHash(phone, token);
}

export async function hasVerifiedSmsOtp(phone: string, token: string) {
  const now = new Date();
  return Boolean(await SmsOtpChallenge.exists({
    _id: phone,
    verifiedTokenHash: smsOtpTokenHash(phone, token),
    expiresAt: { $gt: now },
    verifiedAt: { $exists: true },
    consumedAt: { $exists: false },
  }));
}

export async function consumeSmsOtp(phone: string, token: string) {
  const now = new Date();
  const result = await SmsOtpChallenge.updateOne(
    {
      _id: phone,
      verifiedTokenHash: smsOtpTokenHash(phone, token),
      expiresAt: { $gt: now },
      verifiedAt: { $exists: true },
      consumedAt: { $exists: false },
    },
    { $set: { consumedAt: now } },
  );
  return result.modifiedCount === 1;
}

export async function releaseSmsOtp(phone: string, token: string) {
  await SmsOtpChallenge.updateOne(
    { _id: phone, verifiedTokenHash: smsOtpTokenHash(phone, token), consumedAt: { $exists: true } },
    { $unset: { consumedAt: 1 } },
  );
}
