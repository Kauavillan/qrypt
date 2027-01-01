import { renewDomainToken, requireApiSession } from "@/server/modules/iam";
import { apiRoute } from "@/server/shared/http";

export const POST = apiRoute<RouteContext<"/api/domains/[id]/token">>(
  async (request, context) => {
    const { userId } = await requireApiSession(request);
    const { id } = await context.params;
    return Response.json(await renewDomainToken(userId, id), {
      headers: { "Cache-Control": "no-store" },
    });
  },
);
