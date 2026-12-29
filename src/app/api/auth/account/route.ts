import { z } from "zod";
import {
  createAccount,
  displayNameSchema,
  emailSchema,
  newPasswordSchema,
} from "@/server/modules/iam";
import { config } from "@/server/shared/config";
import { apiRoute, parseBody } from "@/server/shared/http";

const bodySchema = z.object({
  name: displayNameSchema,
  email: emailSchema,
  password: newPasswordSchema,
  code: z.string().regex(new RegExp(`^\\d{${config.otp.digits}}$`)),
});

export const POST = apiRoute(async (request) => {
  const input = await parseBody(
    request,
    bodySchema,
    "Confira o nome, o e-mail, a senha e o código informados.",
  );
  await createAccount(input);
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
});
