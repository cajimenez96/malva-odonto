import { NextResponse, type NextRequest } from "next/server";

import { updateSession } from "@/lib/supabase/middleware";

// Next 16 renamed the `middleware` file convention to `proxy`.
const PUBLIC_PATHS = ["/login", "/ui-preview", "/api/health"];

function isPublic(pathname: string) {
  return PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

function withCookies(target: NextResponse, source: NextResponse) {
  source.cookies.getAll().forEach((cookie) => target.cookies.set(cookie));
  return target;
}

export async function proxy(request: NextRequest) {
  const { response, user } = await updateSession(request);
  const { pathname } = request.nextUrl;

  if (pathname === "/") {
    const target = new URL(user ? "/agenda" : "/login", request.url);
    return withCookies(NextResponse.redirect(target), response);
  }

  if (user && pathname === "/login") {
    return withCookies(
      NextResponse.redirect(new URL("/agenda", request.url)),
      response,
    );
  }

  if (!user && !isPublic(pathname)) {
    if (pathname.startsWith("/api/")) {
      return withCookies(
        NextResponse.json({ error: "unauthorized" }, { status: 401 }),
        response,
      );
    }
    return withCookies(
      NextResponse.redirect(new URL("/login", request.url)),
      response,
    );
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
