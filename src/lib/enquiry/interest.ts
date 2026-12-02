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

/**
 * "Something else" is where suppliers, job seekers and existing members end
 * up, so it is not treated as a sales lead: the instant reply is a plain
 * acknowledgement (no packages, no booking links) and no follow-ups go out.
 * The owner still gets the alert and replies personally.
 */
export const isSalesInterest = (interest: Interest): boolean => interest !== "other";
