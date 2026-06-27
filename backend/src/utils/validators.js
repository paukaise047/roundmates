// Shared input validators, used by both the settings endpoints and account
// creation. Each function takes a raw value and returns an error message
// string when the value is invalid, or null when it is fine. Returning the
// message (instead of true/false) lets the caller send it straight back to
// the client.

// Any letter, plus spaces, hyphens and apostrophes (so "Müller", "Anne-Marie"
// and "O'Brien" all pass). \p{L} matches any Unicode letter; the "u" flag at
// the end is what turns that escape on.
const NAME_PATTERN = /^[\p{L} '-]+$/u;

// The same shape the User model uses: something, an @, something, a dot,
// something, with no spaces (\S means "not whitespace").
const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

// An optional leading +, then digits, spaces, hyphens and parentheses.
// {7,20} means the whole thing must be 7 to 20 characters long.
const PHONE_PATTERN = /^\+?[0-9 ()-]{7,20}$/;

export function validateName(value) {
  if (typeof value !== "string") return "Name must be a string";

  const trimmed = value.trim();
  if (trimmed.length === 0) return "Name cannot be empty";
  if (trimmed.length > 50) return "Name cannot be longer than 50 characters";
  if (!NAME_PATTERN.test(trimmed)) return "Name contains invalid characters";

  return null;
}

export function validateEmail(value) {
  if (typeof value !== "string") return "Email must be a string";

  const trimmed = value.trim();
  if (trimmed.length === 0) return "Email cannot be empty";
  if (!EMAIL_PATTERN.test(trimmed)) return "Email is not a valid address";

  return null;
}

export function validatePhoneNr(value) {
  if (typeof value !== "string") return "Phone number must be a string";

  const trimmed = value.trim();
  if (trimmed.length === 0) return "Phone number cannot be empty";
  if (!PHONE_PATTERN.test(trimmed)) return "Phone number is not valid";

  return null;
}

export function validatePassword(value) {
  if (typeof value !== "string") return "Password must be a string";

  // We do NOT trim a password: leading or trailing spaces can be part of it.
  if (value.length < 8) return "Password must be at least 8 characters";

  // bcrypt only hashes the first 72 bytes, so anything longer would be
  // silently cut off. Reject it instead of storing a password that is not
  // fully checked at login.
  if (value.length > 72) return "Password cannot be longer than 72 characters";

  return null;
}
