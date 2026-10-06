import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { homePathFor, isStaff, type Role } from "@/lib/roles";
import { SESSION_DAYS, destroySession, getUserByToken, type SessionUser } from "./auth";
import { getDb } from "./db";

export const SESSION_COOKIE = "alen_session";

export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function clearSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await destroySession(await getDb(), token);
  store.delete(SESSION_COOKIE);
}

/** The signed-in user, or null. Cached per request. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return getUserByToken(await getDb(), token);
});

function loginPath(next: string): string {
  return `/masuk?next=${encodeURIComponent(next)}`;
}

/** For customer pages. Staff are sent to the internal portal. */
export async function requireCustomer(currentPath: string): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(loginPath(currentPath));
  if (isStaff(user.role)) redirect(homePathFor(user.role));
  return user;
}

/** For internal pages. Admin always passes; customers are sent to their own portal. */
export async function requireStaff(currentPath: string, allowed: Role[] = []): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(loginPath(currentPath));
  if (!isStaff(user.role)) redirect(homePathFor(user.role));
  if (allowed.length > 0 && user.role !== "admin" && !allowed.includes(user.role)) {
    redirect(homePathFor(user.role));
  }
  return user;
}
