import { NextResponse, type NextRequest } from "next/server";
import { readAuthConfig, SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";

/**
 * Every page requires a valid, signed session cookie except /login.
 * The check is a signature verification only, so it stays fast.
 */
export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const authed = await verifySessionToken(readAuthConfig(), req.cookies.get(SESSION_COOKIE)?.value);
  const onLogin = pathname === "/login";

  if (!authed && !onLogin) {
    const url = new URL("/login", req.nextUrl);
    if (pathname !== "/" || search) url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  if (authed && onLogin) {
    return NextResponse.redirect(new URL("/", req.nextUrl));
  }

  const res = NextResponse.next();
  // Signed-in pages should never be served from a shared cache.
  if (!onLogin) res.headers.set("Cache-Control", "private, no-store");
  return res;
}

export const config = {
  // Everything except Next internals and public static files.
  matcher: ["/((?!_next/static|_next/image|icon.svg|favicon.ico|robots.txt).*)"],
};
