import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/marketing/page-hero";
import { VerifyUploader } from "./_components/VerifyUploader";

export const metadata: Metadata = {
  title: "Verify a bundle",
  description: "Upload a Glovebox verification bundle and check every hash yourself — no account, nothing stored, works for anyone.",
};

export default function VerifyPage() {
  return (
    <div className="flex flex-col">
      <PageHero
        eyebrow="No account required"
        title="Verify a Glovebox bundle"
        description="Every certified manual can be exported as a self-verifying bundle. Upload it here to recompute every hash yourself — or skip us entirely and run the verify.mjs script that ships inside the bundle, offline."
      />

      <div className="mx-auto w-full max-w-3xl px-4 pb-20 sm:px-6">
        <VerifyUploader />

        <div className="mt-12 flex flex-col gap-4 border-t border-border pt-8 text-sm text-muted-foreground">
          <h2 className="text-base font-semibold text-foreground">How this works</h2>
          <p>
            A verification bundle is a .zip containing three audience PDFs, the manual&rsquo;s canonicalized content
            (<code>manual.json</code>), the bound evidence files, the relevant slice of this organization&rsquo;s
            tamper-evident ledger (<code>chain.json</code>), and a <code>manifest.json</code> listing every file&rsquo;s
            SHA-256. This page unzips your upload and runs the same checks a completely offline script would:
          </p>
          <ul className="list-inside list-disc space-y-1">
            <li>Every file&rsquo;s SHA-256 matches what <code>manifest.json</code> recorded at export time.</li>
            <li><code>manual.json</code>&rsquo;s canonicalized content hashes to the content hash signed at certification.</li>
            <li>Every entry in <code>chain.json</code> recomputes correctly from its own recorded prev_hash, seq, event type, and payload.</li>
          </ul>
          <p>
            Because this runs on Glovebox&rsquo;s server, it can also check one thing the fully offline script cannot:
            whether each ledger entry&rsquo;s HMAC signature actually verifies against Glovebox&rsquo;s signing key. If
            you would rather not send us the file at all, unzip the bundle yourself and run{" "}
            <code className="rounded bg-muted px-1 py-0.5">node verify.mjs</code> from a terminal — zero
            dependencies, zero network calls, and you can read the script&rsquo;s source before you run it.
          </p>
          <p>
            Nothing you upload here is stored — the file is verified in memory for the duration of this request and
            discarded. Read the full cryptographic scheme at{" "}
            <Link href="/trust/architecture" className="underline underline-offset-2">
              /trust/architecture
            </Link>
            , including the honest limits of what &ldquo;tamper-evident&rdquo; means here.
          </p>
        </div>
      </div>
    </div>
  );
}
