import express from "express";
import requireAuth from "../middleware/authMiddleware.js";
import {
  cancelSubscription,
  getMySubscription,
  resumeSubscription,
  upgradeSubscription,
} from "../controllers/subscriptionController.js";

const router = express.Router();

/**
 *  @openapi
 *  components:
 *      schemas:
 *          Subscription:
 *              type: object
 *              properties:
 *                  _id:
 *                      type: string
 *                      description: Unique id of the subscription.
 *                  user:
 *                      type: string
 *                      description: Id of the user the subscription belongs to.
 *                  plan:
 *                      type: string
 *                      description: Id of the plan the subscription is based on.
 *                  tier:
 *                      type: string
 *                      enum: [Free, Premium]
 *                      description: Subscription tier.
 *                  billingCycle:
 *                      type: string
 *                      enum: [None, Monthly, Yearly]
 *                      description: How often the subscription is billed.
 *                  pricePaid:
 *                      type: number
 *                      description: Amount paid for the current period.
 *                  currency:
 *                      type: string
 *                      description: Currency of the price paid.
 *                  status:
 *                      type: string
 *                      enum: [active, expired, past_due]
 *                      description: Current status of the subscription.
 *                  currentPeriodStart:
 *                      type: string
 *                      format: date-time
 *                      description: Start of the current billing period.
 *                  currentPeriodEnd:
 *                      type: string
 *                      format: date-time
 *                      description: End of the current billing period.
 *                  cancelAtPeriodEnd:
 *                      type: boolean
 *                      description: Whether the subscription will be cancelled at the end of the current period.
 *                  cancelledAt:
 *                      type: string
 *                      format: date-time
 *                      description: When the subscription was cancelled, if it was.
 */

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
 *                              $ref: '#/components/schemas/Subscription'
 *              401:
 *                  description: The user is not logged in (missing or invalid session cookie).
 *              404:
 *                  description: No active subscription was found
 *              500:
 *                  description: An unexpected error occured during database access.
 */
router.get("/me", requireAuth, getMySubscription);

/**
 *  @openapi
 *  /api/subscriptions/cancelSubscription:
 *      post:
 *          summary: Cancel the current user's active subscription.
 *          description: Marks the logged-in user's active subscription to be cancelled at the end of the current billing period. Free subscriptions cannot be cancelled. Requires a valid session cookie.
 *          responses:
 *              200:
 *                  description: The subscription was marked for cancellation and returned.
 *                  content:
 *                      application/json:
 *                          schema:
 *                              $ref: '#/components/schemas/Subscription'
 *              400:
 *                  description: The active subscription is a Free subscription, which cannot be cancelled.
 *              401:
 *                  description: The user is not logged in (missing or invalid session cookie).
 *              404:
 *                  description: No active subscription was found.
 *              500:
 *                  description: An unexpected error occured during database access.
 */
router.post("/cancelSubscription", requireAuth, cancelSubscription);

/**
 *  @openapi
 *  /api/subscriptions/resumeSubscription:
 *      post:
 *          summary: Resume the current user's cancelled subscription.
 *          description: Undoes a pending cancellation on the logged-in user's active subscription, so it will no longer be cancelled at the end of the current billing period. Requires a valid session cookie.
 *          responses:
 *              200:
 *                  description: The cancellation was undone and the subscription returned.
 *                  content:
 *                      application/json:
 *                          schema:
 *                              $ref: '#/components/schemas/Subscription'
 *              400:
 *                  description: The active subscription is a Free subscription (which cannot be resumed), or it is not cancelled, so there is nothing to resume.
 *              401:
 *                  description: The user is not logged in (missing or invalid session cookie).
 *              404:
 *                  description: No active subscription was found.
 *              500:
 *                  description: An unexpected error occured during database access.
 */
router.post("/resumeSubscription", requireAuth, resumeSubscription);

/**
 *  @openapi
 *  /api/subscriptions/upgradeSubscription:
 *      post:
 *          summary: Upgrade the current user's subscription to another plan.
 *          description: Expires the logged-in user's current active subscription (if any) and creates a new active subscription for the given plan. Requires a valid session cookie.
 *          requestBody:
 *              required: true
 *              content:
 *                  application/json:
 *                      schema:
 *                          type: object
 *                          required: [planName]
 *                          properties:
 *                              planName:
 *                                  type: string
 *                                  description: Name of the plan to switch to (must match an existing plan name).
 *          responses:
 *              201:
 *                  description: The new subscription was created and returned.
 *                  content:
 *                      application/json:
 *                          schema:
 *                              $ref: '#/components/schemas/Subscription'
 *              400:
 *                  description: The plan name is missing, or the user already has a Premium membership.
 *              401:
 *                  description: The user is not logged in (missing or invalid session cookie).
 *              404:
 *                  description: No plan with the given name exists.
 *              500:
 *                  description: An unexpected error occured during database access.
 */
router.post(
  "/upgradeSubscription/:sessionId",
  requireAuth,
  upgradeSubscription,
);
export default router;
