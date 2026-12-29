import { z } from "zod";
import { emailSchema, requestOtp } from "@/server/modules/iam";
import { config } from "@/server/shared/config";
import { apiRoute, parseBody } from "@/server/shared/http";

const bodySchema = z.object({ email: emailSchema });

export const POST = apiRoute(async (request) => {
  const { email } = await parseBody(
    request,
    bodySchema,
    "Informe um e-mail válido.",
  );
  await requestOtp(email);
  return Response.json(
    { resendAfterSeconds: config.otp.resendIntervalMs / 1000 },
    { headers: { "Cache-Control": "no-store" } },
  );
});
