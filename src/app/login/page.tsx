import Link from "next/link";
import { signIn } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

function safeCallbackUrl(raw: string | undefined): string {
  if (raw && raw.startsWith("/") && !raw.startsWith("//")) return raw;
  return "/app";
}

const ERROR_COPY: Record<string, string> = {
  Verification: "That sign-in link is invalid or has expired. Request a new one below.",
  Configuration: "Sign-in is temporarily unavailable. Try again shortly.",
  AccessDenied: "That link can't be used to sign in.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}) {
  const params = await searchParams;
  const callbackUrl = safeCallbackUrl(params.callbackUrl);
  const errorMessage = params.error ? ERROR_COPY[params.error] ?? "Something went wrong signing you in. Try again." : null;

  async function loginAction(formData: FormData) {
    "use server";
    const email = String(formData.get("email") || "")
      .trim()
      .toLowerCase();
    if (!email) return;
    await signIn("resend", { email, redirectTo: callbackUrl });
  }

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8">
      <Link href="/" className="text-lg font-semibold tracking-tight">
        Glovebox
      </Link>
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Sign in</CardTitle>
          <CardDescription>We&apos;ll email you a one-time link — no password.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {errorMessage ? (
            <Alert variant="destructive">
              <AlertTitle>Couldn&apos;t sign you in</AlertTitle>
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}
          <form action={loginAction} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="email">Work email</Label>
              <Input id="email" name="email" type="email" placeholder="you@yourfirm.com" required autoFocus />
            </div>
            <Button type="submit" className="w-full">
              Send magic link
            </Button>
          </form>
          <p className="text-center text-xs text-muted-foreground">
            Have an invite link? Open it directly — it signs you in and joins the firm in one step.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
