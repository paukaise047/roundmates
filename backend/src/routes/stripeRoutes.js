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
 *                          required: [priceId]
 *                          properties:
 *                              priceId:
 *                                  type: string
 *                                  description: References the stripe price-id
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
 *              401:
 *                  description: The user is not logged in (missing or invalid session cookie).
 *              500:
 *                  description: Stripe failed to create the checkout session.
 */
router.post("/create-checkout-session", requireAuth, createCheckoutSession);

router.post("/create-portal-session", requireAuth, createPortalSession);
export default router;
