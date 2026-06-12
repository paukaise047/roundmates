import express from "express";
import requireAuth from "../middleware/authMiddleware.js";
import { getMySubscription } from "../controllers/subscriptionController.js";

const router = express.Router();

/**
 *  @openapi
 *  /api/subscriptions/me:
 *      get:
 *          summary: Get the current user's active subscription.
 *          description: Returns the active (or past_due) subscription of the logged-in user. Requires a valid session cookie.
 *          responses:
 *              200:
 *                  description: The active subscription was found and returned.
 *                  content:
 *                      application/json:
 *                          schema:
 *                              type: object
 *                              properties:
 *                                  _id:
 *                                      type: string
 *                                      description: Unique id of the subscription.
 *                                  user:
 *                                      type: string
 *                                      description: Id of the user the subscription belongs to.
 *                                  plan:
 *                                      type: string
 *                                      description: Id of the plan the subscription is based on.
 *                                  tier:
 *                                      type: string
 *                                      enum: [Free, Premium]
 *                                      description: Subscription tier.
 *                                  billingCycle:
 *                                      type: string
 *                                      enum: [None, Monthly, Yearly]
 *                                      description: How often the subscription is billed.
 *                                  pricePaid:
 *                                      type: number
 *                                      description: Amount paid for the current period.
 *                                  currency:
 *                                      type: string
 *                                      description: Currency of the price paid.
 *                                  status:
 *                                      type: string
 *                                      enum: [active, expired, past_due]
 *                                      description: Current status of the subscription.
 *                                  currentPeriodStart:
 *                                      type: string
 *                                      format: date-time
 *                                      description: Start of the current billing period.
 *                                  currentPeriodEnd:
 *                                      type: string
 *                                      format: date-time
 *                                      description: End of the current billing period.
 *                                  cancelAtPeriodEnd:
 *                                      type: boolean
 *                                      description: Whether the subscription will be cancelled at the end of the current period.
 *                                  cancelledAt:
 *                                      type: string
 *                                      format: date-time
 *                                      description: When the subscription was cancelled, if it was.
 *              401:
 *                  description: The user is not logged in (missing or invalid session cookie).
 *              404:
 *                  description: No active subscription was found
 *              500:
 *                  description: An unexpected error occured during database access.
 */
router.get("/me", requireAuth, getMySubscription);

export default router;
