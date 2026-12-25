import nodemailer from 'nodemailer';
import { LEGAL_DETAILS } from '@/lib/legal/site';

// Configure transport using environment variables, or fallback to Ethereal/test config
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.ethereal.email',
  port: parseInt(process.env.SMTP_PORT || '587'),
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

/** False when no SMTP server is configured, so the screen can show a link instead of promising an email. */
export function isEmailConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

export async function sendEmail({
  to,
  subject,
  html,
}: {
  to: string;
  subject: string;
  html: string;
}) {
  try {
    const info = await transporter.sendMail({
      // Fallback only; set SMTP_FROM to an address the SMTP account is allowed to send as.
      from: process.env.SMTP_FROM || `"CafeOS Support" <${LEGAL_DETAILS.supportEmail ?? "no-reply@localhost"}>`,
      to,
      subject,
      html,
    });
    console.log(`Email sent: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (error: any) {
    console.error("Error sending email:", error);
    return { success: false, error: error.message };
  }
}

// Escapes user-controlled values before they're interpolated into HTML email bodies — tenant
// names, emails, and passwords can legally contain `&`, `<`, `>`, quotes, etc., which would
// otherwise render wrong (or worse) in an HTML client.
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Shared frame for the onboarding emails below (approval, rejection, set-password links).
function onboardingFrame(title: string, color: string, body: string): string {
  return `
      <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eaeaea; border-radius: 10px;">
        <h2 style="color: ${color};">${title}</h2>
        ${body}
        <br />
        <p style="color: #6B7280; font-size: 12px;">CafeOS Support · ${escapeHtml(LEGAL_DETAILS.supportEmail ?? "")}</p>
      </div>
    `;
}

function linkButton(href: string, label: string): string {
  const e = escapeHtml;
  return `<p style="margin: 24px 0;"><a href="${e(href)}" style="background: #CF4520; color: #fff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold;">${e(label)}</a></p>
        <p style="font-size: 12px; color: #6B7280;">If the button doesn't work, copy this link into your browser:<br />${e(href)}</p>`;
}

// Templates
export const EmailTemplates = {
  // Onboarding (docs/ONBOARDING.md). All interpolated values are HTML-escaped.
  TenantApproved: (name: string, tenantName: string, loginUrl: string, planLine: string) => {
    const e = escapeHtml;
    return onboardingFrame("Your cafe is approved 🎉", "#15803D", `
        <p>Hi ${e(name)},</p>
        <p><strong>${e(tenantName)}</strong> is now live on CafeOS. Sign in with the email and password you chose when you registered.</p>
        <p>${e(planLine)}</p>
        ${linkButton(loginUrl, "Sign in to CafeOS")}
        <p>After signing in, the setup checklist on your dashboard walks you through your menu, tables, staff and website.</p>`);
  },
  TenantRejected: (name: string, tenantName: string, reason: string) => {
    const e = escapeHtml;
    return onboardingFrame("About your CafeOS registration", "#B91C1C", `
        <p>Hi ${e(name)},</p>
        <p>We couldn't approve <strong>${e(tenantName)}</strong> yet. The reason:</p>
        <p style="background: #FEF2F2; border: 1px solid #FECACA; border-radius: 8px; padding: 16px; font-size: 14px;">${e(reason)}</p>
        <p>Reply to this email or write to ${e(LEGAL_DETAILS.supportEmail ?? "support")} and we'll help you sort it out.</p>`);
  },
  // A "set your password" link (lib/auth/passwordLink.ts): for a new owner the superadmin added,
  // invited staff, and password resets. Never contains a password.
  PasswordLink: (args: { name: string; tenantName: string; url: string; purpose: "invite" | "reset"; expiresText: string; invitedBy?: string | null }) => {
    const e = escapeHtml;
    const invite = args.purpose === "invite";
    return onboardingFrame(invite ? "You're invited to CafeOS" : "Set a new password", "#CF4520", `
        <p>Hi ${e(args.name)},</p>
        <p>${invite
          ? `${args.invitedBy ? `${e(args.invitedBy)} added you` : "You've been added"} to <strong>${e(args.tenantName)}</strong> on CafeOS. Choose your password to sign in.`
          : `Use this link to choose a new password for your <strong>${e(args.tenantName)}</strong> CafeOS account.`}</p>
        ${linkButton(args.url, invite ? "Choose my password" : "Set a new password")}
        <p>The link works once and expires ${e(args.expiresText)}. If you didn't expect this email, you can ignore it.</p>`);
  },
  InvoicePaid: (name: string, invoiceNumber: string, amount: number) => `
    <div style="font-family: sans-serif; max-w: 600px; margin: auto; padding: 20px; border: 1px solid #eaeaea; border-radius: 10px;">
      <h2 style="color: #CF4520;">Payment Received!</h2>
      <p>Hi ${escapeHtml(name)},</p>
      <p>We've successfully received your payment of <strong>₹${amount.toFixed(2)}</strong> for invoice <strong>#${escapeHtml(invoiceNumber)}</strong>.</p>
      <p>Your subscription is active and your account is in good standing.</p>
      <p>Thank you for your business!</p>
      <br />
      <p style="color: #6B7280; font-size: 12px;">CafeOS Support</p>
    </div>
  `,
  SubscriptionExpiring: (name: string, daysLeft: number) => `
    <div style="font-family: sans-serif; max-w: 600px; margin: auto; padding: 20px; border: 1px solid #eaeaea; border-radius: 10px;">
      <h2 style="color: #F59E0B;">Subscription Expiring Soon</h2>
      <p>Hi ${escapeHtml(name)},</p>
      <p>Your SaaS subscription is expiring in <strong>${daysLeft} days</strong>.</p>
      <p>Please log in to your dashboard to renew your plan and avoid any service interruptions.</p>
      <br />
      <p style="color: #6B7280; font-size: 12px;">CafeOS Support</p>
    </div>
  `,
  PaymentFailed: (name: string, invoiceNumber: string, attempts: number) => `
    <div style="font-family: sans-serif; max-w: 600px; margin: auto; padding: 20px; border: 1px solid #eaeaea; border-radius: 10px;">
      <h2 style="color: #EF4444;">Payment Action Required</h2>
      <p>Hi ${escapeHtml(name)},</p>
      <p>We were unable to process your payment for invoice <strong>#${escapeHtml(invoiceNumber)}</strong> (Attempt ${attempts} of 3).</p>
      <p>Please update your payment method immediately. If payment is not received, your services may be suspended.</p>
      <br />
      <p style="color: #6B7280; font-size: 12px;">CafeOS Support</p>
    </div>
  `,
  CustomerPasswordReset: (name: string, code: string) => `
    <div style="font-family: sans-serif; max-w: 600px; margin: auto; padding: 20px; border: 1px solid #eaeaea; border-radius: 10px;">
      <h2 style="color: #CF4520;">Reset Your Password</h2>
      <p>Hi ${escapeHtml(name)},</p>
      <p>Use this code in the CafeOS app to reset your password. It expires in 1 hour.</p>
      <p style="font-size: 28px; font-weight: bold; letter-spacing: 4px; text-align: center; margin: 24px 0;">${escapeHtml(code)}</p>
      <p>If you didn't request this, you can safely ignore this email.</p>
      <br />
      <p style="color: #6B7280; font-size: 12px;">CafeOS Support</p>
    </div>
  `,
  // Sent to a newly created tenant's owner right after the superadmin provisions the account.
  // Contains the login URL plus the credentials the superadmin set — this is the "Owner Receives
  // Login" step of the provisioning workflow. Deliberately includes the plaintext password because
  // the owner never had one before this email (there is no out-of-band sharing in the product).
  // All interpolated values are HTML-escaped (see escapeHtml above).
  OwnerWelcome: (name: string, tenantName: string, email: string, password: string, loginUrl: string) => {
    const e = escapeHtml;
    return `
      <div style="font-family: sans-serif; max-w: 600px; margin: auto; padding: 20px; border: 1px solid #eaeaea; border-radius: 10px;">
        <h2 style="color: #CF4520;">Welcome to CafeOS! 🎉</h2>
        <p>Hi ${e(name)},</p>
        <p>Your cafe <strong>${e(tenantName)}</strong> has been set up and is ready to go. Here are your
        login credentials:</p>
        <p style="background: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 8px; padding: 16px; font-size: 14px;">
          <strong>Login URL:</strong> <a href="${e(loginUrl)}">${e(loginUrl)}</a><br />
          <strong>Email:</strong> ${e(email)}<br />
          <strong>Password:</strong> ${e(password)}
        </p>
        <p>For security, please change your password after your first login.</p>
        <p>Thank you for choosing CafeOS!</p>
        <br />
        <p style="color: #6B7280; font-size: 12px;">CafeOS Support</p>
      </div>
    `;
  },
  // B6: sent to every superadmin when a self-serve signup lands as a PENDING tenant, so new
  // signups don't sit unapproved with no one looking. All interpolated values are HTML-escaped.
  TenantPendingApproval: (tenantName: string, ownerName: string, ownerEmail: string, reviewUrl: string) => {
    const e = escapeHtml;
    return `
      <div style="font-family: sans-serif; max-w: 600px; margin: auto; padding: 20px; border: 1px solid #eaeaea; border-radius: 10px;">
        <h2 style="color: #F59E0B;">New signup awaiting approval</h2>
        <p><strong>${e(tenantName)}</strong> just registered and is waiting for approval.</p>
        <p style="background: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 8px; padding: 16px; font-size: 14px;">
          <strong>Owner:</strong> ${e(ownerName)}<br />
          <strong>Email:</strong> ${e(ownerEmail)}
        </p>
        <p><a href="${e(reviewUrl)}">Review pending tenants</a></p>
        <br />
        <p style="color: #6B7280; font-size: 12px;">CafeOS Platform</p>
      </div>
    `;
  },
};
