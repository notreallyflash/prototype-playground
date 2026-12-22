import { apiWriteDenied } from "@/lib/access/server";
import { stockroomWrite } from "@/app/prototypes/stockroom/server";

export async function POST(request: Request) {
  const denied = await apiWriteDenied(request);
  if (denied) return denied;
  return stockroomWrite(request, "resetDemo");
}
