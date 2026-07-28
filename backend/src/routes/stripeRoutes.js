import express from "express";
import requireAuth from "../middleware/authMiddleware.js";
import {
  createCheckoutSession,
  createPortalSession,
} from "../controllers/stripeController.js";

const router = express.Router();

/**
 *  @openapi
 *  /api/payments/create-checkout-session:
 *      post:
 *          summary: Start a Stripe Checkout session for a subscription.
 *          description: Creates a Stripe Checkout session for the logged-in user's monthly subscription and returns the URL the frontend should redirect the user to. Requires a valid session cookie.
 *          requestBody:
 *              required: true
 *              content:
 *                  application/json:
 *                      schema:
 *                          type: object
 *                          required: [plan]
 *                          properties:
 *                              plan:
 *                                  type: string
 *                                  enum: [monthly, yearly]
 *                                  description: Which subscription plan to buy. The server maps this to a whitelisted Stripe price ID.
 *          responses:
 *              200:
 *                  description: The checkout session was created. Returns the URL to redirect the user to.
 *                  content:
 *                      application/json:
 *                          schema:
 *                              type: object
 *                              properties:
 *                                  url:
 *                                      type: string
 *                                      description: Stripe-hosted checkout page the user should be sent to.
 *              400:
 *                  description: The plan is unknown or its price is no longer active.
 *              401:
 *                  description: The user is not logged in (missing or invalid session cookie).
 *              500:
 *                  description: Stripe failed to create the checkout session.
 */
router.post("/create-checkout-session", requireAuth, createCheckoutSession);

/**
 *  @openapi
 *  /api/payments/create-portal-session:
 *      post:
 *          summary: Open the Stripe Customer Portal for the logged-in user.
 *          description: Creates a Stripe Billing Portal session for the logged-in user and returns the URL the frontend should redirect them to, where they can cancel, resume, or change their subscription. Requires a valid session cookie and an existing Stripe customer.
 *          responses:
 *              200:
 *                  description: The portal session was created. Returns the URL to redirect the user to.
 *                  content:
 *                      application/json:
 *                          schema:
 *                              type: object
 *                              properties:
 *                                  url:
 *                                      type: string
 *                                      description: Stripe-hosted portal page the user should be sent to.
 *              400:
 *                  description: The user has no Stripe customer yet (they have never started a checkout).
 *              401:
 *                  description: The user is not logged in (missing or invalid session cookie).
 *              500:
 *                  description: Stripe failed to create the portal session.
 */
router.post("/create-portal-session", requireAuth, createPortalSession);
export default router;
