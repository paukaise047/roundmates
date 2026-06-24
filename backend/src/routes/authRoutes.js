import express from "express";
import { login, logout, register } from "../controllers/authController.js";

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
 *                              - file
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
 *                                  description: Profile picture image (max 5 MB).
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

export default router;
