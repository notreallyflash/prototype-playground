import { apiWriteDenied } from "@/lib/access/server";
import { stockroomWrite } from "@/app/prototypes/stockroom/server";

export async function PATCH(request: Request, context: RouteContext<"/api/stockroom/categories/[id]">) {
  const denied = await apiWriteDenied(request);
  if (denied) return denied;
  const { id } = await context.params;
  return stockroomWrite(request, "updateCategory", { id });
}
