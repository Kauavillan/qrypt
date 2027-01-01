import { z } from "zod";
import {
  displayNameSchema,
  getProfile,
  requireApiSession,
  updateProfile,
  type Profile,
} from "@/server/modules/iam";
import { config } from "@/server/shared/config";
import { apiRoute, parseBody } from "@/server/shared/http";

// Só o nome é lido do corpo: campos a mais são descartados.
const bodySchema = z.object({ displayName: displayNameSchema });

const profileResponse = (profile: Profile) =>
  Response.json(profile, { headers: { "Cache-Control": "no-store" } });

export const GET = apiRoute(async (request) => {
  const { userId } = await requireApiSession(request);
  return profileResponse(await getProfile(userId));
});

export const PATCH = apiRoute(async (request) => {
  const { userId } = await requireApiSession(request);
  const input = await parseBody(
    request,
    bodySchema,
    `Informe um nome de até ${config.account.displayNameMaxLength} caracteres, com letras ou números. Se o texto foi colado, digite-o de novo: ele pode trazer caracteres invisíveis.`,
  );
  return profileResponse(await updateProfile(userId, input));
});
