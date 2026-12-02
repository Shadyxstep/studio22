import type { Interest, Package } from "@/lib/content/schema";

/**
 * Which instant-reply template a chosen package maps to. Derived from the
 * catalog's own fields (category + billing), never from hard-coded ids:
 * one-time gym/pilates packs are the starter offers, golf is golf, and every
 * other weekly package is a membership.
 */
export function interestForPackage(pkg: Pick<Package, "category" | "billing">): Interest {
  if (pkg.category === "online-golf") return "golf";
  if (pkg.billing === "one-time") return pkg.category === "pilates" ? "reformer-intro" : "gym-trial";
  return "membership";
}
