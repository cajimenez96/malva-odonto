import { NextResponse, type NextRequest } from "next/server";

import { updateSession } from "@/lib/supabase/middleware";

// Next 16 renamed the `middleware` file convention to `proxy`.
const PUBLIC_PATHS = ["/login", "/auth/signout", "/ui-preview", "/api/health"];

function isPublic(pathname: string) {
  return PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

function withCookies(target: NextResponse, source: NextResponse) {
  source.cookies.getAll().forEach((cookie) => target.cookies.set(cookie));
  return target;
}

function isProfileArea(pathname: string) {
  return pathname === "/perfil" || pathname.startsWith("/perfil/");
}

function isUsersArea(pathname: string) {
  return pathname === "/usuarios" || pathname.startsWith("/usuarios/");
}

export async function proxy(request: NextRequest) {
  const { response, user, role } = await updateSession(request);
  const { pathname } = request.nextUrl;
  // The administrador only manages users (/usuarios); the odontologa lands on her panel.
  const home =
    role === "administrador"
      ? "/usuarios"
      : role === "odontologa"
        ? "/inicio"
        : "/agenda";

  if (pathname === "/") {
    const target = new URL(user ? home : "/login", request.url);
    return withCookies(NextResponse.redirect(target), response);
  }

  if (user && pathname === "/login") {
    return withCookies(
      NextResponse.redirect(new URL(home, request.url)),
      response,
    );
  }

  // Role areas: administrador -> only /usuarios (+ own /perfil); everyone else -> never /usuarios.
  // API routes keep their own checks (RLS rejects the administrador anyway).
  if (user && !isPublic(pathname) && !pathname.startsWith("/api/")) {
    const isAdmin = role === "administrador";
    if (isAdmin !== isUsersArea(pathname) && !isProfileArea(pathname)) {
      return withCookies(
        NextResponse.redirect(new URL(home, request.url)),
        response,
      );
    }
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
