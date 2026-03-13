import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: parseInt(process.env.SMTP_PORT || "587", 10),
  secure: process.env.SMTP_SECURE === "true",
  auth: {
    user: process.env.SMTP_USER || process.env.SUPER_ADMIN_EMAIL,
    pass: process.env.SMTP_PASS || process.env.SUPER_ADMIN_KEY,
  },
  // Allow opting into accepting self-signed certificates in development.
  // Set SMTP_ALLOW_SELF_SIGNED=true in .env if your SMTP uses a self-signed cert.
  tls: {
    rejectUnauthorized: process.env.SMTP_ALLOW_SELF_SIGNED === "true" ? false : true,
  },
});

/** Email address to receive admin/user change notifications */
const NOTIFICATION_EMAIL = process.env.NOTIFICATION_EMAIL || process.env.SUPER_ADMIN_EMAIL;

function isEmailConfigured(): boolean {
  const user = process.env.SMTP_USER || process.env.SUPER_ADMIN_EMAIL;
  const pass = process.env.SMTP_PASS || process.env.SUPER_ADMIN_KEY;
  return Boolean(user && pass && NOTIFICATION_EMAIL);
}

/** Send notification email. Returns true if sent, false if config missing or failed. */
export async function sendEmailNotification(
  subject: string,
  html: string,
  text?: string
): Promise<boolean> {
  if (!NOTIFICATION_EMAIL) {
    console.warn("[Email] NOTIFICATION_EMAIL not set; skipping notification");
    return false;
  }

  const user = process.env.SMTP_USER || process.env.SUPER_ADMIN_EMAIL;
  const pass = process.env.SMTP_PASS || process.env.SUPER_ADMIN_KEY;
  if (!user || !pass) {
    console.warn("[Email] SMTP credentials not set; skipping notification");
    return false;
  }

  try {
    await transporter.sendMail({
      from: `"Tiles Visualizer" <${user}>`,
      to: NOTIFICATION_EMAIL,
      subject,
      text: text || html.replace(/<[^>]*>/g, ""),
      html,
    });
    return true;
  } catch (err) {
    console.error("[Email] failed:", err);
    return false;
  }
}

/** Notify superadmin about user creation. Blocking: user creation fails if this fails. */
export async function notifyUserCreated(data: {
  name: string;
  email: string;
  role: string;
  createdBy?: string;
}): Promise<boolean> {
  const subject = `[Tiles] New user created: ${data.email}`;
  const html = `
    <h3>New user created</h3>
    <p><strong>Name:</strong> ${data.name}</p>
    <p><strong>Email:</strong> ${data.email}</p>
    <p><strong>Role:</strong> ${data.role}</p>
    ${data.createdBy ? `<p><strong>Created by:</strong> ${data.createdBy}</p>` : ""}
    <p><em>Time: ${new Date().toISOString()}</em></p>
  `;
  return sendEmailNotification(subject, html);
}

/** Notify user status change (activated/deactivated) */
export async function notifyUserStatusChange(data: {
  name: string;
  email: string;
  isActive: boolean;
  changedBy?: string;
}): Promise<boolean> {
  const subject = `[Tiles] User ${data.isActive ? "activated" : "deactivated"}: ${data.email}`;
  const html = `
    <h3>User ${data.isActive ? "activated" : "deactivated"}</h3>
    <p><strong>Name:</strong> ${data.name}</p>
    <p><strong>Email:</strong> ${data.email}</p>
    <p><strong>Status:</strong> ${data.isActive ? "Active" : "Deactivated"}</p>
    ${data.changedBy ? `<p><strong>Changed by:</strong> ${data.changedBy}</p>` : ""}
    <p><em>Time: ${new Date().toISOString()}</em></p>
  `;
  return sendEmailNotification(subject, html);
}

/** Notify user deletion */
export async function notifyUserDeleted(data: {
  name: string;
  email: string;
  role: string;
  deletedBy?: string;
}): Promise<boolean> {
  const subject = `[Tiles] User deleted: ${data.email}`;
  const html = `
    <h3>User deleted</h3>
    <p><strong>Name:</strong> ${data.name}</p>
    <p><strong>Email:</strong> ${data.email}</p>
    <p><strong>Role:</strong> ${data.role}</p>
    ${data.deletedBy ? `<p><strong>Deleted by:</strong> ${data.deletedBy}</p>` : ""}
    <p><em>Time: ${new Date().toISOString()}</em></p>
  `;
  return sendEmailNotification(subject, html);
}

export { isEmailConfigured };
