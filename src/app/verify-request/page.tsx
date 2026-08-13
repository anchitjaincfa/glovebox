import Link from "next/link";
import { MailCheck, TerminalSquare } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function VerifyRequestPage() {
  const emailConfigured = !!process.env.RESEND_API_KEY;

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8">
      <Link href="/" className="text-lg font-semibold tracking-tight">
        Glovebox
      </Link>
      <Card className="w-full max-w-sm">
        <CardHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-full bg-muted">
            <MailCheck className="size-5" />
          </div>
          <CardTitle>Check your email</CardTitle>
          <CardDescription>We sent you a one-time sign-in link. It expires in 24 hours.</CardDescription>
        </CardHeader>
        {!emailConfigured ? (
          <CardContent>
            <div className="flex items-start gap-2 rounded-md border border-dashed p-3 text-xs text-muted-foreground">
              <TerminalSquare className="mt-0.5 size-4 shrink-0" />
              <span>
                Email sending isn&apos;t configured in this environment (no{" "}
                <code className="font-mono">RESEND_API_KEY</code>).
                Your sign-in link was printed to the server console instead — check the terminal running the app.
              </span>
            </div>
          </CardContent>
        ) : null}
      </Card>
    </main>
  );
}
