import express from "express";
import {
  login,
  logout,
  register,
  forgotPassword,
  resetPassword,
  verifyEmail,
  resendVerification,
} from "../controllers/authController.js";
import { requireSession } from "../middleware/authMiddleware.js";

const router = express.Router();

/**
 *  @openapi
 *  /api/auth/login:
 *      post:
 *          summary: Logs in the user
 *          description: Matches the user via email and checks if provided password is correct before logging in.
 *          tags:
 *              - Authentication
 *          requestBody:
 *              required: true
 *              content:
 *                  application/json:
 *                      schema:
 *                          type: object
 *                          required:
 *                              - email
 *                              - password
 *                          properties:
 *                              email:
 *                                  type: string
 *                                  description: user email associated with the account
 *                              password:
 *                                  type: string
 *                                  description: user password associated with the account
 *          responses:
 *              200:
 *                  description: User was successfully logged in.
 *                  headers:
 *                      Set-Cookie:
 *                          description: Session JWT stored as an httpOnly cookie named sessionToken.
 *                          schema:
 *                              type: string
 *              400:
 *                  description: Either email address or password were not provided.
 *              401:
 *                  description: Either email or password were wrong.
 *              500:
 *                  description: An unexpected error occured during database access.
 */
router.post("/login", login);

/**
 *  @openapi
 *  /api/auth/register:
 *      post:
 *          summary: Register a new account.
 *          description: Sign up a new account by providing the appropriate credentials
 *          tags:
 *              - Authentication
 *          requestBody:
 *              required: true
 *              content:
 *                  multipart/form-data:
 *                      schema:
 *                          type: object
 *                          required:
 *                              - firstName
 *                              - lastName
 *                              - email
 *                              - password
 *                              - phoneNr
 *                          properties:
 *                              firstName:
 *                                  type: string
 *                                  description: First name of the user.
 *                              lastName:
 *                                  type: string
 *                                  description: Last name of the user.
 *                              email:
 *                                  type: string
 *                                  description: Email address of the user.
 *                              password:
 *                                  type: string
 *                                  description: Password going to be set for the account.
 *                              phoneNr:
 *                                  type: string
 *                                  description: Phone number going to be set for the account.
 *                              file:
 *                                  type: string
 *                                  format: binary
 *                                  description: Optional profile picture image (max 5 MB).
 *          responses:
 *              201:
 *                  description: Account was created successfully.
 *                  headers:
 *                      Set-Cookie:
 *                          description: Session JWT stored as an httpOnly cookie named sessionToken.
 *                          schema:
 *                              type: string
 *              400:
 *                  description: Provided user information is incomplete.
 *              409:
 *                  description: Email adress is already used for another account.
 */
router.post("/register", register);

/**
 *  @openapi
 *  /api/auth/logout:
 *      post:
 *          summary : Logs out the current user.
 *          description : Overwrites the current cookie with an new expired one.
 *          tags:
 *              - Authentication
 *          responses:
 *              200:
 *                  description: Expired cookie was set successfully.
 *                  headers:
 *                      Set-Cookie:
 *                          description: Session JWT stored as an httpOnly cookie named sessionToken.
 *                          schema:
 *                              type: string
 *
 */
router.post("/logout", logout);

/**
 *  @openapi
 *  /api/auth/forgot-password:
 *      post:
 *          summary: Request a password reset link.
 *          description: >
 *              Takes an email address and, if an account exists for it, emails a
 *              one-time reset link that is valid for 1 hour. The response is the
 *              same whether or not an account exists, so the endpoint cannot be
 *              used to find out which emails are registered.
 *          tags:
 *              - Authentication
 *          requestBody:
 *              required: true
 *              content:
 *                  application/json:
 *                      schema:
 *                          type: object
 *                          required:
 *                              - email
 *                          properties:
 *                              email:
 *                                  type: string
 *                                  description: Email address of the account to reset.
 *          responses:
 *              200:
 *                  description: If the account exists, a reset email has been sent.
 *              400:
 *                  description: Email address was not provided.
 *              500:
 *                  description: An unexpected error occured while sending the reset email.
 */
router.post("/forgot-password", forgotPassword);

/**
 *  @openapi
 *  /api/auth/reset-password:
 *      post:
 *          summary: Set a new password using a reset token.
 *          description: >
 *              Takes the token from the reset link plus a new password. The token
 *              is checked against the stored hash and its expiry; if it is valid,
 *              the password is updated and the token is cleared so the link can
 *              only be used once.
 *          tags:
 *              - Authentication
 *          requestBody:
 *              required: true
 *              content:
 *                  application/json:
 *                      schema:
 *                          type: object
 *                          required:
 *                              - token
 *                              - password
 *                          properties:
 *                              token:
 *                                  type: string
 *                                  description: The reset token from the emailed link.
 *                              password:
 *                                  type: string
 *                                  description: The new password to set for the account.
 *          responses:
 *              200:
 *                  description: Password was updated successfully.
 *              400:
 *                  description: Token or password missing, password invalid, or the reset link is invalid or expired.
 *              500:
 *                  description: An unexpected error occured during database access.
 */
router.post("/reset-password", resetPassword);

/**
 *  @openapi
 *  /api/auth/verify-email:
 *      post:
 *          summary: Verify an email address using a token.
 *          description: >
 *              Takes the token from the verification link, checks it against the
 *              stored hash and expiry, and marks the account as verified. The
 *              token is cleared so the link can only be used once.
 *          tags:
 *              - Authentication
 *          requestBody:
 *              required: true
 *              content:
 *                  application/json:
 *                      schema:
 *                          type: object
 *                          required:
 *                              - token
 *                          properties:
 *                              token:
 *                                  type: string
 *                                  description: The token from the emailed verification link.
 *          responses:
 *              200:
 *                  description: Email was verified successfully.
 *              400:
 *                  description: Token missing, or the link is invalid or expired.
 *              500:
 *                  description: An unexpected error occurred during database access.
 */
router.post("/verify-email", verifyEmail);

/**
 *  @openapi
 *  /api/auth/resend-verification:
 *      post:
 *          summary: Resend the email verification link.
 *          description: >
 *              Sends a fresh verification email to the logged-in user. Takes no
 *              body: the user is identified by their session cookie, so they do
 *              not have to type their email again. Requires a valid session but
 *              not a verified email.
 *          tags:
 *              - Authentication
 *          responses:
 *              200:
 *                  description: A new verification email was sent.
 *              400:
 *                  description: The account is already verified.
 *              401:
 *                  description: No valid session was sent.
 *              500:
 *                  description: An unexpected error occurred while sending the email.
 */
router.post("/resend-verification", requireSession, resendVerification);

export default router;
