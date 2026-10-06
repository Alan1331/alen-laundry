export const ROLES = ["customer", "employee", "driver", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const STAFF_ROLES: Role[] = ["employee", "driver", "admin"];

export function isStaff(role: Role): boolean {
  return STAFF_ROLES.includes(role);
}

/** Where each role lands after signing in. */
export function homePathFor(role: Role): string {
  return isStaff(role) ? "/internal" : "/pesanan";
}

/** Only allow same-site relative paths as a post-login destination. */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  return next;
}

/**
 * Where an internal page should send this visitor instead of showing the page, or null to show it.
 * Admin always passes. `allowed` narrows a page to some staff roles; empty means any staff.
 */
export function internalRedirect(user: { role: Role } | null, currentPath: string, allowed: Role[] = []): string | null {
  if (!user) return `/masuk?next=${encodeURIComponent(currentPath)}`;
  if (!isStaff(user.role)) return homePathFor(user.role);
  if (allowed.length > 0 && user.role !== "admin" && !allowed.includes(user.role)) return homePathFor(user.role);
  return null;
}

