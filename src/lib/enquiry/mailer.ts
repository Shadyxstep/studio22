/*
 * Email sending (PLAN §3, §5). Callers depend on Mailer; tests use
 * FakeMailer, production uses ResendMailer (Resend's HTTP API over fetch,
 * no SDK). A second implementation (e.g. Gmail send-as) can slot in later.
 */
export type OutgoingEmail = {
  to: string[];
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
  headers?: Record<string, string>;
};

export interface Mailer {
  send(email: OutgoingEmail): Promise<void>;
}

export class MailerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MailerError";
  }
}

/** Records every send; `failWhen` makes matching sends throw. */
export class FakeMailer implements Mailer {
  sent: OutgoingEmail[] = [];
  constructor(private failWhen: (email: OutgoingEmail) => boolean = () => false) {}

  async send(email: OutgoingEmail) {
    if (this.failWhen(email)) throw new MailerError("fake send failure");
    this.sent.push(email);
  }
}

export const RESEND_ENDPOINT = "https://api.resend.com/emails";

export class ResendMailer implements Mailer {
  constructor(
    private apiKey: string,
    private from: string,
    private fetchImpl: typeof fetch = fetch,
  ) {}

  async send(email: OutgoingEmail) {
    const res = await this.fetchImpl(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: this.from,
        to: email.to,
        subject: email.subject,
        text: email.text,
        html: email.html,
        ...(email.replyTo ? { reply_to: email.replyTo } : {}),
        ...(email.headers ? { headers: email.headers } : {}),
      }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new MailerError(`Resend ${res.status}: ${detail.slice(0, 200)}`);
    }
  }
}
