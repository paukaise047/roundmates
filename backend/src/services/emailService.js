import nodemailer from "nodemailer";
import { GMAIL_USER, GMAIL_APP_PASSWORD, FRONTEND_URL } from "../config.js";

// nodemailer.createTransport() sets up the connection to Gmail's SMTP server.
// 'service: gmail' is a shorthand — nodemailer knows Gmail's host and port.
// 'auth' uses the Gmail address and the App Password (not the normal Gmail password).
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: GMAIL_USER,
    pass: GMAIL_APP_PASSWORD,
  },
});

// Sends an email to all remaining participants of a game when someone drops out
// less than 60 minutes before the start.
//
// game        — the GameSession document (needs .scheduledAt and ._id)
// dropoutUser — the User document of the person who left (needs .firstName, .lastName)
// recipients  — array of User documents for everyone still in the game (needs .email, .firstName)
// bringsSet   — true if the dropout was responsible for bringing the roundnet set
export async function sendDropoutNotification(
  game,
  dropoutUser,
  recipients,
  bringsSet,
) {
  // Format the start time in a readable English format: "Jun 24, 2026, 6:00 PM"
  const startTime = new Date(game.scheduledAt).toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  // Send one email per recipient. Promise.all() fires all sends in parallel
  // instead of waiting for each one to finish before starting the next.
  await Promise.all(
    recipients.map((recipient) => {
      // HTML template for the email. Email clients require all CSS to be written
      // inline (style="...") — external stylesheets and <style> tags in <head>
      // are stripped by most clients (Gmail, Outlook, Apple Mail).
      const html = `
        <div style="background-color:#F8FAF9;padding:40px 16px;font-family:'Inter',Arial,sans-serif;">
          <div style="max-width:620px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 1px 2px rgba(0,0,0,0.04),0 6px 16px rgba(0,0,0,0.06);">

            <!-- Header -->
            <div style="background-color:#1d4436;padding:24px 32px;">
              <p style="margin:0;font-size:18px;font-weight:700;color:#ffffff;letter-spacing:-0.2px;">roundmates</p>
            </div>

            <!-- Body -->
            <div style="padding:28px 32px;">
              <p style="margin:0 0 20px;font-size:15px;color:#1a201d;">Hi ${recipient.firstName},</p>

              <p style="margin:0 0 16px;font-size:15px;color:#1a201d;line-height:1.6;">
                <strong>${dropoutUser.firstName} ${dropoutUser.lastName}</strong> just dropped out.
                The game at <strong>${startTime}</strong> now has an open spot.
              </p>

              ${
                bringsSet
                  ? `
              <!-- Shown only when the dropout was bringing the set -->
              <div style="background-color:#e8f2ee;border-left:3px solid #d14343;border-radius:6px;padding:14px 18px;margin:20px 0;">
                <p style="margin:0;font-size:14px;color:#1a201d;">
                  Nobody is bringing the net anymore. Maybe someone who joins will have one. Otherwise invite a friend with a net to join the game on roundmates while it's still open.
                </p>
              </div>`
                  : ""
              }

              <p style="margin:16px 0 0;font-size:15px;color:#5b6b64;line-height:1.6;">
                See if anyone from your crew can fill in.
              </p>
            </div>

            <!-- Footer -->
            <div style="padding:16px 32px;border-top:1px solid #e2e8e4;">
              <p style="margin:0;font-size:12px;color:#5b6b64;">roundmates · automated notification</p>
            </div>

          </div>
        </div>
      `;

      const mailOptions = {
        from: `roundmates <${GMAIL_USER}>`,
        to: recipient.email,
        subject: `Someone dropped out – ${startTime}`,
        // 'text' is the plain-text fallback for email clients that block HTML.
        text:
          `Hi ${recipient.firstName},\n\n` +
          `${dropoutUser.firstName} ${dropoutUser.lastName} just dropped out. The game at ${startTime} now has an open spot.\n\n` +
          (bringsSet
            ? `Nobody is bringing the net anymore. Maybe someone who joins will have one — otherwise invite a friend with a net to join the game on roundmates while it's still open.\n\n`
            : "") +
          `roundmates`,
        html,
      };

      return transporter.sendMail(mailOptions);
    }),
  );
}

