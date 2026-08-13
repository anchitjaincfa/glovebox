import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { listMyOrgs } from "@/lib/org-context";

/** /app — resolves to the signed-in user's first org, or onboarding if they have none. */
export default async function AppIndexPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/app");
  }

  const myOrgs = await listMyOrgs(session.user.id);
  if (myOrgs.length === 0) {
    redirect("/app/onboarding");
  }

  redirect(`/app/${myOrgs[0]!.slug}/agents`);
}
