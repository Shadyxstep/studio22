"use client";

import { type ComponentProps, useId, useState } from "react";
import { EnquiryForm } from "./EnquiryForm";

/*
 * A button that opens the enquiry form inline (PLAN §6: "opens the form").
 * Replaces the old mailto email link on the homepage Visit section and the
 * contact page. Data attributes pass through for CTA tracking.
 */
type Props = Omit<ComponentProps<typeof EnquiryForm>, "autoFocus"> & {
  buttonClassName: string;
  panelClassName?: string;
  buttonAttrs?: Record<`data-${string}`, string>;
};

export function EnquiryDisclosure({ buttonClassName, panelClassName, buttonAttrs, ...form }: Props) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className={buttonClassName}
        {...buttonAttrs}
      >
        {open ? form.content.closeLabel : form.content.openLabel}
      </button>
      <div id={panelId} hidden={!open} className={panelClassName}>
        {open && <EnquiryForm {...form} autoFocus />}
      </div>
    </>
  );
}
