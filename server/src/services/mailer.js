import nodemailer from 'nodemailer';

/** Returns a function that emails a sign-up code. Without SMTP it prints the code instead. */
export function createMailer({ smtpUrl, from }) {
  if (!smtpUrl) {
    return async ({ email, code }) => console.log(`[mail] No SMTP_URL set. Code for ${email}: ${code}`);
  }
  const transport = nodemailer.createTransport(smtpUrl);
  return ({ name, email, code }) =>
    transport.sendMail({
      from,
      to: email,
      subject: `${code} is your KitRoom code`,
      text: `Hello ${name},\n\nYour KitRoom code is ${code}. It works for 15 minutes.\n\nIf you did not sign up, you can ignore this email.`,
    });
}
