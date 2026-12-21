import { NextResponse, type NextRequest } from "next/server";
import { trackBrowserPageView } from "@/lib/storely-track";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { path?: unknown } | null;
  const path = typeof body?.path === "string" ? body.path : "";
  if (path.startsWith("/")) await trackBrowserPageView(path);
  return new NextResponse(null, { status: 204 });
}
