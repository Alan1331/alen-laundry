import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { homePathFor, safeNextPath } from "@/lib/roles";
import { getCurrentUser } from "@/server/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Masuk | Alen Laundry" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNextPath((await searchParams).next);
  const user = await getCurrentUser();
  if (user) redirect(next ?? homePathFor(user.role));
  return <LoginForm next={next ?? ""} />;
}
