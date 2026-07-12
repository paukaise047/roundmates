// Regex to verify user input against

const NAME_PATTERN = /^[\p{L} '-]+$/u;

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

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
  // silently cut off. -> Reject
  if (value.length > 72) return "Password cannot be longer than 72 characters";

  return null;
}

// Validates one Spikeball round score. Returns an error message string when the
// scores are invalid, or null when they are fine (same pattern as above).
// Rules: both are non-negative integers, no tie, at least one team reaches 21,
// and above 21 the winning margin must be exactly 2.
export function validateSpikeballScore(scoreA, scoreB) {
  const a = Number(scoreA);
  const b = Number(scoreB);
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0) {
    return "Scores must be non-negative integers.";
  }
  if (a === b) return "Scores cannot be tied.";
  const maxScore = Math.max(a, b);
  const minScore = Math.min(a, b);
  if (maxScore < 21) return "At least one team must reach 21 points.";
  if (maxScore === 21 && minScore > 19) {
    return "At 21 the losing team can have at most 19 points (win by 2).";
  }
  if (maxScore > 21 && maxScore - minScore !== 2) {
    return "Above 21 the difference must be exactly 2.";
  }
  return null;
}
