"use server";

import { redirect } from "next/navigation";
import { signOut } from "@/lib/auth";

export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: "/login" });
}

export async function redirectToOrgAction(formData: FormData): Promise<void> {
  const slug = String(formData.get("slug") || "");
  if (!slug) return;
  redirect(`/app/${slug}/agents`);
}
