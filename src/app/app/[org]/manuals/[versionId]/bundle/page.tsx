/**
 * /app/[org]/manuals/[versionId]/bundle — explains what's in the
 * verification bundle and links to the download routes. Plan §8 Step 10 /
 * M6 item 6. Server-rendered; the actual downloads are plain links to the
 * route handlers (which set Content-Disposition themselves) rather than a
 * client-side fetch — simpler, and works even with JS disabled.
 */

import Link from "next/link";
import { notFound } from "next/navigation";
import { FileArchive, FileText, ShieldCheck } from "lucide-react";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { getVersionContext } from "@/lib/trust/version-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export const dynamic = "force-dynamic";

const AUDIENCES: Array<{ key: "owner" | "staff" | "it"; label: string; blurb: string }> = [
  { key: "owner", label: "Owner / Partner", blurb: "The accountable record — 8 sections." },
  { key: "staff", label: "Staff / Preparer", blurb: "The operating instructions — 7 sections." },
  { key: "it", label: "IT / Security", blurb: "The technical record — 9 sections." },
];

export default async function BundlePage({ params }: { params: Promise<{ org: string; versionId: string }> }) {
  const { org: orgSlug, versionId } = await params;
  const ctx = await getSessionAndOrg(orgSlug);

  const vctx = await getVersionContext(ctx.org.id, versionId);
  if (!vctx) notFound();
  const { version, agent } = vctx;

  const [readAuthz, evidenceAuthz] = await Promise.all([
    authorize(ctx, "version.read", { id: versionId }),
    authorize(ctx, "evidence.download", { id: versionId }),
  ]);

  if (readAuthz.decision === "deny") {
    return (
      <div className="mx-auto max-w-lg py-16 text-sm text-muted-foreground">
        Your role (<span className="font-medium text-foreground">{ctx.role}</span>) cannot view this manual.
      </div>
    );
  }

  const planBlocksBundle = ctx.org.plan === "sandbox" || !ctx.org.bundlesEnabled;
  const roleBlocksBundle = evidenceAuthz.decision === "deny";
  const bundleDisabled = planBlocksBundle || roleBlocksBundle;

  const isCertified = version.status === "certified";
  const isTrialWatermarked = ctx.org.plan === "trial" || ctx.org.watermarkExports;

  const bundleHref = `/api/versions/${versionId}/bundle?orgSlug=${encodeURIComponent(orgSlug)}`;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 py-4">
      <div>
        <h1 className="text-xl font-semibold">Verification bundle — {agent.name}</h1>
        <p className="text-sm text-muted-foreground">
          Version {version.versionNo} · {isCertified ? "Certified" : "Not yet certified"}. A third party can verify
          this bundle offline, with no Glovebox account, using the <code>verify.mjs</code> script included inside it.
        </p>
      </div>

      {!isCertified ? (
        <Alert>
          <AlertTitle>This version is not certified</AlertTitle>
          <AlertDescription>
            The bundle will still generate, but every PDF inside it is stamped &ldquo;DRAFT — NOT CERTIFIED&rdquo;,
            and <code>manual.json</code> will have no content hash to verify against yet.
          </AlertDescription>
        </Alert>
      ) : isTrialWatermarked ? (
        <Alert>
          <AlertTitle>Trial plan — exports are watermarked</AlertTitle>
          <AlertDescription>
            Every PDF in this bundle is stamped &ldquo;TRIAL — WATERMARKED&rdquo;. Upgrade the firm&rsquo;s plan to
            remove the watermark from exports.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileArchive className="size-4" /> Full verification bundle
          </CardTitle>
          <CardDescription>
            manifest.json · manual-owner.pdf · manual-staff.pdf · manual-it.pdf · manual.json · evidence/ ·
            chain.json · verify.md · verify.mjs
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {bundleDisabled ? (
            <div className="flex flex-col gap-2">
              <Button disabled className="w-fit">
                Download bundle (.zip)
              </Button>
              <p className="text-xs text-muted-foreground">
                {planBlocksBundle
                  ? ctx.org.plan === "sandbox"
                    ? "Verification bundles are not available on sandbox organizations — a plan-tier limit, not a data restriction. Nothing about your manuals is hidden."
                    : "Verification bundles are not enabled on this plan yet. Ask your Glovebox account owner to enable bundle exports."
                  : "Your role cannot download the full bundle because it contains bound evidence file bytes. Download a single audience PDF below instead."}
              </p>
            </div>
          ) : (
            <Button asChild className="w-fit">
              <a href={bundleHref} download>
                Download bundle (.zip)
              </a>
            </Button>
          )}
          <p className="text-xs text-muted-foreground">
            After downloading, unzip it and run <code className="rounded bg-muted px-1 py-0.5">node verify.mjs</code>{" "}
            from inside the folder — zero dependencies, zero network calls. Or upload it at{" "}
            <Link href="/verify" className="underline underline-offset-2">
              glovebox&rsquo;s public verify page
            </Link>{" "}
            for the same checks plus server-side signature verification.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileText className="size-4" /> Single-audience PDFs
          </CardTitle>
          <CardDescription>No evidence bytes, no plan restriction — anyone who can read this manual can download these.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col divide-y">
          {AUDIENCES.map((a) => (
            <div key={a.key} className="flex items-center justify-between py-2.5">
              <div>
                <p className="text-sm font-medium">{a.label}</p>
                <p className="text-xs text-muted-foreground">{a.blurb}</p>
              </div>
              <Button asChild variant="outline" size="sm">
                <a href={`/api/versions/${versionId}/pdf?orgSlug=${encodeURIComponent(orgSlug)}&audience=${a.key}`} target="_blank" rel="noreferrer">
                  Download PDF
                </a>
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="size-4" /> What the bundle proves
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 text-sm text-muted-foreground">
          <p>
            <Badge variant="outline" className="mr-1.5">
              1
            </Badge>
            Every file in the bundle matches the SHA-256 recorded in manifest.json at export time.
          </p>
          <p>
            <Badge variant="outline" className="mr-1.5">
              2
            </Badge>
            manual.json&rsquo;s canonicalized content hashes to the content hash frozen and signed at certification.
          </p>
          <p>
            <Badge variant="outline" className="mr-1.5">
              3
            </Badge>
            Every ledger entry in chain.json recomputes correctly from its own recorded prev_hash, seq, event type,
            and payload.
          </p>
          <p className="pt-1">
            It does <span className="font-medium text-foreground">not</span> let a stranger verify the HMAC
            signatures on those ledger entries offline — that requires Glovebox&rsquo;s private signing key, which
            never leaves our servers. That&rsquo;s the honest scope: tamper-evident under Glovebox&rsquo;s key
            custody, not third-party notarization. Read more at{" "}
            <Link href="/trust/architecture" className="underline underline-offset-2">
              /trust/architecture
            </Link>
            .
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
