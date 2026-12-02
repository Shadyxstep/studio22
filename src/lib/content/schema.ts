import { z } from "zod";

/*
 * SPEC §6.1 constants — the closed vocabularies of the content model.
 * The section registry (T1.5) and the v2 agent are both bounded by these.
 */
export const SECTION_TYPES = [
  "hero",
  "pillarGrid",
  "editorialSplit",
  "statBar",
  "packageGrid",
  "packageTeaser",
  "testimonials",
  "gallery",
  "faqAccordion",
  "ctaBanner",
  "contactPanel",
] as const;

export const PACKAGE_CATEGORIES = ["gym", "pilates", "online-golf"] as const;
export const BILLING = ["weekly", "one-time"] as const;
export const PILLARS = ["gym", "golf", "pilates", "recovery"] as const;

export const PAGE_NAMES = [
  "home",
  "facility",
  "packages",
  "get-started",
  "faqs",
  "contact",
] as const;

export type SectionType = (typeof SECTION_TYPES)[number];
export type PackageCategory = (typeof PACKAGE_CATEGORIES)[number];
export type Billing = (typeof BILLING)[number];
export type Pillar = (typeof PILLARS)[number];
export type PageName = (typeof PAGE_NAMES)[number];

/* ---------- shared fragments ---------- */

const Cta = z.object({
  label: z.string().min(1),
  href: z.string().min(1),
});

const ImageRef = z.object({
  src: z.string().min(1),
  alt: z.string(),
  /** Crop anchor when the frame's aspect ratio crops the photo (default: center). */
  focus: z.enum(["top", "center", "bottom"]).optional(),
});
export type ImageRefType = z.infer<typeof ImageRef>;

/** object-cover crop anchor → Tailwind class (literal names so Tailwind sees them). */
export function imageFocusClass(focus?: "top" | "center" | "bottom"): string {
  if (focus === "top") return "object-top";
  if (focus === "bottom") return "object-bottom";
  return "object-center";
}

/* ---------- section schemas (SPEC §6.2) ---------- */

const HeroSection = z.object({
  type: z.literal("hero"),
  label: z.string().optional(),
  headline: z.string().min(1),
  sub: z.string().optional(),
  image: ImageRef.optional(),
  ctas: z.array(Cta).max(2).optional(),
});

const PillarGridSection = z.object({
  type: z.literal("pillarGrid"),
  heading: z.string().optional(),
  tagline: z.string().optional(),
  pillars: z.array(z.enum(PILLARS)).min(1),
});

const EditorialSplitSection = z.object({
  type: z.literal("editorialSplit"),
  label: z.string().optional(),
  headline: z.string().min(1),
  paragraphs: z.array(z.string()).default([]),
  bullets: z.array(z.string()).optional(),
  image: ImageRef.optional(),
  /** Frame shape for the image (default: landscape 4:3). */
  imageAspect: z.enum(["landscape", "portrait", "square"]).optional(),
  cta: Cta.optional(),
  reverse: z.boolean().optional(),
});

/** editorialSplit frame shape → Tailwind class (literal names so Tailwind sees them). */
export function imageAspectClass(
  aspect?: "landscape" | "portrait" | "square",
): string {
  if (aspect === "portrait") return "aspect-[3/4]";
  if (aspect === "square") return "aspect-square";
  return "aspect-[4/3]";
}

const StatBarSection = z.object({
  type: z.literal("statBar"),
  stats: z
    .array(z.object({ value: z.string().min(1), label: z.string().min(1) }))
    .min(1),
});

const PackageGridSection = z.object({
  type: z.literal("packageGrid"),
  heading: z.string().optional(),
  /** When true, renders the interactive sign-up flow (SPEC §9) instead of the static grid. */
  selectable: z.boolean().optional(),
});

const PackageTeaserSection = z.object({
  type: z.literal("packageTeaser"),
  heading: z.string().optional(),
  tagline: z.string().optional(),
  limit: z.number().int().positive().optional(),
  cta: Cta.optional(),
});

