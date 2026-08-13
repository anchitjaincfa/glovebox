import Link from "next/link";
import { footerCompanyLinks, footerProductLinks, footerTrustLinks } from "./nav-links";

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: readonly { href: string; label: string }[];
}) {
  return (
    <div>
      <h3 className="text-xs font-semibold tracking-wide text-foreground uppercase">{title}</h3>
      <ul className="mt-3 flex flex-col gap-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="text-sm text-muted-foreground hover:text-foreground">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          <div className="col-span-2 sm:col-span-1">
            <span className="font-heading text-sm font-semibold">Glovebox</span>
            <p className="mt-3 max-w-[22ch] text-sm text-muted-foreground">
              Every agent gets a manual. Every manual gets a signature.
            </p>
          </div>
          <FooterColumn title="Product" links={footerProductLinks} />
          <FooterColumn title="Trust center" links={footerTrustLinks} />
          <FooterColumn title="Company" links={footerCompanyLinks} />
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {new Date().getFullYear()} Glovebox. Built for accounting firms that run AI agents.</p>
          <p>
            <Link href="/legal/terms" className="hover:text-foreground">
              Terms
            </Link>{" "}
            &middot;{" "}
            <Link href="/legal/privacy" className="hover:text-foreground">
              Privacy
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
