import { getDomain, requireApiSession } from "@/server/modules/iam";
import { apiRoute } from "@/server/shared/http";

export const GET = apiRoute<RouteContext<"/api/domains/[id]">>(
  async (request, context) => {
    const { userId } = await requireApiSession(request);
    const { id } = await context.params;
    return Response.json(await getDomain(userId, id), {
      headers: { "Cache-Control": "no-store" },
    });
  },
);