const TestimonialsSection = z.object({
  type: z.literal("testimonials"),
  heading: z.string().optional(),
  sub: z.string().optional(),
  limit: z.number().int().positive().optional(),
});

const GallerySection = z.object({
  type: z.literal("gallery"),
  heading: z.string().optional(),
  images: z.array(ImageRef).min(1),
});

const FaqAccordionSection = z.object({
  type: z.literal("faqAccordion"),
  heading: z.string().optional(),
});

const CtaBannerSection = z.object({
  type: z.literal("ctaBanner"),
  variant: z.enum(["discovery-call", "enquire", "custom"]),
  headline: z.string().optional(),
  body: z.string().optional(),
  cta: Cta.optional(),
});

const ContactPanelSection = z.object({
  type: z.literal("contactPanel"),
  heading: z.string().optional(),
  sub: z.string().optional(),
});

export const SectionSchema = z.discriminatedUnion("type", [
  HeroSection,
  PillarGridSection,
  EditorialSplitSection,
  StatBarSection,
  PackageGridSection,
  PackageTeaserSection,
  TestimonialsSection,
  GallerySection,
  FaqAccordionSection,
  CtaBannerSection,
  ContactPanelSection,
]);

export const PageSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  sections: z.array(SectionSchema),
});

/* ---------- package catalog (SPEC §6.3) ---------- */

export const PackageSchema = z.object({
  id: z.string().min(1),
  category: z.enum(PACKAGE_CATEGORIES),
  name: z.string().min(1),
  price: z.number().positive(),
  billing: z.enum(BILLING),
  features: z.array(z.string()),
  purchasable: z.boolean(),
  stripePriceId: z.string().optional(),
  /** exercise.com purchase page — when present the card CTA becomes the buy-now link (SPEC §6.3). */
  purchaseUrl: z.string().url().optional(),
});

export const PackagesSchema = z
  .array(PackageSchema)
  .min(1)
  .refine(
    (pkgs) => new Set(pkgs.map((p) => p.id)).size === pkgs.length,
    "package ids must be unique",
  );

/* ---------- global content files (SPEC §6.4) ---------- */

export const SiteSchema = z.object({
  name: z.string().min(1),
  copyright: z.string().min(1),
  contact: z.object({
    phone: z.string().min(1),
    email: z.string().min(1),
    mailtoSubject: z.string().min(1),
    address: z.string().min(1),
    addressParts: z.object({
      street: z.string().min(1),
      locality: z.string().min(1),
      region: z.string().min(1),
      postalCode: z.string().min(1),
      country: z.string().length(2),
    }),
    hours: z.string().optional(),
  }),
  links: z.object({
    booking: z.string().min(1),
    assessment: z.string().min(1),
    whatsapp: z.string().min(1),
    map: z.string().min(1),
  }),
  social: z.array(Cta).min(1),
  reviewCta: Cta,
  packageCta: Cta,
  purchaseCtaLabel: z.string().min(1),
  packageCategories: z.record(z.enum(PACKAGE_CATEGORIES), z.string().min(1)),
  sauna: z.object({
    label: z.string().min(1),
    heading: z.string().min(1),
    body: z.string().min(1),
  }),
  signup: z.object({
    intro: z.string().min(1),
    submitLabel: z.string().min(1),
  }),
  checkout: z.object({
    success: z.object({
      headline: z.string().min(1),
      body: z.string().min(1),
    }),
    cancelled: z.object({
      headline: z.string().min(1),
      body: z.string().min(1),
    }),
    backLabel: z.string().min(1),
  }),
  nav: z.array(Cta).min(1),
  footerLinks: z.array(Cta),
  footer: z.object({
    locationHeading: z.string().min(1),
    socialHeading: z.string().min(1),
    exploreHeading: z.string().min(1),
    credit: z
      .object({ label: z.string().min(1), href: z.string().url() })
      .optional(),
  }),
  pillars: z.record(
    z.enum(PILLARS),
    z.object({
      label: z.string().min(1),
      description: z.string().min(1),
      image: ImageRef,
    }),
  ),
});

