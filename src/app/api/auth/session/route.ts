import { NextResponse } from "next/server";
import { z } from "zod";
import {
  clearSessionCookie,
  emailSchema,
  passwordSchema,
  setSessionCookie,
  signIn,
} from "@/server/modules/iam";
import { apiRoute, parseBody } from "@/server/shared/http";

const bodySchema = z.object({ email: emailSchema, password: passwordSchema });

const noContent = () =>
  new NextResponse(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });

export const POST = apiRoute(async (request) => {
  const credentials = await parseBody(
    request,
    bodySchema,
    "Informe um e-mail e uma senha válidos.",
  );
  const account = await signIn(credentials);
  const response = noContent();
  await setSessionCookie(response, account);
  return response;
});

/** Sai deste navegador, exista ou não uma sessão válida. */
export const DELETE = apiRoute(async () => {
  const response = noContent();
  clearSessionCookie(response);
  return response;
});
