import { z } from "zod";
import {
  addDomain,
  listDomains,
  requireApiSession,
} from "@/server/modules/iam";
import { apiRoute, parseBody } from "@/server/shared/http";

// Só o nome é lido do corpo; ele é conferido no caso de uso.
const bodySchema = z.object({ hostname: z.string().max(253) });

const respond = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export const GET = apiRoute(async (request) => {
  const { userId } = await requireApiSession(request);
  return respond({ domains: await listDomains(userId) });
});

export const POST = apiRoute(async (request) => {
  const { userId } = await requireApiSession(request);
  const { hostname } = await parseBody(
    request,
    bodySchema,
    "Informe um domínio de até 253 caracteres.",
  );
  return respond(await addDomain(userId, hostname), 201);
});
