"use client";

import { useState } from "react";
import type { Globals } from "@/lib/content/load";
import { PACKAGE_CATEGORIES } from "@/lib/content/schema";
import { interestForPackage } from "@/lib/enquiry/interest";
import { formatPrice } from "@/lib/format";
import { getPackageCta } from "@/lib/packages";
import { EnquiryForm } from "./EnquiryForm";

/*
 * SPEC §9 sign-up flow (as amended by PLAN §2.5): choose a package → the CTA
 * resolves via the single getPackageCta switch. Packages with a purchaseUrl
 * go straight to their exercise.com purchase page; any package without one
 * opens the enquiry form, pre-set to that package.
 */
export function SignUpFlow({ globals }: { globals: Globals }) {
  const { site, packages, enquiry } = globals;
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selected = packages.find((p) => p.id === selectedId) ?? null;
  const direct = selected !== null && Boolean(selected.purchaseUrl);
  const href = direct ? getPackageCta(selected, site).href : undefined;
  const ctaLabel = direct ? site.purchaseCtaLabel : site.signup.submitLabel;

  return (
    <div className="flex flex-col gap-12">
      <p className="max-w-xl text-sm leading-7 text-mid">{site.signup.intro}</p>

      <div className="flex flex-col gap-12">
        {PACKAGE_CATEGORIES.map((category) => {
          const pkgs = packages.filter((p) => p.category === category);
          if (pkgs.length === 0) return null;
          return (
            <div key={category}>
              <h3 className="mb-6 border-b border-line pb-3 text-[11px] font-medium uppercase tracking-[0.2em] text-sage">
                {site.packageCategories[category]}
              </h3>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {pkgs.map((pkg) => {
                  const isSelected = pkg.id === selectedId;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() =>
                        setSelectedId(isSelected ? null : pkg.id)
                      }
                      className={`flex h-full w-full flex-col items-start gap-3 rounded-card border p-6 text-left transition-colors duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage ${
                        isSelected
                          ? "border-sage bg-slate"
                          : "border-line bg-ink hover:border-mid"
                      }`}
                    >
                      <span className="font-display text-lg leading-snug text-bone">
                        {pkg.name}
                      </span>
                      <span
                        className={`font-display text-xl ${isSelected ? "text-sage" : "text-mid"}`}
                      >
                        {formatPrice(pkg)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {selected !== null && !direct ? (
        <div className="max-w-2xl">
          <EnquiryForm
            key={selected.id}
            content={enquiry.form}
            source="signup-flow"
            interest={interestForPackage(selected)}
            packageId={selected.id}
            fallback={{
              email: site.contact.email,
              mailtoSubject: site.contact.mailtoSubject,
              whatsapp: site.links.whatsapp,
            }}
          />
        </div>
      ) : (
        <a
          href={href}
          rel={direct ? "noopener" : undefined}
          aria-disabled={!direct}
          tabIndex={direct ? 0 : -1}
          className={`inline-flex items-center justify-center self-start rounded-full border px-7 py-3.5 text-sm tracking-[0.04em] transition-colors duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage ${
            direct
              ? "border-sage bg-sage text-ink hover:bg-sage/85"
              : "pointer-events-none border-line text-mid"
          }`}
        >
          {ctaLabel}
        </a>
      )}
    </div>
  );
}
