import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const protectedPrefixes = ["/admin", "/rh", "/employe"];
  const isProtected = protectedPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  if (!isProtected) return NextResponse.next();

  const token = await getToken({
    req: request,
    secret: process.env.AUTH_SECRET || "lamas-dev-auth-secret-2026",
  });

  if (!token) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const role = String(token.role || "EMPLOYE");

  if (pathname.startsWith("/admin") && role !== "ADMINISTRATEUR") {
    return NextResponse.redirect(new URL("/employe", request.url));
  }

  if (
    pathname.startsWith("/rh") &&
    role !== "RESPONSABLE_RH" &&
    role !== "ADMINISTRATEUR"
  ) {
    return NextResponse.redirect(new URL("/employe", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/rh/:path*", "/employe/:path*"],
};

