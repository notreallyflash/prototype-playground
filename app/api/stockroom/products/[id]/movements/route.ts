import { apiWriteDenied } from "@/lib/access/server";
import { stockroomWrite } from "@/app/prototypes/stockroom/server";

export async function POST(request: Request, context: RouteContext<"/api/stockroom/products/[id]/movements">) {
  const denied = await apiWriteDenied(request);
  if (denied) return denied;
  const { id } = await context.params;
  return stockroomWrite(request, "recordMovement", { id });
}
