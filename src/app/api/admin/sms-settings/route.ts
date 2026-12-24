import { z } from "zod";
import { connectDb } from "@/lib/db";
import { requireAdminPermission } from "@/lib/auth";
import { SmsOtpSettings } from "@/lib/models";
import { apiError, readJson } from "@/lib/http";
import { encryptSmsApiKey, getSmsOtpConfiguration, hasSmsOtpApiKey } from "@/lib/sms-otp";

const schema = z.object({
  enabled: z.boolean(),
  senderId: z.string().trim().max(20),
  messageTemplate: z.string().trim().min(1).max(500).refine((value) => value.includes("{otp}"), "Message template must include {otp}."),
  orderConfirmationSmsEnabled: z.boolean().optional(),
  orderConfirmationMessageTemplate: z.string().trim().min(1).max(500).optional(),
  apiKey: z.string().trim().max(512).optional(),
  clearApiKey: z.boolean().optional(),
});

export async function GET() {
  const access = await requireAdminPermission("sms_settings.view");
  if ("error" in access) return access.error;
  try {
    await connectDb();
    const configuration = await getSmsOtpConfiguration();
    return Response.json({
      enabled: configuration.enabled,
      senderId: configuration.senderId,
      messageTemplate: configuration.messageTemplate,
      orderConfirmationSmsEnabled: configuration.orderConfirmationSmsEnabled,
      orderConfirmationMessageTemplate: configuration.orderConfirmationMessageTemplate,
      apiKeyConfigured: hasSmsOtpApiKey(configuration),
    });
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: Request) {
  const access = await requireAdminPermission("sms_settings.edit");
  if ("error" in access) return access.error;
  try {
    const parsed = await readJson(request, schema);
    if ("error" in parsed) return parsed.error;
    await connectDb();
    const current = await getSmsOtpConfiguration();
    const senderId = parsed.data.senderId.trim();
    const messageTemplate = parsed.data.messageTemplate.trim();
    const orderConfirmationSmsEnabled = parsed.data.orderConfirmationSmsEnabled ?? current.orderConfirmationSmsEnabled;
    const orderConfirmationMessageTemplate = parsed.data.orderConfirmationMessageTemplate?.trim()
      ?? current.orderConfirmationMessageTemplate;
    const encryptedApiKey = parsed.data.apiKey?.trim()
      ? encryptSmsApiKey(parsed.data.apiKey.trim())
      : parsed.data.clearApiKey ? "" : current.encryptedApiKey;
    const nextConfiguration = { ...current, senderId, messageTemplate, orderConfirmationSmsEnabled, orderConfirmationMessageTemplate, encryptedApiKey };
    if ((parsed.data.enabled || orderConfirmationSmsEnabled) && (!senderId || !hasSmsOtpApiKey(nextConfiguration))) {
      return Response.json({ error: "Add a sender ID and BulkSMSBD API key before enabling SMS notifications." }, { status: 400 });
    }
    if (orderConfirmationSmsEnabled
      && (!orderConfirmationMessageTemplate.includes("{orderNumber}") || !orderConfirmationMessageTemplate.includes("{total}"))) {
      return Response.json({ error: "Order confirmation message must include {orderNumber} and {total}." }, { status: 400 });
    }

    await SmsOtpSettings.findOneAndUpdate(
      { _id: "sms-otp" },
      {
        $set: {
          enabled: parsed.data.enabled,
          senderId,
          messageTemplate,
          orderConfirmationSmsEnabled,
          orderConfirmationMessageTemplate,
          encryptedApiKey,
          updatedBy: access.user.id,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
    );
    return Response.json({
      enabled: parsed.data.enabled,
      senderId,
      messageTemplate,
      orderConfirmationSmsEnabled,
      orderConfirmationMessageTemplate,
      apiKeyConfigured: hasSmsOtpApiKey(nextConfiguration),
    });
  } catch (error) {
    return apiError(error);
  }
}
