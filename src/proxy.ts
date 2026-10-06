import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "alen_session";

/**
 * Quick bounce for visitors with no session cookie at all. The pages still
 * check the session against the database, so a stale cookie is caught there.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  const login = new URL("/masuk", request.url);
  login.searchParams.set("next", pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/pesan/:path*", "/pesanan/:path*", "/profil/:path*", "/internal/:path*"],
};
