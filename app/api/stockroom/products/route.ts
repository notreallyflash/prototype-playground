import { apiAccessDenied, apiWriteDenied } from "@/lib/access/server";
import { stockroomRead, stockroomWrite } from "@/app/prototypes/stockroom/server";

export async function GET(request: Request) {
  const denied = await apiAccessDenied();
  if (denied) return denied;
  return stockroomRead("listProducts", { params: new URL(request.url).searchParams });
}

export async function POST(request: Request) {
  const denied = await apiWriteDenied(request);
  if (denied) return denied;
  return stockroomWrite(request, "createProduct");
}
