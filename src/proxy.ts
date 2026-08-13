import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { REQUEST_ID_HEADER } from "@/lib/audit";

/**
 * Stamps a request id on every request/response. Downstream code (policy.ts
 * via audit.ts's getRequestId()) reads it back off the incoming request
 * headers; the response also carries it so a client (or the /audit/request/
 * [id] page) can correlate a specific HTTP response with its audit trail
 * and, for a denial, the exact policy rule that produced it.
 */
export function proxy(request: NextRequest) {
  const requestId = request.headers.get(REQUEST_ID_HEADER) ?? crypto.randomUUID();

  const forwardedRequestHeaders = new Headers(request.headers);
  forwardedRequestHeaders.set(REQUEST_ID_HEADER, requestId);

  const response = NextResponse.next({ request: { headers: forwardedRequestHeaders } });
  response.headers.set(REQUEST_ID_HEADER, requestId);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
