import Link from "next/link";
import { TrustCenterNav } from "./trust-center-nav";

export function TrustDocShell({
  eyebrow,
  title,
  description,
  updated,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
        <div className="hidden lg:block">
          <div className="sticky top-20">
            <Link
              href="/security"
              className="mb-4 block text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              &larr; Trust center
            </Link>
            <TrustCenterNav />
          </div>
        </div>

        <div className="min-w-0 max-w-2xl">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{eyebrow}</p>
          <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-3 text-pretty text-muted-foreground">{description}</p>
          <p className="mt-2 text-xs text-muted-foreground">Last reviewed {updated}</p>

          <div className="mt-8 flex flex-col gap-6 text-sm text-foreground [&_h2]:mt-2 [&_h2]:font-heading [&_h2]:text-base [&_h2]:font-semibold [&_h2]:tracking-tight [&_p]:leading-relaxed [&_p]:text-muted-foreground [&_li]:leading-relaxed [&_li]:text-muted-foreground [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:underline [&_a]:underline-offset-2 [&_a]:hover:text-foreground">
            {children}
          </div>
        </div>
      </div>
    </section>
  );
}
