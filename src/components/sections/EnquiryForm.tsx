"use client";

import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import {
  type EnquiryContent,
  type EnquirySource,
  INTERESTS,
  type Interest,
} from "@/lib/content/schema";
import { buildMailto } from "@/lib/mailto";

/*
 * PLAN §6 enquiry form. Posts JSON to /api/enquiry; every label and message
 * comes from content/enquiry.json. Colours are the six tokens only, so the
 * form follows whatever palette its section sets (dark pages, light theme,
 * the light homepage Visit section).
 */
export const ENQUIRY_SUBMITTED_EVENT = "enquiry_submitted";

type Props = {
  content: EnquiryContent["form"];
  source: EnquirySource;
  interest?: Interest;
  packageId?: string;
  /** Shown in the error state so a failed send never strands the visitor. */
  fallback: { email: string; mailtoSubject: string; whatsapp: string };
  /** Focus the name field on mount (when opened from a button). */
  autoFocus?: boolean;
};

type Status = "idle" | "submitting" | "success" | "failed" | "rate-limited";
type CheckedField = "name" | "email" | "interest" | "message";

const MESSAGE_MAX = 1000;
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type DataLayerWindow = Window & { dataLayer?: Record<string, unknown>[] };

export function EnquiryForm({ content, source, interest, packageId, fallback, autoFocus }: Props) {
  const id = useId();
  const openedAt = useRef<number | null>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const interestRef = useRef<HTMLSelectElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const [values, setValues] = useState({
    name: "",
    email: "",
    phone: "",
    // No default: the visitor chooses, so nobody lands in "Something else" by accident.
    interest: interest ?? ("" as Interest | ""),
    message: "",
    company: "",
  });
  const [errors, setErrors] = useState<Partial<Record<CheckedField, string>>>({});
  const [status, setStatus] = useState<Status>("idle");

  useEffect(() => {
    openedAt.current = Date.now();
    if (autoFocus) nameRef.current?.focus();
  }, [autoFocus]);

  useEffect(() => {
    if (status === "success") successRef.current?.focus();
  }, [status]);

  const set = (key: keyof typeof values) => (value: string) => setValues((v) => ({ ...v, [key]: value }));

  function validate() {
    const found: Partial<Record<CheckedField, string>> = {};
    if (!values.name.trim()) found.name = content.errors.name;
    if (!EMAIL_SHAPE.test(values.email.trim())) found.email = content.errors.email;
    if (!values.interest) found.interest = content.errors.interest;
    if (values.message.length > MESSAGE_MAX) found.message = content.errors.message;
    return found;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (status === "submitting") return;
    const found = validate();
    setErrors(found);
    const first = (["name", "email", "interest", "message"] as const).find((f) => found[f]);
    if (first) {
      ({ name: nameRef, email: emailRef, interest: interestRef, message: messageRef })[first].current?.focus();
      return;
    }
    setStatus("submitting");
    try {
      const res = await fetch("/api/enquiry", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...values,
          source,
          packageId,
          t: Date.now() - (openedAt.current ?? 0),
        }),
      });
      if (res.ok) {
        const w = window as DataLayerWindow;
        w.dataLayer = w.dataLayer ?? [];
        // No personal data in analytics (PLAN §9).
        w.dataLayer.push({ event: ENQUIRY_SUBMITTED_EVENT, interest: values.interest, source });
        setStatus("success");
      } else {
        setStatus(res.status === 429 ? "rate-limited" : "failed");
      }
    } catch {
      setStatus("failed");
    }
  }

  if (status === "success") {
    return (
      <div ref={successRef} tabIndex={-1} role="status" className="flex flex-col gap-2 outline-none">
        <p className="text-lg text-bone">{content.success.heading}</p>
        <p className="text-sm leading-7 text-mid">{content.success.body}</p>
      </div>
    );
  }

  const inputCls =
    "w-full rounded-[10px] border border-line bg-slate px-4 py-3 text-base text-bone outline-none transition-colors duration-300 focus:border-sage aria-[invalid=true]:border-sage";
  const labelCls = "text-[11px] font-medium uppercase tracking-[0.2em] text-mid";
  const errorCls = "text-sm text-sage";
  const fieldId = (f: string) => `${id}-${f}`;
  const describe = (f: CheckedField) => (errors[f] ? `${fieldId(f)}-error` : undefined);

  const failed = status === "failed" || status === "rate-limited";

  return (
    <form noValidate onSubmit={onSubmit} className="relative grid gap-5 sm:grid-cols-2">
      <div className="flex flex-col gap-2">
        <label htmlFor={fieldId("name")} className={labelCls}>
          {content.nameLabel}
        </label>
        <input
          ref={nameRef}
          id={fieldId("name")}
          name="name"
          autoComplete="name"
          maxLength={80}
          value={values.name}
          onChange={(e) => set("name")(e.target.value)}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={describe("name")}
          className={inputCls}
        />
        {errors.name && (
          <p id={`${fieldId("name")}-error`} className={errorCls}>
            {errors.name}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor={fieldId("email")} className={labelCls}>
          {content.emailLabel}
        </label>
        <input
          ref={emailRef}
          id={fieldId("email")}
          name="email"
          type="email"
          autoComplete="email"
          value={values.email}
          onChange={(e) => set("email")(e.target.value)}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={describe("email")}
          className={inputCls}
        />
        {errors.email && (
          <p id={`${fieldId("email")}-error`} className={errorCls}>
            {errors.email}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor={fieldId("phone")} className={labelCls}>
          {content.phoneLabel}
        </label>
        <input
          id={fieldId("phone")}
          name="phone"
          type="tel"
          autoComplete="tel"
          maxLength={40}
          value={values.phone}
          onChange={(e) => set("phone")(e.target.value)}
          className={inputCls}
        />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor={fieldId("interest")} className={labelCls}>
          {content.interestLabel}
        </label>
        <select
          ref={interestRef}
          id={fieldId("interest")}
          name="interest"
          required
          value={values.interest}
          onChange={(e) => set("interest")(e.target.value)}
          aria-invalid={errors.interest ? true : undefined}
          aria-describedby={describe("interest")}
          className={inputCls}
        >
          <option value="" disabled>
            {content.interestPlaceholder}
          </option>
          {INTERESTS.map((i) => (
            <option key={i} value={i}>
              {content.interests[i]}
            </option>
          ))}
        </select>
        {errors.interest && (
          <p id={`${fieldId("interest")}-error`} className={errorCls}>
            {errors.interest}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:col-span-2">
        <label htmlFor={fieldId("message")} className={labelCls}>
          {content.messageLabel}
        </label>
        <textarea
          ref={messageRef}
          id={fieldId("message")}
          name="message"
          rows={4}
          value={values.message}
          onChange={(e) => set("message")(e.target.value)}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={describe("message")}
          className={`${inputCls} resize-y`}
        />
        {errors.message && (
          <p id={`${fieldId("message")}-error`} className={errorCls}>
            {errors.message}
          </p>
        )}
      </div>

      {/* Honeypot: off-screen and skipped by keyboard and screen readers; only bots fill it. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <input
          tabIndex={-1}
          name="company"
          autoComplete="off"
          value={values.company}
          onChange={(e) => set("company")(e.target.value)}
        />
      </div>

      <div className="flex flex-col items-start gap-3 sm:col-span-2">
        <button
          type="submit"
          disabled={status === "submitting"}
          className="inline-flex items-center justify-center rounded-full border border-sage bg-sage px-7 py-3.5 text-sm tracking-[0.04em] text-ink transition-colors duration-300 hover:bg-sage/85 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage disabled:opacity-60"
        >
          {status === "submitting" ? content.submittingLabel : content.submitLabel}
        </button>
        <p className="text-xs leading-6 text-mid">{content.privacyNote}</p>
      </div>

      {failed && (
        <div role="alert" className="flex flex-col gap-2 sm:col-span-2">
          <p className="text-bone">{content.failure.heading}</p>
          <p className="text-sm leading-7 text-mid">
            {status === "rate-limited" ? content.failure.rateLimited : content.failure.body}
          </p>
          <div className="flex flex-wrap gap-x-6 text-sm">
            <a href={buildMailto(fallback.email, fallback.mailtoSubject)} className="text-bone underline">
              {fallback.email}
            </a>
            <a href={fallback.whatsapp} className="text-bone underline">
              {content.failure.whatsappLabel}
            </a>
          </div>
        </div>
      )}
    </form>
  );
}
