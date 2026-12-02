import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { loadEnquiryContent, loadPackages, loadSite } from "@/lib/content/load";
import { interestForPackage } from "@/lib/enquiry/interest";
import { buildMailto } from "@/lib/mailto";
import { ENQUIRY_SUBMITTED_EVENT, EnquiryForm } from "./EnquiryForm";

const { form } = loadEnquiryContent();
const site = loadSite();
const fallback = {
  email: site.contact.email,
  mailtoSubject: site.contact.mailtoSubject,
  whatsapp: site.links.whatsapp,
};

type W = Window & { dataLayer?: Record<string, unknown>[] };
let fetchMock: ReturnType<typeof vi.fn>;

function respond(status: number) {
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ ok: status === 200 }), { status }));
}

function fillAndSend() {
  fireEvent.change(screen.getByLabelText(form.nameLabel), { target: { value: "Áine O'Brien" } });
  fireEvent.change(screen.getByLabelText(form.emailLabel), { target: { value: "aine@example.com" } });
  const interest = screen.getByLabelText(form.interestLabel) as HTMLSelectElement;
  if (!interest.value) fireEvent.change(interest, { target: { value: "gym-trial" } });
  fireEvent.click(screen.getByRole("button", { name: form.submitLabel }));
}

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  (window as W).dataLayer = [];
});
afterEach(() => vi.unstubAllGlobals());

describe("EnquiryForm", () => {
  test("every label comes from content/enquiry.json", () => {
    render(<EnquiryForm content={form} source="visit" fallback={fallback} />);
    for (const label of [form.nameLabel, form.emailLabel, form.phoneLabel, form.interestLabel, form.messageLabel]) {
      expect(screen.getByLabelText(label)).toBeDefined();
    }
    for (const option of Object.values(form.interests)) expect(screen.getByRole("option", { name: option })).toBeDefined();
    expect(screen.getByText(form.privacyNote)).toBeDefined();
  });

  test("client validation: errors are linked to their fields and focus goes to the first one; nothing is sent", () => {
    render(<EnquiryForm content={form} source="visit" fallback={fallback} />);
    fireEvent.click(screen.getByRole("button", { name: form.submitLabel }));
    const name = screen.getByLabelText(form.nameLabel);
    expect(name.getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(name.getAttribute("aria-describedby")!)?.textContent).toBe(form.errors.name);
    expect(screen.getByText(form.errors.email)).toBeDefined();
    expect(screen.getByText(form.errors.interest)).toBeDefined();
    expect(document.activeElement).toBe(name);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("the interest starts unchosen and must be picked: nobody lands in 'Something else' by default", () => {
    render(<EnquiryForm content={form} source="contact" fallback={fallback} />);
    const interest = screen.getByLabelText(form.interestLabel) as HTMLSelectElement;
    expect(interest.value).toBe("");
    expect((screen.getByRole("option", { name: form.interestPlaceholder }) as HTMLOptionElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(form.nameLabel), { target: { value: "Áine O'Brien" } });
    fireEvent.change(screen.getByLabelText(form.emailLabel), { target: { value: "aine@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: form.submitLabel }));
    expect(interest.getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(interest.getAttribute("aria-describedby")!)?.textContent).toBe(form.errors.interest);
    expect(document.activeElement).toBe(interest);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("success: posts the enquiry, shows and focuses the thank-you, tracks without personal data", async () => {
    respond(200);
    render(
      <EnquiryForm content={form} source="signup-flow" interest="golf" packageId="trackman-unlimited" fallback={fallback} />,
    );
    fillAndSend();
    expect(await screen.findByText(form.success.heading)).toBeDefined();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/enquiry");
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({
      name: "Áine O'Brien",
      email: "aine@example.com",
      interest: "golf",
      source: "signup-flow",
      packageId: "trackman-unlimited",
      company: "",
    });
    expect(typeof body.t).toBe("number");
    expect(document.activeElement).toBe(screen.getByRole("status"));
    expect((window as W).dataLayer).toEqual([{ event: ENQUIRY_SUBMITTED_EVENT, interest: "golf", source: "signup-flow" }]);
  });

  test("shows the sending label and blocks double submits while in flight", async () => {
    let resolve!: (r: Response) => void;
    fetchMock.mockReturnValueOnce(new Promise<Response>((r) => (resolve = r)));
    render(<EnquiryForm content={form} source="visit" fallback={fallback} />);
    fillAndSend();
    const sending = await screen.findByRole("button", { name: form.submittingLabel });
    expect((sending as HTMLButtonElement).disabled).toBe(true);
    fireEvent.submit(sending.closest("form")!);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    resolve(new Response("{}", { status: 200 }));
    await screen.findByText(form.success.heading);
  });

  test.each([
    ["not configured (501)", () => respond(501), form.failure.body],
    ["server error (500)", () => respond(500), form.failure.body],
    ["network failure", () => fetchMock.mockRejectedValueOnce(new TypeError("offline")), form.failure.body],
    ["rate limited (429)", () => respond(429), form.failure.rateLimited],
  ])("%s → error state with the email and WhatsApp links", async (_label, arrange, message) => {
    arrange();
    render(<EnquiryForm content={form} source="contact" fallback={fallback} />);
    fillAndSend();
    expect(await screen.findByRole("alert")).toBeDefined();
    expect(screen.getByText(message)).toBeDefined();
    expect(screen.getByRole("link", { name: site.contact.email }).getAttribute("href")).toBe(
      buildMailto(site.contact.email, site.contact.mailtoSubject),
    );
    expect(screen.getByRole("link", { name: form.failure.whatsappLabel }).getAttribute("href")).toBe(site.links.whatsapp);
    expect((window as W).dataLayer).toEqual([]);
    await waitFor(() => expect(screen.getByRole("button", { name: form.submitLabel })).toBeDefined());
  });
});

describe("interestForPackage", () => {
  test.each([
    ["strength-trial", "gym-trial"],
    ["reformer-intro-5", "reformer-intro"],
    ["reformer-10", "reformer-intro"],
    ["trackman-unlimited", "golf"],
    ["online-coaching", "golf"],
    ["complete-studio", "membership"],
    ["pilates-membership", "membership"],
  ])("%s → %s", (id, interest) => {
    expect(interestForPackage(loadPackages().find((p) => p.id === id)!)).toBe(interest);
  });
});