// Sends an email to a user when someone sends them a friend request. The email
// has a button linking to the friends page, where the request can be accepted.
//
// recipient — the User who received the request (needs .email, .firstName)
// requester — the User who sent the request (needs .firstName, .lastName)
export async function sendFriendRequestNotification(recipient, requester) {
  // Where the "View request" button sends the user. The friends page loads the
  // incoming requests on its own when it opens, so no extra anchor is needed.
  const friendsUrl = `${FRONTEND_URL}/friends`;

  // Inline CSS only — email clients strip <style> tags and external stylesheets.
  const html = `
    <div style="background-color:#F8FAF9;padding:40px 16px;font-family:'Inter',Arial,sans-serif;">
      <div style="max-width:620px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 1px 2px rgba(0,0,0,0.04),0 6px 16px rgba(0,0,0,0.06);">

        <!-- Header -->
        <div style="background-color:#1d4436;padding:24px 32px;">
          <p style="margin:0;font-size:18px;font-weight:700;color:#ffffff;letter-spacing:-0.2px;">roundmates</p>
        </div>

        <!-- Body -->
        <div style="padding:28px 32px;">
          <p style="margin:0 0 20px;font-size:15px;color:#1a201d;">Hi ${recipient.firstName},</p>

          <p style="margin:0 0 24px;font-size:15px;color:#1a201d;line-height:1.6;">
            <strong>${requester.firstName} ${requester.lastName}</strong> sent you a friend request on roundmates.
          </p>

          <!-- Call-to-action button. We style an <a> as a button because many
               email clients do not support <button>. -->
          <a href="${friendsUrl}" style="display:inline-block;background-color:#1d4436;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:12px 24px;border-radius:8px;">
            View request
          </a>

          <p style="margin:24px 0 0;font-size:13px;color:#5b6b64;line-height:1.6;">
            Or open this link: <a href="${friendsUrl}" style="color:#1d4436;">${friendsUrl}</a>
          </p>
        </div>

        <!-- Footer -->
        <div style="padding:16px 32px;border-top:1px solid #e2e8e4;">
          <p style="margin:0;font-size:12px;color:#5b6b64;">roundmates · automated notification</p>
        </div>

      </div>
    </div>
  `;

  const mailOptions = {
    from: `roundmates <${GMAIL_USER}>`,
    to: recipient.email,
    subject: `New friend request from ${requester.firstName} ${requester.lastName}`,
    // Plain-text fallback for clients that block HTML.
    text:
      `Hi ${recipient.firstName},\n\n` +
      `${requester.firstName} ${requester.lastName} sent you a friend request on roundmates.\n\n` +
      `View it here: ${friendsUrl}\n\n` +
      `roundmates`,
    html,
  };

  return transporter.sendMail(mailOptions);
}

export async function sendResetPasswordEmail(user, resetUrl) {
  // Inline CSS only — email clients strip <style> tags and external stylesheets.
  const html = `
    <div style="background-color:#F8FAF9;padding:40px 16px;font-family:'Inter',Arial,sans-serif;">
      <div style="max-width:620px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 1px 2px rgba(0,0,0,0.04),0 6px 16px rgba(0,0,0,0.06);">

        <!-- Header -->
        <div style="background-color:#1d4436;padding:24px 32px;">
          <p style="margin:0;font-size:18px;font-weight:700;color:#ffffff;letter-spacing:-0.2px;">roundmates</p>
        </div>

        <!-- Body -->
        <div style="padding:28px 32px;">
          <p style="margin:0 0 20px;font-size:15px;color:#1a201d;">Hi ${user.firstName},</p>

          <p style="margin:0 0 24px;font-size:15px;color:#1a201d;line-height:1.6;">
            We received a request to reset your roundmates password.
            Click the button below to choose a new one. This link expires in 1 hour.
          </p>

          <!-- Call-to-action button. We style an <a> as a button because many
               email clients do not support <button>. -->
          <a href="${resetUrl}" style="display:inline-block;background-color:#1d4436;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:12px 24px;border-radius:8px;">
            Set a new password
          </a>

          <p style="margin:24px 0 0;font-size:13px;color:#5b6b64;line-height:1.6;">
            Or open this link: <a href="${resetUrl}" style="color:#1d4436;">${resetUrl}</a>
          </p>

          <p style="margin:20px 0 0;font-size:13px;color:#5b6b64;line-height:1.6;">
            If you didn't request this, you can safely ignore this email — your password stays the same.
          </p>
        </div>

        <!-- Footer -->
        <div style="padding:16px 32px;border-top:1px solid #e2e8e4;">
          <p style="margin:0;font-size:12px;color:#5b6b64;">roundmates · automated notification</p>
        </div>

      </div>
    </div>
  `;

  const mailOptions = {
    from: `roundmates <${GMAIL_USER}>`,
    to: user.email,
    subject: `Reset your password`,
    // Plain-text fallback for clients that block HTML.
    text:
      `Hi ${user.firstName},\n\n` +
      `We received a request to reset your roundmates password. ` +
      `Open the link below to choose a new one. This link expires in 1 hour.\n\n` +
      `Reset here: ${resetUrl}\n\n` +
      `If you didn't request this, you can safely ignore this email.\n\n` +
      `Your roundmates team`,
    html,
  };

  return transporter.sendMail(mailOptions);
}

