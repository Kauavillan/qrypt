import { z } from "zod";
import { emailSchema, passwordSchema, signIn } from "@/server/modules/iam";
import { apiRoute, parseBody } from "@/server/shared/http";

const bodySchema = z.object({ email: emailSchema, password: passwordSchema });

export const POST = apiRoute(async (request) => {
  const credentials = await parseBody(
    request,
    bodySchema,
    "Informe um e-mail e uma senha válidos.",
  );
  await signIn(credentials);
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
});
