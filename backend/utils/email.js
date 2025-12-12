// backend/utils/email.js
require('dotenv').config();
const sgMail = require('@sendgrid/mail');
const nodemailer = require('nodemailer');

const FROM = process.env.EMAIL_FROM || 'Ooru Alert <no-reply@oorualert.example>';

/**
 * Send using SendGrid.
 */
async function sendWithSendGrid(to, subject, html, text) {
  if (!process.env.SENDGRID_API_KEY) {
    throw new Error('SENDGRID_API_KEY not configured');
  }
  sgMail.setApiKey(process.env.SENDGRID_API_KEY);
  const msg = {
    to,
    from: FROM,
    subject,
    text: text || undefined,
    html: html || undefined
  };
  // returns a promise
  return sgMail.send(msg);
}

/**
 * Send using SMTP via nodemailer.
 */
async function sendWithSMTP(to, subject, html, text) {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    throw new Error('SMTP config not set (SMTP_HOST/SMTP_USER/SMTP_PASS)');
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465, // true for 465
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });

  const info = await transporter.sendMail({
    from: FROM,
    to,
    subject,
    text: text || undefined,
    html: html || undefined
  });
  return info;
}

/**
 * Unified send: Try SendGrid if present, otherwise SMTP.
 */
async function sendEmail(to, subject, html, text) {
  if (!to) throw new Error('Recipient (to) not provided');
  if (process.env.SENDGRID_API_KEY) {
    return sendWithSendGrid(to, subject, html, text);
  }
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    return sendWithSMTP(to, subject, html, text);
  }
  throw new Error('No email provider configured. Set SENDGRID_API_KEY or SMTP_* env vars.');
}

/**
 * Escape HTML text to prevent injection in the email template.
 */
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Compose and send an acknowledgement email after complaint submission.
 * complaint: object (Mongoose doc or plain object) with id/_id, title, description, createdAt fields.
 */
async function sendAcknowledgementEmail(userEmail, complaint) {
  if (!userEmail) return Promise.resolve(); // nothing to do

  const complaintId = complaint._id || complaint.id || complaint.complaintId || 'N/A';
  const title = complaint.title || complaint.subject || 'Complaint';
  const createdAt = complaint.createdAt ? new Date(complaint.createdAt).toLocaleString() : new Date().toLocaleString();

  const subject = `Ooru Alert — We received your complaint (#${complaintId})`;
  const html = `
    <div style="font-family: Arial, sans-serif; color:#111; line-height:1.4;">
      <h2>We received your complaint</h2>
      <p>Hi,</p>
      <p>We have received your complaint titled <strong>${escapeHtml(title)}</strong> on <strong>${escapeHtml(createdAt)}</strong>.</p>
      <p>Your complaint ID: <strong>${escapeHtml(complaintId)}</strong>.</p>
      <h4>Complaint summary</h4>
      <p>${escapeHtml(complaint.description || 'No description provided.')}</p>
      <p style="font-size:0.9em; color:#666">If this wasn't submitted by you, reply to this email or contact support.</p>
      <p>— The Ooru Alert Team</p>
    </div>
  `;
  const text = `We received your complaint (${title}) on ${createdAt}. Complaint ID: ${complaintId}.`;

  return sendEmail(userEmail, subject, html, text);
}

module.exports = { sendEmail, sendAcknowledgementEmail };
