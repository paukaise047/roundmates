import { parse } from "cookie";
import jwt from "jsonwebtoken";

import { JWT_SECRET } from "../config.js";

// Checks if the sessionToken cookie is valid and retrieves the id and verification status
// Only used for resending verification endpoint
export function requireSession(req, res, next) {
  const cookies = parse(req.headers.cookie || "");
  const sessionToken = cookies.sessionToken;
  if (!sessionToken) return res.status(401).json({ error: "No token sent" });

  try {
    const decoded = jwt.verify(sessionToken, JWT_SECRET);
    req.userId = decoded.userId;
    req.isVerified = decoded.isVerified;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid session token" });
  }
}

// Same as requireSession, but also requires a verified email.
export default function requireAuth(req, res, next) {
  return requireSession(req, res, () => {
    if (!req.isVerified) {
      return res
        .status(403)
        .json({ message: "Please verify your email to continue" });
    }
    next();
  });
}
