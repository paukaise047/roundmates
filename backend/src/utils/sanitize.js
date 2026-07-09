// Removes any HTML from a plain-text value a user typed, so something like
// "<script>alert(1)</script>" can never be stored and later run as code in a
// browser (cross-site scripting). We use this on the free-text fields users
// submit: report descriptions, round comments and spot names/addresses.
//
// These are all PLAIN-TEXT fields, so we allow no tags and no attributes at
// all — anything that looks like HTML is simply discarded.

import sanitizeHtml from "sanitize-html";

export function stripHtml(value) {
  // Anything that isn't a string (missing/undefined/number) becomes "".
  if (typeof value !== "string") return "";

  // Strip every tag. sanitize-html also entity-encodes the leftover text
  // (& -> &amp;, < -> &lt;, > -> &gt;). We don't want that stored, because
  // React already escapes text when it renders it — storing "&amp;" would show
  // up on screen as the literal "&amp;". So we decode those three entities
  // back to normal characters and keep clean, human-readable text.
  const withoutTags = sanitizeHtml(value, {
    allowedTags: [],
    allowedAttributes: {},
  });

  return withoutTags
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&") // decode &amp; last so a decoded "<"/">" isn't re-processed
    .trim();
}
