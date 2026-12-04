# TASK_LOG — Studio 22 Website

> Append-only. Newest entries at the top. One entry per approved/blocked task, written by the agent per the format in CLAUDE.md. Humans may add `NOTE:` entries; the agent must read them at session start.

---

## Entry template

```
## <YYYY-MM-DD> · T<id> — <name> — APPROVED | BLOCKED
- Plan: <one line>
- Changes: <files>
- Gates: typecheck ✓/✗ · lint ✓/✗ · test ✓/✗ (<n> passing) [· build ✓/✗]
- Critic issues found → resolved: <list or "none">
- Follow-ups (not built): <list or "none">
- Decisions made where SPEC was silent: <list or "none">
```

---

## 2026-11-16 · OWNER — SEO, AI-search (AIO) and favicon — APPROVED
- Plan: brand favicon set, per-page canonical/OG/Twitter metadata, keyword-led titles and descriptions, richer HealthClub + WebSite JSON-LD, /llms.txt from content, robots naming AI crawlers, thin /faqs kept out of the index while empty.
- Changes: src/app/{favicon.ico,icon.svg,apple-icon.png,manifest.ts,robots.ts,sitemap.ts,layout.tsx}, src/app/llms.txt/route.ts, src/lib/{seo.ts,llms.ts,seo.test.ts}, public/icon-{192,512,maskable-512}.png, the five content page.tsx files (pageMetadata), content/pages/{home,facility,packages,contact}.json (title/description).
- Gates: typecheck ✓ · lint ✓ · test ✓ (115 passing) · build ✓ · local serve: every page has a unique title, canonical, og:image, twitter summary_large_image; favicon/icon/apple-icon/manifest/llms.txt/robots/sitemap all 200; /faqs noindex.
- Critic issues found → resolved: page-level openGraph/twitter replaced the root layout's (lost og:image, card fell back to "summary") → shared OG_SHARED spread into every page.
- Follow-ups (not built): verify the domain in Google Search Console and submit the sitemap; claim/complete the Google Business Profile (hours, photos, category "Gym"); add opening hours + geo coordinates to JSON-LD once the owner confirms them; fill faqs.json (FAQ content is the biggest AIO lever) — /faqs re-enters the sitemap and index automatically.
- Decisions made where SPEC was silent / owner-directed: favicon is the "22" mark traced to vector from the owner's timetable poster (cream on the site's dark background); SEO titles/descriptions written for search (logged invention, facts only from content); priceRange "€€" is an estimate from package prices.