export const TestimonialsFileSchema = z.array(
  z.object({
    name: z.string().min(1),
    quote: z.string().min(1),
    attribution: z.string().min(1),
  }),
);

export const FaqsFileSchema = z.array(
  z.object({
    question: z.string().min(1),
    answer: z.string().min(1),
  }),
);

/* ---------- V2 homepage (content/v2-home.json) ---------- */

/** CSS object-position as "x% y%" — a crop anchor, nothing free-form. */
const ObjectPosition = z
  .string()
  .regex(/^\d{1,3}% \d{1,3}%$/, 'object position must look like "50% 36%"');

const V2Image = z.object({
  src: z.string().min(1),
  alt: z.string().min(1),
  position: ObjectPosition.optional(),
  /** Crop anchor from the desktop breakpoint up (hero only). */
  positionWide: ObjectPosition.optional(),
});

const Text = z.string().min(1);

/** The small illustrative panel inside each offering card. */
const V2Widget = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("programme"),
    title: Text,
    badge: Text,
    weeks: z.array(Text).min(1),
    phases: z.array(Text).min(1),
    footnote: Text,
  }),
  z.object({
    kind: z.literal("golf"),
    title: Text,
    badge: Text,
    chips: z.array(Text).min(1),
    footnote: Text,
  }),
  z.object({
    kind: z.literal("classes"),
    title: Text,
    badge: Text,
    classes: z.array(Text).min(1),
    footnote: Text,
  }),
  z.object({
    kind: z.literal("checks"),
    title: Text,
    badge: Text,
    items: z.array(Text).min(1),
  }),
]);

export const V2HomeSchema = z.object({
  skipLink: Text,
  nav: z.object({
    links: z.array(Cta).min(1),
    join: Cta,
    menuLabel: Text,
    closeLabel: Text,
  }),
  hero: z.object({
    eyebrow: Text,
    title: Text,
    titleAccent: Text,
    lead: Text,
    primary: Cta,
    secondaryLabel: Text,
    image: V2Image,
  }),
  offering: z.object({
    label: Text,
    heading: Text,
    note: Text,
    cards: z
      .array(
        z.object({
          tag: Text,
          title: Text,
          description: Text,
          image: V2Image,
          href: Text,
          linkLabel: Text,
          widget: V2Widget,
        }),
      )
      .min(1),
  }),
  facility: z.object({
    label: Text,
    heading: Text,
    body: z.array(Text).min(1),
    link: Cta,
    tiles: z.array(z.object({ tag: Text, caption: Text, image: V2Image })).length(5),
  }),
  gettingStarted: z.object({
    label: Text,
    heading: Text,
    body: Text,
    note: Text,
    cta: Cta,
    image: V2Image,
    timeline: z.object({
      heading: Text,
      steps: z.array(z.object({ when: Text, title: Text, body: Text })).length(3),
    }),
  }),
  timetable: z
    .object({
      label: Text,
      heading: Text,
      body: Text,
      book: Cta,
      /** Column headers, and the full day names read to screen readers. */
      days: z.array(Text).min(1),
      dayNames: z.array(Text).min(1),
      tabsLabel: Text,
      emptyLabel: Text,
      schedules: z
        .array(
          z.object({
            id: z.string().regex(/^[a-z0-9-]+$/),
            tab: Text,
            title: Text,
            titleAccent: Text,
            classes: z
              .array(
                z.object({
                  key: z.string().min(1),
                  /** Pill text in the grid; `legend` is the fuller name in the key. */
                  name: Text,
                  legend: Text,
                  detail: Text,
                  style: z.enum(["solid", "outline"]),
                }),
              )
              .min(1),
            /** One row per start time; a slot is a class key or null (no class). */
            rows: z.array(z.object({ time: Text, slots: z.array(z.string().nullable()) })).min(1),
          }),
        )
        .min(1),
    })
    .superRefine((tt, ctx) => {
      if (tt.dayNames.length !== tt.days.length)
        ctx.addIssue({ code: "custom", message: "dayNames must match days" });
      for (const s of tt.schedules) {
        const keys = new Set(s.classes.map((c) => c.key));
        for (const r of s.rows) {
          if (r.slots.length !== tt.days.length)
            ctx.addIssue({ code: "custom", message: `${s.id} ${r.time}: one slot per day` });
          for (const k of r.slots)
            if (k !== null && !keys.has(k))
              ctx.addIssue({ code: "custom", message: `${s.id} ${r.time}: unknown class "${k}"` });
        }
      }
    }),
  packages: z.object({
    label: Text,
    heading: Text,
    link: Cta,
    /** Categories listed compactly under the main cards, in order. */
    moreCategories: z.array(z.enum(PACKAGE_CATEGORIES)),
  }),
  reviews: z.object({
    label: Text,
    heading: Text,
    body: Text,
    linkLabel: Text,
    listLabel: Text,
  }),
  visit: z.object({
    label: Text,
    heading: Text,
    ctaLabel: Text,
    visitHeading: Text,
    contactHeading: Text,
    whatsappLabel: Text,
    followHeading: Text,
  }),
  footer: z.object({
    links: z.array(Cta),
    linksLabel: Text,
    copyright: Text,
  }),
  stickyPill: z.object({
    /** "{price}" is replaced with the promoted package's price. */
    label: Text.refine((s) => s.includes("{price}"), "label must contain {price}"),
    button: Text,
  }),
});

