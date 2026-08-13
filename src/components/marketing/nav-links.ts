// Shared nav structure for the marketing site header/footer/trust sidebar.
// M9 owns this file — do not edit outside src/app/(marketing)/** and
// src/components/marketing/**.

export const primaryNav = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/for/accounting-firms", label: "For accounting firms" },
  { href: "/security", label: "Security" },
] as const;

export const footerProductLinks = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/demo", label: "Live demo" },
  { href: "/verify", label: "Verify a bundle" },
] as const;

export const footerTrustLinks = [
  { href: "/security", label: "Security overview" },
  { href: "/trust/architecture", label: "Architecture & chain of custody" },
  { href: "/trust/dpa", label: "DPA summary" },
  { href: "/trust/subprocessors", label: "Subprocessors" },
  { href: "/trust/incident-response", label: "Incident response" },
  { href: "/trust/security-questionnaire", label: "Security questionnaire" },
] as const;

export const footerCompanyLinks = [
  { href: "/pilot", label: "Apply for the pilot" },
  { href: "/for/accounting-firms", label: "For accounting firms" },
  { href: "/legal/terms", label: "Terms" },
  { href: "/legal/privacy", label: "Privacy" },
] as const;

export const trustCenterLinks = [
  { href: "/security", label: "Overview" },
  { href: "/trust/architecture", label: "Architecture & chain of custody" },
  { href: "/trust/dpa", label: "DPA summary" },
  { href: "/trust/subprocessors", label: "Subprocessors" },
  { href: "/trust/incident-response", label: "Incident response" },
  { href: "/trust/security-questionnaire", label: "Security questionnaire" },
] as const;
