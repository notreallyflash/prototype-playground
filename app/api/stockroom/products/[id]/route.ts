import { apiAccessDenied, apiWriteDenied } from "@/lib/access/server";
import { stockroomRead, stockroomWrite } from "@/app/prototypes/stockroom/server";

export async function GET(_request: Request, context: RouteContext<"/api/stockroom/products/[id]">) {
  const denied = await apiAccessDenied();
  if (denied) return denied;
  const { id } = await context.params;
  return stockroomRead("getProduct", { id });
}

export async function PATCH(request: Request, context: RouteContext<"/api/stockroom/products/[id]">) {
  const denied = await apiWriteDenied(request);
  if (denied) return denied;
  const { id } = await context.params;
  return stockroomWrite(request, "updateProduct", { id });
}
