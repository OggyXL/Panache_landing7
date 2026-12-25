import nodemailer from "nodemailer";

/** Sends plain-text mail, or prints it when no mail server is set up. */
export async function sendMail(to: string, subject: string, text: string) {
  const url = process.env.SMTP_URL;
  if (!url) {
    console.log(`\n[mail] SMTP_URL is not set, so this was not sent.\nTo: ${to}\nSubject: ${subject}\n${text}\n`);
    return;
  }
  await nodemailer.createTransport(url).sendMail({ from: process.env.MAIL_FROM ?? "WearWise <no-reply@localhost>", to, subject, text });
}
