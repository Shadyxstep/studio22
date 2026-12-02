import { expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import FaqsPage from "./faqs/page";
import ContactPage from "./contact/page";
import { loadEnquiryContent, loadFaqs, loadSite } from "@/lib/content/load";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

const site = loadSite();

test("faqs renders the accordion, or the contact-email empty state while faqs.json is empty", () => {
  render(<FaqsPage />);
  expect(screen.getByRole("heading", { name: "FAQs" })).toBeDefined();
  const faqs = loadFaqs();
  if (faqs.length === 0) {
    const link = screen.getByRole("link", { name: site.contact.email });
    expect(link.getAttribute("href")).toContain("mailto:");
  } else {
    for (const f of faqs) {
      expect(screen.getByText(f.question)).toBeDefined();
    }
  }
});

test("contact renders tel, the open enquiry form, the email as text, map address and review CTA from content", () => {
  const { container } = render(<ContactPage />);

  const tel = screen.getByRole("link", { name: site.contact.phone });
  expect(tel.getAttribute("href")).toBe(`tel:${site.contact.phone}`);

  const form = loadEnquiryContent().form;
  expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
  // The form is the point of the page: visible straight away, no toggle.
  expect(screen.queryByRole("button", { name: form.openLabel })).toBeNull();
  expect(screen.getByLabelText(form.nameLabel)).toBeDefined();
  expect(screen.getByRole("button", { name: form.submitLabel })).toBeDefined();
  expect(document.activeElement).toBe(document.body);
  expect(screen.getByText(site.contact.email).tagName).toBe("P");

  const map = screen.getByRole("link", { name: site.contact.address });
  expect(map.getAttribute("href")).toBe(site.links.map);

  const review = screen.getByRole("link", { name: site.reviewCta.label });
  expect(review.getAttribute("href")).toBe(site.reviewCta.href);
});
