import { z } from "zod";
import { ENQUIRY_SOURCES, INTERESTS, type Package } from "@/lib/content/schema";

export const MESSAGE_MAX = 1000;

/** "" or whitespace → undefined, so optional fields arrive clean. */
const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer`)
    .optional()
    .transform((v) => (v ? v : undefined));

/**
 * What POST /api/enquiry accepts (PLAN §5). Built per catalog so packageId
 * is checked against the real packages.json, not a hard-coded list.
 */
export function enquiryInputSchema(packages: Pick<Package, "id">[]) {
  const ids = new Set(packages.map((p) => p.id));
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, "name is required")
      .max(80, "name must be 80 characters or fewer"),
    email: z.string().trim().max(254, "email is too long").pipe(z.email("email is not a valid address")),
    phone: optionalText(40, "phone"),
    interest: z.enum(INTERESTS, "interest is not recognised"),
    source: z.enum(ENQUIRY_SOURCES, "source is not recognised"),
    packageId: z
      .string()
      .refine((id) => ids.has(id), "packageId is not in the package catalog")
      .optional(),
    message: optionalText(MESSAGE_MAX, "message"),
    /** Honeypot: hidden from people, so anything in it means a bot. */
    company: z.string().max(0, "company must be empty").optional(),
    /**
     * How long the form was open before sending, in ms, measured on the
     * visitor's device (min-fill-time check; see spam.ts for why not a timestamp).
     */
    t: z.number().int().nonnegative("t must be the time the form was open, in ms"),
  });
}

export type EnquiryInput = z.infer<ReturnType<typeof enquiryInputSchema>>;
