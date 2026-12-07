import { NextResponse, type NextRequest } from "next/server";

import { updateSession } from "@/lib/supabase/middleware";

// Next 16 renamed the `middleware` file convention to `proxy`.
const CHANGE_PASSWORD_PATH = "/cambiar-contrasena";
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
  const { response, user, role, mustChangePassword } =
    await updateSession(request);
  const { pathname } = request.nextUrl;
  // The administrador only manages users (/usuarios); odontologa and secretaria land on their panel.
  const home = role === "administrador" ? "/usuarios" : "/inicio";

  // Accounts with a temporary password can only reach the change-password page (and sign out).
  if (user && mustChangePassword) {
    if (
      pathname === CHANGE_PASSWORD_PATH ||
      pathname.startsWith("/auth/signout")
    ) {
      return response;
    }
    if (pathname === "/api/health") return response;
    if (pathname.startsWith("/api/")) {
      return withCookies(
        NextResponse.json(
          { error: "password_change_required" },
          { status: 403 },
        ),
        response,
      );
    }
    return withCookies(
      NextResponse.redirect(new URL(CHANGE_PASSWORD_PATH, request.url)),
      response,
    );
  }

  if (user && pathname === CHANGE_PASSWORD_PATH) {
    return withCookies(
      NextResponse.redirect(new URL(home, request.url)),
      response,
    );
  }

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