// Sends an email to the host when a non-host disputes one of their rounds.
//
// host     — User document of the host (needs .email, .firstName)
// disputant — User document of the player who disputed (needs .firstName, .lastName)
// game     — GameSession document (needs .scheduledAt)
export async function sendDisputeNotification(host, disputant, game) {
  const startTime = new Date(game.scheduledAt).toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const html = `
    <div style="background-color:#F8FAF9;padding:40px 16px;font-family:'Inter',Arial,sans-serif;">
      <div style="max-width:620px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 1px 2px rgba(0,0,0,0.04),0 6px 16px rgba(0,0,0,0.06);">
        <div style="background-color:#1d4436;padding:24px 32px;">
          <p style="margin:0;font-size:18px;font-weight:700;color:#ffffff;">roundmates</p>
        </div>
        <div style="padding:28px 32px;">
          <p style="margin:0 0 20px;font-size:15px;color:#1a201d;">Hi ${host.firstName},</p>
          <p style="margin:0 0 16px;font-size:15px;color:#1a201d;line-height:1.6;">
            <strong>${disputant.firstName} ${disputant.lastName}</strong> disputed a round from your game on <strong>${startTime}</strong>.
            Open roundmates to review and correct the scores.
          </p>
        </div>
        <div style="padding:16px 32px;border-top:1px solid #e2e8e4;">
          <p style="margin:0;font-size:12px;color:#5b6b64;">roundmates · automated notification</p>
        </div>
      </div>
    </div>
  `;

  return transporter.sendMail({
    from: `roundmates <${GMAIL_USER}>`,
    to: host.email,
    subject: `${disputant.firstName} disputed a round – ${startTime}`,
    text:
      `Hi ${host.firstName},\n\n` +
      `${disputant.firstName} ${disputant.lastName} disputed a round from your game on ${startTime}.` +
      ` Open RoundMates to review and correct the scores.\n\nroundmates`,
    html,
  });
}

// Sends an email to all non-host players when the host corrects disputed rounds
// and re-submits, so they know a new 24 h review window has started.
//
// recipients — array of User documents for the non-hosts (needs .email, .firstName)
// host       — User document of the host (needs .firstName, .lastName)
// game       — GameSession document (needs .scheduledAt)
export async function sendCorrectionNotification(recipients, host, game) {
  const startTime = new Date(game.scheduledAt).toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  await Promise.all(
    recipients.map((recipient) => {
      const html = `
        <div style="background-color:#F8FAF9;padding:40px 16px;font-family:'Inter',Arial,sans-serif;">
          <div style="max-width:620px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 1px 2px rgba(0,0,0,0.04),0 6px 16px rgba(0,0,0,0.06);">
            <div style="background-color:#1d4436;padding:24px 32px;">
              <p style="margin:0;font-size:18px;font-weight:700;color:#ffffff;">roundmates</p>
            </div>
            <div style="padding:28px 32px;">
              <p style="margin:0 0 20px;font-size:15px;color:#1a201d;">Hi ${recipient.firstName},</p>
              <p style="margin:0 0 16px;font-size:15px;color:#1a201d;line-height:1.6;">
                <strong>${host.firstName} ${host.lastName}</strong> corrected the results for your game on <strong>${startTime}</strong>.
                You have 24 hours to review and dispute if something is still wrong.
              </p>
            </div>
            <div style="padding:16px 32px;border-top:1px solid #e2e8e4;">
              <p style="margin:0;font-size:12px;color:#5b6b64;">roundmates · automated notification</p>
            </div>
          </div>
        </div>
      `;

      return transporter.sendMail({
        from: `roundmates <${GMAIL_USER}>`,
        to: recipient.email,
        subject: `Results corrected – ${startTime}`,
        text:
          `Hi ${recipient.firstName},\n\n` +
          `${host.firstName} ${host.lastName} corrected the results for your game on ${startTime}.` +
          ` You have 24 hours to review and dispute if something is still wrong.\n\nroundmates`,
        html,
      });
    }),
  );
}
