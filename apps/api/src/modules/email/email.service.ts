import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Resend } from "resend";

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly resend: Resend | null;
  private readonly from: string;

  constructor(private readonly config: ConfigService) {
    const apiKey = this.config.get<string>("RESEND_API_KEY");
    this.resend = apiKey ? new Resend(apiKey) : null;
    this.from = this.config.get<string>("EMAIL_FROM") ?? "noreply@finditm.com";
  }

  async send(input: SendEmailInput): Promise<void> {
    if (!this.resend) {
      this.logger.warn(`[DEV EMAIL] To: ${input.to} | Subject: ${input.subject}`);
      this.logger.warn(`[DEV EMAIL BODY] ${input.text ?? input.html}`);
      return;
    }

    const { error } = await this.resend.emails.send({
      from: this.from,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
    });

    if (error) {
      this.logger.error(`Failed to send email to ${input.to}: ${error.message}`);
      throw new Error(`Email delivery failed: ${error.message}`);
    }
  }

  async sendOtpCode(email: string, code: string): Promise<void> {
    await this.send({
      to: email,
      subject: "Your FindIt MM verification code",
      html: `<p>Your verification code is: <strong>${code}</strong></p><p>This code will expire in 10 minutes.</p>`,
      text: `Your FindIt MM verification code is: ${code}. This code will expire in 10 minutes.`,
    });
  }
}