/* ---------- gift vouchers (content/gift-vouchers.json) ---------- */

const Slug = z.string().regex(/^[a-z0-9-]+$/);
const PriceTemplate = Text.refine((s) => s.includes("{price}"), "must contain {price}");

export const GiftVouchersSchema = z.object({
  /** Page title and meta description for /gift-vouchers. */
  title: Text,
  description: Text,
  hero: z.object({ eyebrow: Text, heading: Text, headingAccent: Text, lead: Text }),
  stepsLabel: Text,
  steps: z.array(z.object({ title: Text, body: Text })).length(3),
  buyLabel: Text,
  /** One group per kind of voucher; the id is the on-page anchor. */
  groups: z
    .array(
      z.object({
        id: Slug,
        label: Text,
        vouchers: z
          .array(
            z.object({
              id: Slug,
              name: Text,
              description: Text,
              price: z.number().positive(),
              /** exercise.com purchase page for the voucher product. */
              purchaseUrl: z.string().regex(/^https:\/\//, "purchaseUrl must be https"),
              image: V2Image,
            }),
          )
          .min(1),
      }),
    )
    .min(1),
  notes: z.object({
    expiry: z.object({ heading: Text, body: Text }),
    find: z.object({ heading: Text, lines: z.array(Text).min(1) }),
    /** The body is followed by the studio email from site.json. */
    questions: z.object({ heading: Text, body: Text }),
  }),
  /** The homepage section. "{price}" is the cheapest voucher in a group. */
  home: z.object({ label: Text, heading: Text, body: Text, cta: Cta, from: PriceTemplate }),
  /** The sticky pill, when V2_CONFIG.stickyPill.promo is "gift-vouchers". */
  pill: z.object({ label: PriceTemplate, button: Text }),
});

/* ---------- enquiry system (content/enquiry.json, Milestone 5) ---------- */

/** What the visitor asked about; picks the instant-reply template. */
export const INTERESTS = ["gym-trial", "reformer-intro", "golf", "membership", "other"] as const;
/** Which entry point the enquiry came from. */
export const ENQUIRY_SOURCES = ["signup-flow", "visit", "contact", "get-started"] as const;
/** Signed-link actions: the first three are the owner's, unsubscribe is the visitor's. */
export const ENQUIRY_ACTIONS = ["booked", "not-interested", "pause", "unsubscribe"] as const;
export type Interest = (typeof INTERESTS)[number];
export type EnquirySource = (typeof ENQUIRY_SOURCES)[number];
export type EnquiryAction = (typeof ENQUIRY_ACTIONS)[number];

const OWNER_ACTIONS = ["booked", "not-interested", "pause"] as const;
/** "{name}" in confirm/done is the enquirer's first name. */
const ActionPage = z.object({ confirm: Text, button: Text, done: Text });

export const EnquiryContentSchema = z.object({
  _meta: z.object({ draft: z.boolean(), note: z.string().optional() }),
  form: z.object({
    openLabel: Text,
    closeLabel: Text,
    nameLabel: Text,
    emailLabel: Text,
    phoneLabel: Text,
    interestLabel: Text,
    interestPlaceholder: Text,
    interests: z.record(z.enum(INTERESTS), Text),
    messageLabel: Text,
    submitLabel: Text,
    submittingLabel: Text,
    privacyNote: Text,
    errors: z.object({ name: Text, email: Text, interest: Text, message: Text }),
    success: z.object({ heading: Text, body: Text }),
    failure: z.object({ heading: Text, body: Text, rateLimited: Text, whatsappLabel: Text }),
  }),
  emails: z.object({
    common: z.object({
      greeting: Text.refine((s) => s.includes("{firstName}"), "must contain {firstName}"),
      buyLabel: Text,
      callLine: Text,
      whatsappLine: Text,
      replyLine: Text,
      signoff: Text,
      unsubscribeLine: Text,
    }),
    /**
     * One instant reply per interest; packageIds must exist in packages.json.
     * Sales interests list 1-3 packages; "other" lists none (content test).
     */
    replies: z.record(
      z.enum(INTERESTS),
      z.object({ subject: Text, intro: Text, packageIds: z.array(Text).max(3) }),
    ),
    followup1: z.object({ body: Text }),
    followup2: z.object({ body: Text }),
    alert: z.object({
      subject: Text,
      intro: Text,
      fields: z.object({
        name: Text,
        email: Text,
        phone: Text,
        interest: Text,
        package: Text,
        source: Text,
        message: Text,
      }),
      replySent: Text,
      replyFailed: Text,
      actionsIntro: Text,
      actions: z.record(z.enum(OWNER_ACTIONS), Text),
    }),
    digest: z.object({
      subject: Text,
      newHeading: Text,
      openHeading: Text,
      followedUpHeading: Text,
      callHeading: Text,
      none: Text,
    }),
    weekly: z.object({
      subject: Text,
      totalLabel: Text,
      medianLabel: Text,
      bookedLabel: Text,
      byInterestHeading: Text,
      bySourceHeading: Text,
      noData: Text,
      sources: z.record(z.enum(ENQUIRY_SOURCES), Text),
    }),
  }),
  /** Confirm and result pages for the signed action links. */
  actions: z.object({
    booked: ActionPage,
    "not-interested": ActionPage,
    pause: ActionPage,
    unsubscribe: ActionPage,
    invalid: z.object({ heading: Text, body: Text }),
  }),
});

/* ---------- inferred types ---------- */

export type GiftVouchers = z.infer<typeof GiftVouchersSchema>;
export type EnquiryContent = z.infer<typeof EnquiryContentSchema>;

export type V2Home = z.infer<typeof V2HomeSchema>;
export type V2ImageType = z.infer<typeof V2Image>;
export type V2WidgetType = z.infer<typeof V2Widget>;

export type Section = z.infer<typeof SectionSchema>;
export type Page = z.infer<typeof PageSchema>;
export type Package = z.infer<typeof PackageSchema>;
export type Site = z.infer<typeof SiteSchema>;
export type Testimonial = z.infer<typeof TestimonialsFileSchema>[number];
export type Faq = z.infer<typeof FaqsFileSchema>[number];
