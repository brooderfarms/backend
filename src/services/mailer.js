const sleep = ms => new Promise(r => setTimeout(r, ms));
const MAX_RETRIES = 3;

async function sendWithRetry(sendFn, message, attempt = 1) {
  try {
    return await sendFn(message);
  } catch (err) {
    if (attempt >= MAX_RETRIES) throw err;
    const delay = Math.pow(2, attempt) * 1000;
    await sleep(delay);
    return sendWithRetry(sendFn, message, attempt + 1);
  }
}

function buildPlain(subject, body) {
  return `${subject}\n\n${body}`;
}

function buildHtml(subject, body) {
  return `<div><h2>${subject}</h2><div>${body}</div></div>`;
}

async function sendSendGrid(message) {
  const sg = require('@sendgrid/mail');
  sg.setApiKey(process.env.SENDGRID_API_KEY);
  return sg.send(message);
}

async function sendSES(message) {
  const { SESClient, SendEmailCommand } = require('@aws-sdk/client-ses');
  const client = new SESClient({ region: process.env.AWS_REGION });
  const params = {
    Destination: { ToAddresses: Array.isArray(message.to) ? message.to : [message.to] },
    Message: {
      Body: {
        Html: { Charset: 'UTF-8', Data: message.html || buildHtml(message.subject, message.text) },
        Text: { Charset: 'UTF-8', Data: message.text || buildPlain(message.subject, message.html) }
      },
      Subject: { Charset: 'UTF-8', Data: message.subject }
    },
    Source: message.from
  };
  const cmd = new SendEmailCommand(params);
  return client.send(cmd);
}

async function sendEmail({ to, subject, text, html }) {
  const from = process.env.EMAIL_FROM || process.env.SMTP_USER;
  const message = { to, subject, text, html, from };

  if (process.env.SENDGRID_API_KEY) {
    return sendWithRetry(sendSendGrid, message);
  } else if (process.env.USE_SES === 'true') {
    return sendWithRetry(sendSES, message);
  } else {
    // fallback to nodemailer SMTP if configured
    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    });
    return sendWithRetry(msg => transporter.sendMail({ from, to, subject, text, html }), message);
  }
}

// Convenience: send admin notification (ADMIN_EMAILS env var)
async function sendAdminNotification(subject, bodyText, bodyHtml) {
  const admins = (process.env.ADMIN_EMAILS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (admins.length === 0) {
    console.warn('No ADMIN_EMAILS configured; skipping admin notification');
    return;
  }
  const html = bodyHtml || `<pre>${bodyText}</pre>`;
  await sendEmail({ to: admins, subject, text: bodyText, html });
}

module.exports = { sendEmail, sendAdminNotification };