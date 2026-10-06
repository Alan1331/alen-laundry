import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { homePathFor } from "@/lib/roles";
import { getCurrentUser } from "@/server/session";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Daftar | Alen Laundry" };

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) redirect(homePathFor(user.role));
  return <RegisterForm />;
}
