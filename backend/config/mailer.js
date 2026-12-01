let nodemailer = null;
try {
  nodemailer = require('nodemailer');
} catch {
  nodemailer = null;
}

const getTransporter = () => {
  if (!nodemailer) return null;
  const user = (process.env.EMAIL_USER || process.env.SMTP_USER || '').trim();
  const pass = (process.env.EMAIL_PASS || process.env.SMTP_PASS || '').replace(/\s+/g, '');

  if (!user || !pass) return null;

  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user,
      pass
    }
  });
};

const sendOtpEmail = async (email, otp, purpose = 'Account Verification') => {
  const transporter = getTransporter();
  const senderEmail = (process.env.EMAIL_USER || process.env.SMTP_USER || 'no-reply@hireshield.ai').trim();

  if (!transporter) {
    console.log(`[DEV MODE] SMTP not configured. OTP for ${email}: ${otp}`);
    return {
      sent: false,
      devOtp: process.env.NODE_ENV === 'production' ? undefined : otp,
      reason: 'SMTP credentials not configured. OTP logged to console in development mode.'
    };
  }

  try {
    await transporter.sendMail({
      from: `"HireShield Security" <${senderEmail}>`,
      to: email,
      subject: `[HireShield] ${otp} is your ${purpose} code`,
      html: `
        <div style="margin: 0; padding: 32px 16px; background-color: #060b14; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width: 540px; margin: 0 auto; background-color: #0c1625; border: 1px solid #1e2d44; border-radius: 14px; overflow: hidden;">
            <tr>
              <td style="height: 4px; background: linear-gradient(90deg, #10b981 0%, #38bdf8 100%);"></td>
            </tr>
            <tr>
              <td style="padding: 28px 28px 24px;">
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin-bottom: 24px;">
                  <tr>
                    <td style="width: 40px; height: 40px; background-color: #10b981; border-radius: 10px; text-align: center; vertical-align: middle; font-weight: 900; font-size: 16px; color: #042f24; letter-spacing: 0.5px;">
                      HS
                    </td>
                    <td style="padding-left: 12px; vertical-align: middle;">
                      <div style="font-size: 18px; font-weight: 800; color: #f8fafc; line-height: 1.2;">HireShield</div>
                      <div style="font-size: 11px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 1px;">AI Recruitment Security</div>
                    </td>
                  </tr>
                </table>

                <h2 style="margin: 0 0 10px; font-size: 20px; font-weight: 700; color: #f8fafc;">${purpose}</h2>
                <p style="margin: 0 0 22px; font-size: 14px; line-height: 1.6; color: #cbd5e1;">
                  Enter the 6-digit verification code below to verify your email address and activate your <strong style="color: #f8fafc;">HireShield</strong> account.
                </p>

                <div style="background-color: #111c2e; border: 1px solid #1e3a5f; border-radius: 10px; padding: 22px 16px; text-align: center; margin: 0 0 22px;">
                  <div style="font-size: 11px; font-weight: 700; color: #38bdf8; text-transform: uppercase; letter-spacing: 1.5px; margin-bottom: 8px;">Verification Code</div>
                  <div style="font-family: 'Courier New', Courier, monospace; font-size: 34px; font-weight: 900; letter-spacing: 8px; color: #10b981; line-height: 1;">${otp}</div>
                  <div style="margin-top: 10px; font-size: 12px; color: #94a3b8;">Expires in <strong style="color: #e2e8f0;">10 minutes</strong></div>
                </div>

                <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color: #0f172a; border-left: 3px solid #f59e0b; border-radius: 6px;">
                  <tr>
                    <td style="padding: 12px 14px; font-size: 12px; line-height: 1.5; color: #94a3b8;">
                      <strong style="color: #fbbf24;">Security Tip:</strong> Never share this code with anyone. HireShield staff will never ask for your verification code.
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding: 16px 28px; background-color: #080f1a; border-top: 1px solid #1e2d44; font-size: 11px; color: #64748b; text-align: center;">
                If you did not request this code, you can safely ignore this email. &copy; ${new Date().getFullYear()} HireShield AI
              </td>
            </tr>
          </table>
        </div>
      `
    });
    console.log(`[EMAIL SENT] OTP successfully dispatched to ${email}`);
    return { sent: true };
  } catch (mailErr) {
    console.error(`[EMAIL FAILED] Failed to send email to ${email}:`, mailErr.message);
    return {
      sent: false,
      devOtp: process.env.NODE_ENV === 'production' ? undefined : otp,
      reason: `Email delivery failed: ${mailErr.message}`
    };
  }
};

module.exports = {
  sendOtpEmail
};