## 2026-11-16 · OWNER — Class timetables on the homepage — APPROVED
- Plan: transcribe the owner's two timetable posters (Strength & Sweat, Reformer Pilates) into validated content and render them as a new "04 Timetable" chapter on the v3 homepage, with tabs, a week grid on tablet/desktop and a per-day list on phones.
- Changes: content/v2-home.json (timetable block; nav "Timetable" → #timetable), src/lib/content/schema.ts (timetable schema; refine checks one slot per day and known class keys), src/app/(home)/_components/{Timetable,TimetableTabs}.tsx (new), page.tsx (chapter numbers 04–07 shift by one), StickyPill.tsx (pill also hides over #timetable), v2.css (timetable styles), v2.test.tsx (poster-transcription test, tab switching, JS-off renders both panels, nav link, section order).
- Gates: typecheck ✓ · lint ✓ · test ✓ (111 passing) · build ✓ · headless screenshots at 1440/390 for both tabs ✓ · no horizontal scroll ✓
- Critic issues found → resolved: the sticky trial pill covered grid cells on desktop → hidden over the timetable like packages; `.v2 ul` reset outranked legend/day-list spacing → selectors scoped under `.v2`.
- Follow-ups (not built): the timetable is weekly data — update content/v2-home.json when the owner sends a new poster; no V1-page nav link to /#timetable.
- Decisions made where SPEC was silent / owner-directed: copy invented and logged: heading "This week's classes.", body line, "Book a class" → https://fitness.studio-22.ie/ (member booking), tab labels, "No class" (screen-reader text). Class names, durations and every slot are taken verbatim from the posters. Tabs show every panel until hydration, so no-JS visitors see both timetables.

## 2026-11-13 · OWNER — V2 homepage rework to the approved design concept — APPROVED
- Plan: rebuild /v2 to `studio22-v2-rework.html` (nav, hero, 01 Offering, 02 Facility, 03 Getting started, 04 Packages, 05 Reviews, 06 Visit, footer, sticky pill) on the v2-homepage branch; all copy, labels and image crops moved to validated content; motion within the repo rules plus an owner-approved looping exception.
- Changes: content/v2-home.json (new) + V2HomeSchema/loadV2Home in lib/content/{schema,load}.ts; lib/motion.ts (v2Motion presets + v2MotionVars); src/app/v2/** (v2.css rewritten; Hero, Offering + Widget, Facility, GettingStarted, Packages, Reviews, Visit, V2Nav, V2Footer, StickyPill, Ambient, Label, V2Img; Chapter removed; page/layout/config/_lib/packages); tests in v2.test.tsx, content.test.ts, motion.test.ts; docs/v2 screenshots + lighthouse.md.
- Gates: typecheck ✓ · lint ✓ · test ✓ (108 passing) · build ✓ · side-by-side vs design at 375/768/1440 ✓ · no horizontal scroll 320–1440 ✓ · reduced-motion static ✓ · JS disabled: all content visible ✓ · phone pill never over a link/button (74 scroll positions) ✓
- Critic issues found → resolved: (1) V2 components hardcoded their copy (nav, hero, cards, chapter, section headings, footer links, pill strings) → all moved to content/v2-home.json; (2) `.v2-page > *` made the fixed pill position:relative, leaving a 58px gap above the footer → scoped to sections; (3) Lighthouse Performance 90–91 vs 93 before (more HTML/CSS) → ambient loops now start only after load+idle; remaining gap documented in docs/v2/lighthouse.md with the measured fix (V1 font preload off → 95–96), not applied because it touches V1's root layout.
- Follow-ups (not built): decide on `preload: false` for V1 fonts in src/app/layout.tsx (or wait for cutover); owner to confirm highlighted package and pill offer (unchanged); content typos for the owner — "Book in in" (pages/home.json, pages/get-started.json), "Ready to go ?" (pages/get-started.json), "WorldClass" (pages/facility.json), US "Personalized" (packages.json ×2, pages/facility.json); "favorites" in a Google review is the reviewer's own text.
- Decisions made where SPEC was silent / owner-directed: **SPEC §8.4 exception (owner, 2026-11-13): looping ambient motion allowed on /v2 only** — border light, background drift, hero glow/dust, breathe lines, timeline and card widgets loop; all slow, paused off screen, off under prefers-reduced-motion. V2 animates in CSS, so its presets are timings in lib/motion.ts (`v2Motion`) passed to v2.css as CSS variables rather than Framer variants. Design-only colours added as V2 tokens (`--accent-hi`, `--accent-lo`, card fill) plus a warm brown inside one decorative background layer. V2 image crops use a validated "x% y%" `position`/`positionWide` (V2 only; V1 keeps the focus enum). New V2 copy taken from the approved design (timeline headings/abridged bodies, card tags, widget labels, tile captions) is logged as invented-by-design. Where the design reworded existing content, content wins: strength-trial feature keeps its em dash; the Pilates card keeps V2's "every movement, step by step". Footer hides /faqs only while faqs.json is empty. The design's AEGIS concept credit is not included.

## 2026-07-09 · OWNER — image crop controls (coaches-portrait beheading fix) — APPROVED
- Plan: the tall coaches-portrait.jpg was center-cropped by object-cover, cutting off the standing coach's head (Leo reported with screenshot). Two content-as-data controls added: (1) optional `focus: top|center|bottom` on ImageRef → object-position class, honoured by all four cropping components; (2) optional `imageAspect: landscape|portrait|square` on editorialSplit → frame shape class. Home's coaches editorialSplit uses imageAspect:"portrait" (taller frame, centered crop — Leo iterated from focus:top to this); facility gallery's coaches tile keeps focus:"top".
- Changes: src/lib/content/schema.ts (ImageRef.focus, EditorialSplit.imageAspect, imageFocusClass + imageAspectClass, +5 tests), src/components/sections/{EditorialSplit,Gallery,Hero,PillarGrid}.tsx, content/pages/home.json (imageAspect portrait) + facility.json (focus top).
- Gates: typecheck ✓ · lint ✓ · test ✓ (87 passing) · build ✓ · headless-Chrome screenshots of / and /facility confirm both coaches fully in frame.
- Critic issues found → resolved: first / screenshot captured unstyled HTML — a zombie `next start` (survived pkill by name; killed by PID) was serving a stale build whose CSS hash 400'd. Check `lsof -i :PORT` before trusting local serve checks.
- Follow-ups (not built): owner may want focus/aspect tuned on other portraits (one-line content edits now).
- Decisions made where SPEC was silent: enum vocabularies (not free-form percentages/ratios) keep the content model closed for the v2 agent; mapper functions return literal Tailwind class names so the scanner sees them; defaults (center, landscape 4:3) leave every other image pixel-identical.

## 2026-07-09 · OWNER — Trial packages + sign-up flow repointed to purchase pages — APPROVED
- Plan: add the two trial packages from owner's exercise.com screenshots (names/prices/inclusions verbatim; strength trial price €120 confirmed by Leo — cut off in screenshot) and repoint the /get-started sign-up flow per Leo: selecting a package with a purchaseUrl skips name/phone and the CTA links straight to the purchase page (the exact getPackageCta swap SPEC §9 step 4 anticipated).
- Changes: content/packages.json (+strength-trial 75441 €120 one-time gym, +reformer-intro-5 73866 €120 one-time pilates → 7 packages), src/components/sections/SignUpFlow.tsx (direct-purchase branch; mailto + name/phone kept as fallback for packages without purchaseUrl), SPEC.md §6.3 rows + §9 dated amendment, content.test catalog table, signup-flow.test rewritten (purchase branch, no-fields assertion, enquiry fallback via stripped-purchaseUrl fixture).
- Gates: typecheck ✓ · lint ✓ · test ✓ (82 passing) · build ✓ · local serve: /packages lists all 7 purchase hrefs, /get-started shows both trials (first check hit a stale next-start on port 3123 — kill old servers before curl-verifying).
- Critic issues found → resolved: none
- Follow-ups (not built): GTM conversion tags for Buy Now clicks (owner/rep, in GTM dashboard); owner may want the June-promo trial-pack highlight copy on /get-started refreshed to reference the new permanent trial cards.
- Decisions made where SPEC was silent: trial feature bullets condensed from the screenshots' package descriptions/inclusions (logged invention); trials placed last within their category groups; CTA label flips "Sign Up"→"Buy Now" on selecting a direct-purchase package (site.purchaseCtaLabel, content-as-data).

## 2026-07-08 · OWNER — Buy Now buttons on package cards + catalog retirement — APPROVED
- Plan: owner supplied exercise.com purchase links; package IDs verified against the T0.2 inventory mapping ("Strength"=unlimited-gym 61447, "Full studio membership"=complete-studio 61488, "Pilates membership"=61486, "Pilates 10 pack"=reformer-10 65549, "Online Training"=online-coaching 61445). Optional `purchaseUrl` on the package schema; getPackageCta precedence purchaseUrl → dormant Stripe → enquiry; label "Buy Now" as content (site.purchaseCtaLabel).
- Changes: src/lib/content/schema.ts (Package.purchaseUrl, Site.purchaseCtaLabel), src/lib/packages.ts, content/packages.json (5 URLs added; performance/reformer-20/simulator REMOVED — owner retiring them), content/site.json, SPEC.md §6.3 amended (owner-directed, dated), tests: content.test (catalog table+count), format.test (CTA branch), packages.test (per-card hrefs), signup-flow.test + checkout.test (retired fixture ids swapped).
- Gates: typecheck ✓ · lint ✓ · test ✓ (81 passing) · build ✓ · local serve: /packages shows all 5 purchase hrefs, retired names absent.
- Critic issues found → resolved: none
- Follow-ups (not built): owner's two trial packages (Reformer Trial 5 pack 73866 — the old June promo, Strength 2 week trial 75441) have no cards — need price/billing/features from owner before adding; SignUpFlow on /get-started still funnels ALL packages to the enquiry mailto (unchanged on purpose) — owner may want it to link purchase pages instead; consider GTM conversion tags on the new Buy Now clicks.
- Decisions made where SPEC was silent: "Buy Now" label is the owner's wording (his request verbatim); buy links open in the same tab like every other external link; retired packages fully removed rather than hidden (catalog is data, git preserves them); Stripe scaffolding left dormant untouched.

## 2026-07-08 · OWNER — Google Tag Manager for Google Ads campaigns — APPROVED
- Plan: env-gated GTM component (bootstrap script + noscript iframe per the Google rep's snippet) wired into the root layout; container ID via NEXT_PUBLIC_GTM_ID so the repo stays identifier-free and empty-.env builds ship no tracking.
- Changes: src/components/analytics/GoogleTagManager.tsx (+test), src/app/layout.tsx (render at top of body), .env.example (+NEXT_PUBLIC_GTM_ID)
- Gates: typecheck ✓ · lint ✓ · test ✓ (81 passing) · build ✓
- Critic issues found → resolved: none (test initially probed noscript children via jsdom DOM, which client renders leave empty — switched to renderToStaticMarkup, matching how the server component actually ships)
- Follow-ups (not built): none
- Decisions made where SPEC was silent: SPEC has no analytics section (owner-directed, like the wicklow restyle); Script uses strategy="afterInteractive" (Next's recommended placement for tag managers) rather than literal <head> injection; the real container ID lives only in Vercel env, never in the repo per the identifier guardrail.

## 2026-06-10 · NOTE (human-directed change) — display font now Oswald + font-chain repair
Owner switched display font to Oswald (edited layout.tsx directly). Root cause of "fonts not persisting": globals.css still mapped the tokens to the removed --font-bodoni variable — and at some point --font-body was also pointed at it — so every font-family resolved to an undefined var and the browser fell back. Repaired: --font-display→var(--font-oswald), --font-body→var(--font-hanken); killed stale dev/prod servers and wiped .next so no cached bundle can serve old fonts. Chain verified in compiled+served output (font-face Oswald, preloaded woff2, both vars resolving). SPEC §3/§8.2 updated. Gates green (79, build ✓).

## 2026-06-10 · NOTE (human-directed change) — display font now Bodoni Moda
Owner swapped the locked display font Tenor Sans → Bodoni Moda (Google Fonts, variable). SPEC §3 and §8.2 updated to record it. Changes: layout.tsx font import/variable, globals.css --font-display mapping. Body/labels remain Hanken Grotesk; no component changes (font flows through the --font-display token). Gates green (79, build ✓).

## 2026-06-10 · T4.1 — Deploy & cutover — agent-side COMPLETE, human steps pending
- Done: legacy 301/308 redirects (src/lib/redirects.ts via next.config.ts, 3 tests incl. destination/route integrity, verified live), docs/deployment.md runbook, Vercel project `studio22` created and deployed — Ready at https://studio22-qmlira8w6-shadyxsteps-projects.vercel.app (60s build).
- Gates: typecheck ✓ · lint ✓ · test ✓ (79 passing) · build ✓
- Blocked on human (per runbook): (1) deployment URL returns 401 — Vercel Dashboard → studio22 → Settings → Deployment Protection → disable (or use a Share link) so the owner can review; (2) NEXT_PUBLIC_SITE_URL env var in project settings; (3) domain add + DNS cutover §3; (4) pre-cutover checks §2 incl. manual Lighthouse; (5) keep fitness.studio-22.ie DNS untouched.
- Decisions: deployed without custom domain so studio-22.ie is unaffected; redirects use Next 308 (permanent, SEO-equivalent to 301).

## 2026-06-10 · NOTE (human) — themed photo-opacity change reverted
Owner asked to undo the photo-opacity UI changes; `git revert 35a6187` (f17d6ed). State: hero opacity-90 (owner's value), gallery 0.8, pillar tiles back to 0.6, light scrims at the accepted 82%/26% stops, no photo-opacity classes. Gates green (76).

## 2026-06-10 · MILESTONE 3 COMPLETE — Flows, dormant commerce & launch readiness
All three tasks approved. v1 build scope is DONE: sign-up flow (select → mailto), dormant Stripe behind the SPEC §5 gate, README quickstart + consolidated "Before launch" checklist. Gates green from clean state (rm -rf .next): typecheck ✓ lint ✓ test ✓ (76) build ✓ — 6 static pages + checkout pages + sitemap/robots static, 2 API routes dynamic. Remaining: Milestone 4 (deploy/cutover) is human-led; Lighthouse ≥95 is a manual check at deploy time.

## 2026-06-10 · T3.3 — Launch readiness — APPROVED
- Plan: README quickstart + architecture notes + Before-launch checklist consolidating every HUMAN TODO; full gates from clean state.
- Changes: README.md
- Gates: typecheck ✓ · lint ✓ · test ✓ (76 passing) · build ✓ (clean state)
- Critic issues found → resolved: none
- Follow-ups (not built): none
- Decisions made where SPEC was silent: checklist also records owner *decisions* (promo, golf program page, Free Resources) alongside inputs, since both block launch sign-off

## 2026-06-10 · T3.2 — Dormant Stripe scaffolding — APPROVED
- Plan: env-gated stripe factory + NotConfiguredError; POST /api/checkout (zod, dormancy gate → 501, mode by billing); webhook stub 501 with activation TODO; success/cancelled pages from site.json checkout block.
- Changes: src/lib/stripe.ts, src/app/api/checkout/{route.ts,checkout.test.ts}, src/app/api/webhooks/stripe/route.ts, src/app/checkout/{success,cancelled}/page.tsx, schema + site.json (checkout block), package.json (+stripe)
- Gates: typecheck ✓ · lint ✓ · test ✓ (76 passing) · build ✓ (api routes dynamic, all pages static)
- Critic issues found → resolved: route initially gated on purchasable before configuration, making the SPEC'd 501 path unreachable — dormancy gate now comes first
- Follow-ups (not built): webhook signature verification + checkout.session.completed handling at activation (documented in the stub)
- Decisions made where SPEC was silent: checkout success/cancelled copy invented (no live equivalent), stored in site.json where owner/agent can edit; checkout pages noindex; error envelope vocabulary (invalid_json/invalid_body/unknown_package/package_not_purchasable/payments_not_configured)

## 2026-06-10 · T3.1 — Sign-up flow — APPROVED
- Plan: pure mailto composers (buildMailto + buildEnquiryMailto) with encoding tests; SignUpFlow client component (select package → name/phone → live mailto anchor) rendered via packageGrid.selectable; reuse composer in footer/contact/faq.
- Changes: src/lib/{mailto.ts,mailto.test.ts}, src/components/sections/{SignUpFlow.tsx,PackageGrid.tsx,signup-flow.test.tsx,FaqAccordion.tsx,ContactPanel.tsx}, src/components/layout/Footer.tsx, schema + site.json (signup block), content/pages/get-started.json (selectable), 2 test updates
- Gates: typecheck ✓ · lint ✓ · test ✓ (70 passing)
- Critic issues found → resolved: URLSearchParams encodes apostrophes ('→%27) unlike the old inline encodeURIComponent — two stale assertions updated to assert against buildMailto itself
- Follow-ups (not built): none (T1.4 mailto-reuse follow-up cleared here)
- Decisions made where SPEC was silent: sign-up flow mounts via optional packageGrid.selectable flag (keeps the 11-type registry closed); submit is a live-recomputed mailto anchor (no JS navigation, testable, no POST); enquiry body field labels (Package/Price/Name/Phone) and a11y-required form labels are logged inventions, stored in site.json where editable; spaces encoded %20 not + (mail clients render + literally)

## 2026-06-10 · NOTE (human feedback) + fix — photo overlays too bright in light mode
Hero and pillar-tile gradients were hard-coded from the ink token, becoming a near-opaque white wash in light mode. Replaced with themed scrim variables (.scrim-hero/.scrim-tile beside the tokens in globals.css): dark mode keeps the original stops exactly; light mode uses weaker color-mix stops (82%/26%/0) so photos read through. Gates green. Commit: fix(theme).

## 2026-06-10 · NOTE (human-directed scope change) — light/dark mode toggle
Owner requested a light mode toggle, overriding the SPEC §2 "dark only" non-goal. SPEC §2 and §8.1 updated to record the change. Implementation: light theme is pure CSS-variable overrides of the six tokens under html[data-theme="light"] (components never branch on theme — token semantics ink=background/bone=foreground made this a value swap); ThemeToggle client component in the nav (aria-pressed, sun/moon SVG); choice persisted to localStorage with a pre-paint inline script to avoid FOUC; dark remains default; light sage/mid darkened for ≥4.5:1 contrast. Tests: toggle + persistence + pre-set theme (62 passing). Gates green incl. build. Invented a11y label "Toggle theme" (logged per protocol).

## 2026-06-10 · NOTE (human feedback) + fix — card grids not uniform
Human reported janky, non-uniform package cards. Root causes: (1) cards lacked w-full/h-full inside their flex wrappers so they shrank to content size; (2) the gap-px-over-bg-line "hairline mosaic" renders empty cells as solid blocks whenever a row isn't full (2-package category, 5 testimonials in 3 cols, gallery span pattern). Fix: per-card borders + real gaps across PackageCard, PackageGrid, PackageTeaser, Testimonials, PillarGrid, Gallery; grids now tolerate any item count (matters for v2 agent edits). Gates green (60 passing, build ✓). Commit: fix(ui).

## 2026-06-10 · MILESTONE 2 COMPLETE — Pages & SEO
All six tasks approved. The full six-page site renders statically (11 routes incl. sitemap/robots), every page composed from its content file, gates green from clean state, 60 tests. Production server smoke-checked: all routes 200, title pattern verified, JSON-LD present on home. Lighthouse ≥95 remains a manual check at launch (T3.3 notes it). Next session starts Milestone 3 (T3.1 sign-up flow).

## 2026-06-10 · T2.6 — SEO — APPROVED
- Plan: metadataBase + title template + OG defaults in layout; sitemap.ts/robots.ts; pure LocalBusiness JSON-LD builder rendered on home; structured addressParts in site.json.
- Changes: src/app/layout.tsx, src/app/{sitemap.ts,robots.ts,page.tsx}, src/lib/{seo.ts,seo.test.ts}, schema + site.json (addressParts)
- Gates: typecheck ✓ · lint ✓ · test ✓ (60 passing) · build ✓ (11 static routes)
- Critic issues found → resolved: Next's title.template does not apply to the root segment's own page → home sets an absolute title from content; stale prod server initially masked the fix during verification
- Follow-ups (not built): hours absent from JSON-LD until owner supplies opening hours
- Decisions made where SPEC was silent: structured addressParts added to site.json for valid PostalAddress markup (display string unchanged); OG image is signage-founders.jpg

## 2026-06-10 · T2.5 — FAQs & Contact — APPROVED
- Plan: faqs + contact routes; tests for empty-state accordion and contact link wiring (tel/mailto/map/review).
- Changes: src/app/faqs/page.tsx, src/app/contact/page.tsx, src/app/faqs-contact.test.tsx
- Gates: typecheck ✓ · lint ✓ · test ✓ (57 passing)
- Critic issues found → resolved: none
- Follow-ups (not built): accordion keyboard/aria behaviour comes from native details/summary; revisit only if owner-supplied FAQ copy needs richer interaction
- Decisions made where SPEC was silent: none

## 2026-06-10 · T2.4 — Get Started (static shell) — APPROVED
- Plan: get-started route; tests for the 3 steps + CTAs, verbatim 5-week timeline, packageGrid slot for T3.1.
- Changes: src/app/get-started/{page.tsx,get-started.test.tsx}
- Gates: typecheck ✓ · lint ✓ · test ✓ (55 passing)
- Critic issues found → resolved: none
- Follow-ups (not built): T3.1 replaces the packageGrid slot interaction with the selection→mailto flow
- Decisions made where SPEC was silent: none

## 2026-06-10 · T2.3 — Packages — APPROVED
- Plan: packages route; tests for category grouping, billing formats, sauna banner, getPackageCta routing.
- Changes: src/app/packages/{page.tsx,packages.test.tsx}
- Gates: typecheck ✓ · lint ✓ · test ✓ (52 passing)
- Critic issues found → resolved: none
- Follow-ups (not built): none
- Decisions made where SPEC was silent: none

## 2026-06-10 · T2.2 — Facility — APPROVED
- Plan: facility route from pages/facility.json; test asserts per-pillar editorials + gallery alts.
- Changes: src/app/facility/{page.tsx,facility.test.tsx}
- Gates: typecheck ✓ · lint ✓ · test ✓ (49 passing)
- Critic issues found → resolved: none
- Follow-ups (not built): none
- Decisions made where SPEC was silent: none

## 2026-06-10 · T2.1 — Home — APPROVED
- Plan: replace placeholder with loadPage("home") + SectionRenderer; metadata from page file; test asserts full section composition + hero priority image.
- Changes: src/app/page.tsx, src/app/page.test.tsx, vitest.setup.ts (RTL cleanup)
- Gates: typecheck ✓ · lint ✓ · test ✓ (48 passing)
- Critic issues found → resolved: RTL auto-cleanup inactive without vitest globals → explicit afterEach(cleanup) in setup; duplicate-element test failure resolved by it
- Follow-ups (not built): none
- Decisions made where SPEC was silent: none

## 2026-06-10 · MILESTONE 1 COMPLETE — Foundation
All five tasks approved. Gates green from clean state including `pnpm build` (static prerender). The repo now has: pinned Next 15 scaffold with the six tokens + Tenor Sans/Hanken Grotesk; zod-validated content model (11-section closed union); all content seeded verbatim from the live site; 11 photos in public/images; motion presets with reduced-motion fallback; nav/footer/UI primitives; full section component library with registry renderer. 47 tests. Next session starts Milestone 2 (T2.1 Home).

## 2026-06-10 · T1.5 — Section component library — APPROVED
- Plan: 11 section components + registry renderer keyed to SECTION_TYPES; copy-bearing strings pushed into site.json; price formatting + getPackageCta helpers; smoke test per type.
- Changes: src/components/sections/* (13 files incl. registry + PackageCard), src/lib/{format.ts,format.test.ts,packages.ts}, schema/site.json additions (reviewCta, packageCta, packageCategories, sauna block replacing saunaPerk), content/pages/home.json teaser cta, vitest.setup.ts (IntersectionObserver stub)
- Gates: typecheck ✓ · lint ✓ · test ✓ (47 passing) · build ✓
- Critic issues found → resolved: jsdom lacks IntersectionObserver for whileInView → vitest.setup.ts stub; copy-purity grep over src/components clean (only a test fixture matches)
- Follow-ups (not built): none
- Decisions made where SPEC was silent: price format strings ("€N/week", "One Time Payment: €N" — verbatim from live site) live in lib/format.ts as presentation logic; category labels/review CTA/package CTA/sauna banner moved into site.json as agent-editable data; getPackageCta routes unpurchasable packages to site.packageCta (/get-started); empty-FAQ state renders the contact email rather than invented copy

## 2026-06-10 · T1.4 — Motion, layout & UI primitives — APPROVED
- Plan: three presets in lib/motion.ts + pure reduced-motion resolver; client wrappers in components/motion.tsx; Nav/Footer from site.json; Button + SectionLabel primitives.
- Changes: src/lib/motion.ts, src/lib/motion.test.ts, src/components/motion.tsx, src/components/ui/{Button,SectionLabel}.tsx, src/components/layout/{Nav,Footer}.tsx, src/components/layout/layout.test.tsx, src/app/layout.tsx, schema/site.json (social links became labeled data), package.json (+framer-motion)
- Gates: typecheck ✓ · lint ✓ · test ✓ (31 passing)
- Critic issues found → resolved: Footer hardcoded "Instagram"/"TikTok" labels → moved to site.json `social` array (zero copy in components holds)
- Follow-ups (not built): Footer's inline mailto-encode should reuse lib/mailto.ts once T3.1 creates it
- Decisions made where SPEC was silent: presets live in lib/motion.ts as pure variant objects, client wiring in components/motion.tsx (keeps the single-module rule testable); mobile nav button uses site.name as aria-label to avoid invented copy

## 2026-06-10 · T1.3 — Content files & images — APPROVED
- Plan: seed all content files verbatim from the T0.2 inventory/source-text; copy 11 photos to public/images with semantic names; content integrity test suite.
- Changes: content/{site,packages,testimonials,faqs}.json, content/pages/*.json (6), public/images/*.jpg (11), src/lib/content/content.test.ts
- Gates: typecheck ✓ · lint ✓ · test ✓ (24 passing)
- Critic issues found → resolved: none
- Follow-ups (not built): owner to supply FAQ copy (faqs.json ships empty), opening hours, per-package feature confirmation
- Decisions made where SPEC was silent: image filenames + alt text authored (logged invention); meta descriptions composed from on-page verbatim fragments; Google Maps link constructed from the address + place query; "Purchase Now" CTA retargeted from live /gym-packages/ to internal /packages; live "Fill out the form to get in touch with us." dropped (no form in v1 contact); June trial-pack promo and golf-performance-program landing page excluded per SPEC §9 composition (flagged to owner in inventory); package features seeded from pillar bullets per T0.2 decision

## 2026-06-10 · T1.2 — Content schemas & loaders — APPROVED
- Plan: zod schemas for the 11-section discriminated union + page/package/site/testimonial/faq files; pure parseContent + fs loaders throwing ContentValidationError.
- Changes: src/lib/content/{schema.ts,load.ts,schema.test.ts}, package.json (+zod 4.4.3)
- Gates: typecheck ✓ · lint ✓ · test ✓ (9 passing)
- Critic issues found → resolved: none
- Follow-ups (not built): none
- Decisions made where SPEC was silent: pages carry title+description for SPEC §11 per-page metadata (content-as-data extends to SEO strings); pillar display data (label/description/image) lives in site.json so pillarGrid sections stay references; packages.json is a bare array; testimonials carry their attribution string ("Posted on Google") as content

## 2026-06-10 · T1.1 — Scaffold — APPROVED
- Plan: manual Next.js 15 scaffold (create-next-app refuses non-empty dirs): configs, tokens, fonts, placeholder page, vitest wiring, .env.example.
- Changes: package.json, tsconfig.json, next.config.ts, postcss.config.mjs, eslint.config.mjs, vitest.config.ts, pnpm-workspace.yaml, .env.example, .gitignore, src/app/{globals.css,layout.tsx,page.tsx,page.test.tsx}
- Gates: typecheck ✓ · lint ✓ · test ✓ (1 passing) · build ✓
- Critic issues found → resolved: pnpm pulled next@16 canary → pinned next@15.5.19 + eslint-config-next@15 + eslint@9 + ts@5; eslint plugins not resolvable under pnpm strict layout → publicHoistPattern "*eslint*"; pnpm build-script approval → allowBuilds in pnpm-workspace.yaml
- Follow-ups (not built): `next lint` is deprecated in favour of the ESLint CLI — migrate the lint script when convenient
- Decisions made where SPEC was silent: companion packages required by approved choices installed and treated as part of them (@tailwindcss/postcss for tailwind v4, @eslint/eslintrc for the flat-config bridge, @types/node|react|react-dom for typescript); standard `start` script kept alongside the five required scripts; next/font downloads Google fonts at build time (build-time network inherent to the locked font choice, not a code-path call)

## 2026-06-10 · MILESTONE 0 COMPLETE — Protocol & content inventory
Both tasks approved. Build gates (typecheck/lint/test/build) do not exist yet — first code lands in T1.1. Key findings for the human: live site's FAQs, Free Resources, and /our-facility pages are all 404 (broken nav links on the live site); opening hours are published nowhere; no per-package feature bullets exist. exercise.com purchase URLs captured per package. Next session starts T1.1 (scaffold).

## 2026-06-10 · T0.2 — Content inventory — APPROVED
- Plan: fetch all live pages via sitemap, extract visible text, organise verbatim copy + URLs into docs/content-inventory.md.
- Changes: docs/content-inventory.md, docs/source-text/*.txt (13 raw page extractions, committed so later tasks need no network)
- Gates: N/A (no code exists yet)
- Critic issues found → resolved: timeline paragraphs were abbreviated in inventory with no offline source → committed full extractions to docs/source-text/
- Follow-ups (not built): owner decisions — June trial-pack promo carry/drop; golf-performance-program landing page (not in v1 sitemap); FAQ copy; opening hours; per-package features; Google Maps share link
- Decisions made where SPEC was silent: v1 Facility page will be assembled from pillar detail-page copy (live /our-facility is 404); faqs.json ships empty pending owner copy; package `features` to be seeded from pillar bullets at T1.3 pending owner confirmation

## 2026-06-10 · T0.1 — Protocol documents — APPROVED
- Plan: restructure ROADMAP.md into milestone/task checklist; adapt CLAUDE.md from AEGIS template to Studio 22 SPEC semantics.
- Changes: ROADMAP.md, CLAUDE.md, TASK_LOG.md (title fix)
- Gates: N/A (no code exists yet; scaffold lands in T1.1)
- Critic issues found → resolved: TASK_LOG header still said "AEGIS Analytics" → fixed
- Follow-ups (not built): none
- Decisions made where SPEC was silent: Milestone 4 (deploy/cutover) marked human-led since it requires Vercel/DNS credentials (CLAUDE.md stop condition)

## 2026-06-09 · NOTE (human)
Repo initialised with SPEC.md, ROADMAP.md, CLAUDE.md, TASK_LOG.md. No code exists yet. First task: T0.1.

## 2026-06-12 · V2 — Wicklowgranite-style UI restyle (owner-directed) — APPROVED
- Plan: adopt the UI design language of wicklowgranite.vercel.app (serif display type, pill buttons with arrows, 14px-radius cards/imagery, eyebrow labels, blur-on-scroll header, split hero + stat-strip card) while keeping the six Studio 22 color tokens unchanged.
- Changes: globals.css (font-display → Cormorant Garamond, --radius-card token, base heading weight), layout.tsx (font swap; font variables moved to <html>), Button, SectionLabel, Nav, Hero, StatBar, PillarGrid, EditorialSplit, Gallery, CtaBanner, Testimonials, PackageCard, PackageGrid, SignUpFlow, FaqAccordion, ContactPanel; page.test.tsx + sections.test.tsx (markup-tolerant text matchers).
- Gates: typecheck ✓ · lint ✓ · test ✓ (79 passing) · build ✓
- Critic issues found → resolved: BUG (pre-existing) — next/font variables were on <body>, so the :root-level --font-display/--font-body aliases referenced undefined vars and computed invalid; webfonts were not rendering. Fixed by attaching font variable classes to <html>. Verified via headless-browser computed-style probe + screenshots (dark & light themes).
- Follow-ups (not built): consider a wicklow-style drag carousel for Gallery; scrim utilities in globals.css now unused by Hero/PillarGrid (kept as sanctioned gradients).
- Decisions made where SPEC was silent: hero headline's final word renders in italic sage (style-only, copy verbatim); nav/buttons drop the uppercase transform per the new design language.

## 2026-11-12 · Owner-directed — Footer credit for AEGIS Software Studio — APPROVED
- Plan: add an optional `footer.credit` {label, href} to the site content and render it opposite the copyright in the footer's bottom bar.
- Changes: content/site.json, src/lib/content/schema.ts, src/components/layout/Footer.tsx, src/components/layout/layout.test.tsx
- Gates: typecheck ✓ · lint ✓ · test ✓ (87 passing) · build ✓
- Critic issues found → resolved: stale .next types from the v2-homepage branch failed typecheck until a fresh build regenerated them (not a code issue)
- Follow-ups (not built): carry the same credit into `v2-homepage` / `feature/v2-platform` before either launches
- Decisions made where SPEC was silent: credit copy "Website by AEGIS Software Studio" linking to https://aegis-software.studio, requested by Leo; field is optional so existing DB content versions still validate

## 2026-11-19 · Owner-directed — Gift vouchers (page, nav, homepage section, sticky pill) — APPROVED
- Plan: add a /gift-vouchers page for the owner's five vouchers (exercise.com purchase links), link it from both navs, add a homepage section after Packages, and point the sticky pill at it.
- Changes: content/gift-vouchers.json (new), content/v2-home.json + content/site.json (nav/footer links), src/lib/content/{schema,load}.ts (GiftVouchersSchema, loadGiftVouchers), src/app/(home)/gift-vouchers/page.tsx (new), src/app/(home)/_components/GiftVouchers.tsx (new), src/app/(home)/_lib/vouchers.ts (new), src/app/(home)/{page.tsx,layout.tsx,v2.css}, _components/{V2Nav,StickyPill}.tsx, _lib/config.ts, src/components/layout/SiteChrome.tsx, src/app/sitemap.ts, tests (gift-vouchers.test.tsx new; v2, seo, content updated)
- Gates: typecheck ✓ · lint ✓ · test ✓ (124 passing) · build ✓
- Critic issues found → resolved: six nav links wrapped between 760px and 960px → links now fold into the menu below 960px; pill label could overflow a 320px screen → tighter pill under 360px
- Follow-ups (not built): vouchers are not in llms.txt or the JSON-LD offers; the two owner-supplied voucher photos (pilates-reformer.jpg, gym-floor.jpg) are 840px wide, fine at card size but worth replacing with originals if they are ever shown larger
- Decisions made where SPEC was silent: copy, prices and purchase links are the owner's (Nov 2026 voucher page); the page sits in the (home) route group so it uses the homepage chrome, and SiteChrome skips the V1 nav/footer there; the sticky pill promotes gift vouchers via V2_CONFIG.stickyPill.promo ("trial" switches it back); skip link now targets #v2-main so it works on both pages; alt text for the second Reformer photo authored

## 2026-11-23 · Owner-directed — Eircode correction (A96 RX61 → A96 RX51) — APPROVED
- Plan: correct the Eircode wherever the site shows or emits the address.
- Changes: content/site.json (footer/contact address, JSON-LD postalCode), content/pages/contact.json (meta description), src/lib/seo.test.ts (expected postalCode)
- Gates: typecheck ✓ · lint ✓ · test ✓ (124 passing)
- Critic issues found → resolved: none
- Follow-ups (not built): none
- Decisions made where SPEC was silent: docs/source-text and docs/content-inventory.md still read A96 RX61 because they are a record of the old WordPress site, not served content

## 2026-12-02 · T5.1 — Enquiry content + schemas — APPROVED
- Plan: draft enquiry copy in content/enquiry.json, EnquiryContentSchema + loader, EnquiryInput zod schema built against the package catalog.
- Changes: content/enquiry.json (new), src/lib/content/schema.ts (INTERESTS, ENQUIRY_SOURCES, ENQUIRY_ACTIONS, EnquiryContentSchema), src/lib/content/load.ts (loadEnquiryContent), src/lib/enquiry/schema.ts + schema.test.ts (new), src/lib/content/content.test.ts
- Gates: typecheck ✓ · lint ✓ · test ✓ (137 passing)
- Critic issues found → resolved: first-draft golf and membership intros made claims the catalog doesn't support ("open to members", "most members choose") → rewritten to state only catalog facts; a type cast over Object.fromEntries for the action pages → four explicit keys
- Follow-ups (not built): none
- Decisions made where SPEC was silent: all form, email, digest, report and action-page copy is new draft copy by Claude Code, flagged `_meta.draft: true` for owner sign-off at T5.9 (PLAN §2.6); reply packages per interest follow PLAN §7, with golf → trackman-unlimited + trackman-strength and "other" → complete-studio; packageId is validated against the live catalog by building the schema from loadPackages(); no privacy page exists, so the form shows a one-line privacy note with no link (owner to confirm wording)

## 2026-12-02 · T5.2 — Config, tokens, spam rules — APPROVED
- Plan: env-driven config with no flag, HMAC action tokens, honeypot/fill-time/rate-limit rules, Dublin time helpers they share.
- Changes: src/lib/enquiry/{config,tokens,spam,time}.ts (new), src/lib/enquiry/config-tokens-spam.test.ts (new), src/lib/enquiry/schema.ts + schema.test.ts (`t` semantics), .env.example
- Gates: typecheck ✓ · lint ✓ · test ✓ (161 passing)
- Critic issues found → resolved: a client-side render timestamp compared with the server clock would silently drop real visitors whose clock runs fast → `t` is now the time the form was open, measured on the device
- Follow-ups (not built): none
- Decisions made where SPEC was silent: no `STUDIO22_ENQUIRIES` flag (Leo, 2 Dec, cut-over rule; PLAN §2.4 amended): configured = all eight PLAN §8 vars present, signing secret ≥32 chars; ENQUIRY_REPORT_CC is required rather than optional; the IP hash salt is the Dublin date plus the signing secret; tokens carry exp in ms and use `payload.signature` base64url

## 2026-12-02 · T5.3 — Store + mailer interfaces, schema.sql, Neon dependency — APPROVED
- Plan: LeadStore (memory + Neon Postgres) and Mailer (fake + Resend over fetch) behind interfaces, SQL schema for launch.
- Changes: src/lib/enquiry/store.ts, src/lib/enquiry/mailer.ts, src/lib/enquiry/store-mailer.test.ts (new), docs/enquiry-system/schema.sql (new), package.json + pnpm-lock.yaml (@neondatabase/serverless 1.2.2, approved in PLAN §2.2)
- Gates: typecheck ✓ · lint ✓ · test ✓ (170 passing)
- Critic issues found → resolved: MemoryLeadStore.claimJob dropped the `at` argument the interface passes → now records it
- Follow-ups (not built): none
- Decisions made where SPEC was silent: follow-up idempotency is an atomic `update … where followupN_at is null and status = 'open' returning id` claim, so two overlapping cron runs can't both send; added an `enquiry_jobs` table (PLAN §4 amended) as the once-only guard for digest and weekly report; added a status check constraint and an (ip_hash, created_at) index for the rate-limit query; ResendMailer takes an injectable fetch, so its request shape is unit-tested with no network

## 2026-12-02 · T5.4 — Templates, submit service, POST /api/enquiry — APPROVED
- Plan: pure per-interest templates (text + HTML from one block list), submitEnquiry orchestrating store → reply → owner alert, and the POST route with the PLAN §5 envelopes.
- Changes: src/lib/enquiry/{templates,service,deps,http,testing}.ts (new), src/app/api/enquiry/route.ts + route.test.ts (new), src/lib/enquiry/templates-service.test.ts (new), content/enquiry.json + src/lib/content/schema.ts (owner-alert field labels), src/lib/enquiry/config-tokens-spam.test.ts (shared TEST_ENV)
- Gates: typecheck ✓ · lint ✓ · test ✓ (193 passing)
- Critic issues found → resolved: the owner alert quoted the visitor's full reply including their unsubscribe link, so one stray click by the owner could unsubscribe a lead → the alert quotes the reply without its footer; a `clientIp` export from route.ts would fail Next's route-export check at build → moved to src/lib/enquiry/http.ts
- Follow-ups (not built): none
- Decisions made where SPEC was silent: the owner alert's Reply-To is the enquirer's address, so hitting reply answers them directly; visitor emails carry RFC 8058 List-Unsubscribe headers; follow-ups reuse the instant-reply subject with "Re: " to stay in one thread; bot hits (honeypot or under 3s) return 200 before validation; unexpected failures return a 500 `server-error` envelope and are logged; error codes are kebab-case as PLAN §5 writes them (the older checkout route uses snake_case)

## 2026-12-02 · T5.5 — Signed action links — APPROVED
- Plan: /api/enquiry/action with GET → confirm page and POST → apply + result page, all copy from content/enquiry.json.
- Changes: src/lib/enquiry/action.ts (new), src/app/api/enquiry/action/route.ts + route.test.ts (new)
- Gates: typecheck ✓ · lint ✓ · test ✓ (207 passing)
- Critic issues found → resolved: none beyond the design change below
- Follow-ups (not built): no way to un-pause or reopen a lead without an admin UI (out of scope per PLAN §2.1)
- Decisions made where SPEC was silent: PLAN §5 had GET apply the action; Outlook Safe Links and Gmail prefetch every link in an email, which would mark leads booked or unsubscribed with nobody clicking, so GET only shows a confirm page and its button POSTs (PLAN §5 amended); the POST doubles as the RFC 8058 one-click unsubscribe endpoint; a visitor unsubscribe after the owner marked the lead booked or not-interested keeps the owner's outcome (closed leads get no more emails anyway); purged leads and bad or expired tokens show the same 400 "link expired" page; events are logged as `status:<new status>` with {from, via}

## 2026-12-02 · T5.6 — EnquiryForm + wiring into the three mailto entry points — APPROVED
- Plan: client EnquiryForm (idle/submitting/success/error), an open-in-place button wrapper, and the form replacing mailto on the sign-up flow, homepage Visit and contact panel.
- Changes: src/components/sections/{EnquiryForm,EnquiryDisclosure}.tsx + enquiry-form.test.tsx (new), src/lib/enquiry/interest.ts (new), src/components/sections/{SignUpFlow,ContactPanel}.tsx, src/app/(home)/_components/Visit.tsx, src/app/(home)/page.tsx, src/app/(home)/v2.css, src/lib/content/load.ts (Globals.enquiry), src/lib/mailto.ts (+test), content/site.json + schema.ts (signup name/phone labels removed), tests: signup-flow, faqs-contact, v2
- Gates: typecheck ✓ · lint ✓ · test ✓ (219 passing)
- Critic issues found → resolved: the homepage Visit section is light while the form is built on the dark tokens → `.v2-visit` gets the light-theme token values (the same value swap html[data-theme="light"] uses); an eslint-disable for a ref map in a mount effect → per-field refs, no disable needed
- Follow-ups (not built): the FAQs empty state and the gift-voucher "questions" note still show the email as a mailto link (not among PLAN §6's three entry points)
- Decisions made where SPEC was silent: cut-over per PLAN §2.4, so `buildEnquiryMailto` and site.signup nameLabel/phoneLabel are deleted rather than kept as a fallback (zod strips the old keys from any stored content); Visit and the contact page open the form inline under a "Send us a message" button (PLAN §6 allowed dialog or inline), and the Visit button keeps CTA id `email` so existing GTM triggers still fire; interest is derived from the package's category and billing, not hard-coded ids; the error state links the email address (mailto) and WhatsApp so a failed send never strands a visitor; `enquiry_submitted` is pushed to the dataLayer with interest + source only; client checks mirror the server's (name, email shape, message length) and the server stays authoritative

## 2026-12-02 · T5.7 — Follow-ups, digest, weekly report, purge, cron route, vercel.json — APPROVED
- Plan: pure schedule rules, digest/report renderers, one idempotent runCron tick, Bearer-protected GET route, 15-minute Vercel cron.
- Changes: src/lib/enquiry/{schedule,report,cron,metrics}.ts (new), src/lib/enquiry/templates.ts (exports render/Block/packageLine), src/app/api/cron/enquiries/route.ts + route.test.ts (new), src/lib/enquiry/schedule.test.ts (new), vercel.json (new)
- Gates: typecheck ✓ · lint ✓ · test ✓ (251 passing)
- Critic issues found → resolved: a follow-up asking "did you see our options?" would go to leads whose instant reply had failed (the owner was told to reply personally) → follow-ups only go to leads with auto_reply_at set; after an outage both follow-ups could fire in the same hour → follow-up 2 waits at least 24h after follow-up 1
- Follow-ups (not built): open leads that never answer stay in the digest's "Still open" and "Worth a phone call" lists until the owner clicks an outcome; an auto-close after N days may be wanted once real volume is visible
- Decisions made where SPEC was silent: "day 2 / day 5" = 48h / 120h after the enquiry, sent at the next 15-minute tick inside 09:00–19:00 Dublin (any day); a claimed send that fails is logged as `followupN-failed` and not retried, trading a rare missed follow-up for never sending a duplicate; the digest is skipped when nothing is new and nothing is open; the weekly report counts leads created in the previous Mon–Sun Dublin week, and "booked" counts leads marked booked during that week whatever their enquiry date; metrics.ts (weeklyStats, median, formatDuration) landed here because the report needs it, fixture tests follow in T5.8; Vercel team is on Pro, so a `*/15` cron schedule is allowed (Hobby only allows daily)

## 2026-12-02 · T5.8 — Metrics + baseline doc — APPROVED
- Plan: fixture tests for the weekly-report numbers and a pre-launch baseline template.
- Changes: src/lib/enquiry/metrics.test.ts (new), docs/enquiry-system/BASELINE.md (new), README.md (enquiry launch checklist)
- Gates: typecheck ✓ · lint ✓ · test ✓ (265 passing)
- Critic issues found → resolved: the Milestone 5 HUMAN TODOs (owner inbox, Resend domain, privacy wording, copy sign-off) were not yet in README "Before launch" as SPEC §14 requires → added
- Follow-ups (not built): none
- Decisions made where SPEC was silent: window boundaries are [from, to) and tested at both edges; the median excludes leads whose instant reply failed (they have no reply time) rather than counting them as infinite; BASELINE.md also has an optional WhatsApp/Instagram row for context

## 2026-12-02 · Milestone 5 summary — Enquiry system (T5.1–T5.8 APPROVED, T5.9 human-led)
- Built on branch `feature/enquiry-system` (not pushed): enquiry form replacing the three mailto entry points, POST /api/enquiry (zod, honeypot, 3s fill time, 5/hour/IP), instant per-interest reply + owner alert via Resend, signed action links with a confirm step, 15-minute Vercel cron for day-2/day-5 follow-ups, 08:30 owner digest, Monday report to owner + Leo, 12-month purge.
- Gates at the boundary: typecheck ✓ · lint ✓ · test ✓ (265 passing, up from 124) · `pnpm build` ✓ from a clean .next with an empty .env
- Rendered check (next start, Playwright): form open on the homepage Visit section at 1440px and 390px and on /contact; submitting with no env shows the 501 error state with email + WhatsApp links, as intended until launch.
- Stopped before T5.9 (launch). Merging this branch to `main` is the launch, so the README "Enquiry system launch" checklist comes first: baseline test, owner copy sign-off, Neon + schema.sql, Resend domain (merge SPF), eight env vars, preview smoke test.

## 2026-12-02 · Owner-directed — drop the baseline speed test
- Leo: the launch test is of the new system's functionality, not the studio's current reply time. Removed docs/enquiry-system/BASELINE.md and its README step; PLAN §1 and §11 note the change. The weekly report's reply-time numbers are unchanged.

## 2026-12-02 · Owner-directed — Enquiry form visibility (contact page open, homepage button, email as text) — APPROVED
- Plan: show the form by default on /contact, make the homepage trigger a real button, and show the email address as plain text on both.
- Changes: src/components/sections/ContactPanel.tsx, src/app/(home)/_components/Visit.tsx, src/app/(home)/v2.css, tests: faqs-contact, v2
- Gates: typecheck ✓ · lint ✓ · test ✓ (265 passing)
- Critic issues found → resolved: the nested list in ContactPanel was mis-indented after the move → re-indented
- Follow-ups (not built): none
- Decisions made where SPEC was silent: on /contact the form sits above the phone, email and address rows and does not take focus on load; the homepage keeps the form collapsed (its main action is the discovery call) behind an outlined button matching the dark "Book a discovery call" button; the email is plain selectable text, not a mailto link, so enquiries still come through the form

## 2026-12-02 · Owner-directed — "Something else" enquiries: acknowledgement only, no follow-ups — APPROVED
- Plan: off-topic enquiries (suppliers, jobs, existing members) were getting a package pitch and two sales follow-ups; make "Something else" a plain acknowledgement and stop its follow-ups.
- Changes: content/enquiry.json, src/lib/content/schema.ts, src/lib/enquiry/{interest,templates,schedule}.ts, src/components/sections/EnquiryForm.tsx, docs/enquiry-system/PLAN.md (§7 note), tests: templates-service, schedule, content, enquiry-form
- Gates: typecheck ✓ · lint ✓ · test ✓ (269 passing)
- Critic issues found → resolved: the form pre-selected "Something else", so every visitor who left the dropdown alone would have lost the package reply and the follow-ups → the interest now starts unchosen and is required (placeholder option + linked error, focus goes to it)
- Follow-ups (not built): the owner alert for a "Something else" enquiry still shows the "Pause follow-ups" button although none are scheduled (harmless); a genuine buyer who picks "Something else" gets no automatic nudges, only the owner's personal reply
- Decisions made where SPEC was silent: the rule lives in one helper (`isSalesInterest`) used by both the reply template and the follow-up schedule; the acknowledgement keeps the unsubscribe footer and studio address like every visitor email; new draft strings `form.interestPlaceholder` ("Choose one") and `form.errors.interest` await owner sign-off with the rest

## 2026-12-02 · T5.9 Launch — enquiry system live on studio-22.ie — DONE (owner copy sign-off still open)
- Leo said "merge": `feature/enquiry-system` fast-forwarded into `main` at `756922f` (no new code, so the 269-test gate run on that commit stands) and pushed; Vercel deployed it to production.
- Before the merge: separate Resend account for Studio 22, `studio-22.ie` verified (Ireland region; `TXT resend._domainkey`, `CNAME rsend`, `CNAME send` added to the Vercel zone; Google mail, SPF, DMARC and `fitness` unchanged), send-only key restricted to the domain, all 8 production env vars set.
- Live test: /contact on studio-22.ie shows the form; one labelled test enquiry (POST /api/enquiry, 200 in 1.4s) stored the lead, sent the instant reply from `Studio 22 <admin@studio-22.ie>` and the owner alert within a second. Resend shows the reply, the alert and the 08:30 digest as delivered. The cron route answers 200 in the production request log.
- Not done: the copy is still `_meta.draft: true` (launched with the draft wording on Leo's call; the owner has the sign-off PDF). The 8 branch-scoped preview env vars are still in Vercel.
- Found: the preview and production share one database, so an enquiry sent through the preview (one exists, from 2 Dec 03:22 UTC) is picked up by the production cron and digest.

## 2026-12-04 · T5.9 follow-up — owner approved the enquiry copy; launch cleanup — DONE
- Leo confirmed the owner approved the wording (including the privacy line and the two strings added on 2 Dec). `content/enquiry.json` `_meta.draft` is now false and the content test asserts that.
- Cleanup at Leo's instruction: the two test enquiries were deleted from the production database by ID (tables empty, no follow-ups had gone out), and the 8 Vercel settings scoped to the `feature/enquiry-system` preview were removed. Production settings unchanged.
- Gates: typecheck ✓ · lint ✓ · test ✓ (269 passing)
- Milestone 5 is complete. Nothing is open.
