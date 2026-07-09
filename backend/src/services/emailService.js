import nodemailer from "nodemailer";
import { GMAIL_USER, GMAIL_APP_PASSWORD } from "../config.js";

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

// Sends an email to a user when someone sends them a friend request. This is a
// plain notification only — it tells the recipient about the request but does
// not link back to the platform.
//
// recipient — the User who received the request (needs .email, .firstName)
// requester — the User who sent the request (needs .firstName, .lastName)
export async function sendFriendRequestNotification(recipient, requester) {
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

          <p style="margin:0;font-size:15px;color:#1a201d;line-height:1.6;">
            <strong>${requester.firstName} ${requester.lastName}</strong> sent you a friend request on roundmates.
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

export async function sendVerifyEmail(user, verifyUrl) {
  // Inline CSS only — email clients strip <style> tags and external stylesheets.
  const html = `
    <div style="background-color:#F8FAF9;padding:40px 16px;font-family:'Inter',Arial,sans-serif;">
      <div style="max-width:620px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 1px 2px rgba(0,0,0,0.04),0 6px 16px rgba(0,0,0,0.06);">
        <div style="background-color:#1d4436;padding:24px 32px;">
          <p style="margin:0;font-size:18px;font-weight:700;color:#ffffff;letter-spacing:-0.2px;">roundmates</p>
        </div>
        <div style="padding:28px 32px;">
          <p style="margin:0 0 20px;font-size:15px;color:#1a201d;">Hi ${user.firstName},</p>
          <p style="margin:0 0 24px;font-size:15px;color:#1a201d;line-height:1.6;">
            Welcome to roundmates! Please confirm your email address to activate your account.
            This link expires in 24 hours.
          </p>
          <a href="${verifyUrl}" style="display:inline-block;background-color:#1d4436;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:12px 24px;border-radius:8px;">
            Verify my email
          </a>
          <p style="margin:24px 0 0;font-size:13px;color:#5b6b64;line-height:1.6;">
            Or open this link: <a href="${verifyUrl}" style="color:#1d4436;">${verifyUrl}</a>
          </p>
        </div>
        <div style="padding:16px 32px;border-top:1px solid #e2e8e4;">
          <p style="margin:0;font-size:12px;color:#5b6b64;">roundmates · automated notification</p>
        </div>
      </div>
    </div>
  `;

  const mailOptions = {
    from: `roundmates <${GMAIL_USER}>`,
    to: user.email,
    subject: `Verify your email`,
    text:
      `Hi ${user.firstName},\n\n` +
      `Welcome to roundmates! Confirm your email to activate your account. ` +
      `This link expires in 24 hours.\n\n` +
      `Verify here: ${verifyUrl}\n\n` +
      `Your roundmates team`,
    html,
  };

  return transporter.sendMail(mailOptions);
}

// ONE email to the host after the review window closes, summarizing everything:
// which rounds were disputed AND whether a missing round was reported.
//
// host         — User document (needs .email, .firstName)
// game         — GameSession document (needs .scheduledAt, .missingRoundReported)
// roundNumbers — array of disputed round numbers, e.g. [2, 3] (may be empty)
export async function sendReviewSummaryNotification(host, game, roundNumbers) {
  const startTime = new Date(game.scheduledAt).toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  // Build the body text depending on what happened.
  const lines = [];
  if (roundNumbers.length > 0) {
    const label =
      roundNumbers.length === 1
        ? `Round ${roundNumbers[0]} was`
        : `Rounds ${roundNumbers.join(", ")} were`;
    lines.push(
      `${label} disputed. Check the proposed scores — you have one chance to correct them. Rounds still disputed by a majority of players after that won't count towards ELO.`,
    );
  }
  if (game.missingRoundReported) {
    lines.push(
      "A player reported that a round is missing. Add it and re-submit.",
    );
  }
  const bodyText = lines.join(" ");

  const html = `
    <div style="background-color:#F8FAF9;padding:40px 16px;font-family:'Inter',Arial,sans-serif;">
      <div style="max-width:620px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 1px 2px rgba(0,0,0,0.04),0 6px 16px rgba(0,0,0,0.06);">
        <div style="background-color:#1d4436;padding:24px 32px;">
          <p style="margin:0;font-size:18px;font-weight:700;color:#ffffff;">roundmates</p>
        </div>
        <div style="padding:28px 32px;">
          <p style="margin:0 0 20px;font-size:15px;color:#1a201d;">Hi ${host.firstName},</p>
          <p style="margin:0 0 16px;font-size:15px;color:#1a201d;line-height:1.6;">
            Your game on <strong>${startTime}</strong> needs your attention. ${bodyText}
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
    subject: `Action needed – game on ${startTime}`,
    text: `Hi ${host.firstName},\n\nYour game on ${startTime} needs your attention. ${bodyText}\n\nroundmates`,
    html,
  });
}

// Sends an email to all non-host players when the host corrects disputed rounds
// and re-submits, so they know a new review window has started.
//
// recipients — array of User documents for the non-hosts (needs .email, .firstName)
// host       — User document of the host (needs .firstName, .lastName)
// game       — GameSession document (needs .scheduledAt)
export async function sendCorrectionNotification(
  recipients,
  host,
  game,
  deletedRoundNumbers = [],
) {
  const startTime = new Date(game.scheduledAt).toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  // Extra line when a disputed round was removed outright instead of corrected.
  const deletedText =
    deletedRoundNumbers.length > 0
      ? ` ${deletedRoundNumbers.length === 1 ? `Round ${deletedRoundNumbers[0]} was` : `Rounds ${deletedRoundNumbers.join(", ")} were`} removed and does not count towards ELO.`
      : "";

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
                Open roundmates to review the updated scores and dispute again if something is still wrong.${deletedText}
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
          ` Open roundmates to review the updated scores and dispute again if something is still wrong.${deletedText}\n\nroundmates`,
        html,
      });
    }),
  );
}

// Sends an email to a host once they've been suspended from hosting for
// repeatedly leaving games without submitting results.
//
// host        — User document (needs .email, .firstName)
// bannedUntil — Date the suspension lifts
export async function sendHostBannedNotification(host, bannedUntil) {
  const untilDate = new Date(bannedUntil).toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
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
            Several games you hosted ended without you submitting a result. To keep games fair for
            everyone, hosting has been disabled for your account until <strong>${untilDate}</strong>.
          </p>
          <p style="margin:0;font-size:15px;color:#5b6b64;line-height:1.6;">
            You can still join games hosted by others in the meantime.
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
    subject: `Hosting temporarily disabled`,
    text:
      `Hi ${host.firstName},\n\n` +
      `Several games you hosted ended without you submitting a result. To keep games fair for everyone, ` +
      `hosting has been disabled for your account until ${untilDate}.\n\n` +
      `You can still join games hosted by others in the meantime.\n\n` +
      `roundmates`,
    html,
  });
}

// Sends an email to all non-host players when the host first submits the results,
// so they know to review and dispute if something is wrong.
//
// recipients — array of User documents for the non-hosts (needs .email, .firstName)
// host       — User document of the host (needs .firstName, .lastName)
// game       — GameSession document (needs .scheduledAt)
export async function sendResultsSubmittedNotification(recipients, host, game) {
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
                <strong>${host.firstName} ${host.lastName}</strong> submitted the results for your game on <strong>${startTime}</strong>.
                Open roundmates to review them and dispute within 24 hours if something is wrong.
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
        subject: `Results submitted – ${startTime}`,
        text:
          `Hi ${recipient.firstName},\n\n` +
          `${host.firstName} ${host.lastName} submitted the results for your game on ${startTime}.` +
          ` Open roundmates to review them and dispute within 24 hours if something is wrong.\n\nroundmates`,
        html,
      });
    }),
  );
}
