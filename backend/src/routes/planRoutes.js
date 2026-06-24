import express from "express";
import { createPlan, getPlanByName } from "../controllers/planController.js";
import requireAuth from "../middleware/authMiddleware.js";

const router = express.Router();

/**
 *  @openapi
 *  /api/plans/createPlan:
 *      post:
 *          summary: Creates a new Plan.
 *          description: Create plan
 *          security:
 *              - cookieAuth: []
 *          requestBody:
 *              required: true
 *              content:
 *                  application/json:
 *                      schema:
 *                          type: object
 *                          required:
 *                              - name
 *                              - tier
 *                              - billingCycle
 *                              - price
 *                          properties:
 *                              name:
 *                                  type: string
 *                                  description: Name of the plan
 *                              tier:
 *                                  type: string
 *                                  description: Either Free or Premium
 *                              billingCycle:
 *                                  type: string
 *                                  description: Either None, Monthly or Yearly
 *                              price:
 *                                  type: number
 *                                  description: Price of the plan
 *                              currency:
 *                                  type: string
 *                                  description: Currency in which the price is given
 *                              active :
 *                                  type: boolean
 *                                  description: Indicates if the plan is currently available
 *          responses:
 *              200:
 *                  description: The plan was created successfully.
 *                  content:
 *                      application/json:
 *                          schema:
 *                              type: object
 *                              properties:
 *                                  _id:
 *                                      type: string
 *                                      description: Unique id of the created plan.
 *                                  name:
 *                                      type: string
 *                                      description: Name of the plan.
 *                                  tier:
 *                                      type: string
 *                                      enum: [Free, Premium]
 *                                      description: Subscription tier.
 *                                  billingCycle:
 *                                      type: string
 *                                      enum: [None, Monthly, Yearly]
 *                                      description: How often the plan is billed.
 *                                  price:
 *                                      type: number
 *                                      description: Price of the plan.
 *                                  currency:
 *                                      type: string
 *                                      description: Currency in which the price is given.
 *                                  active:
 *                                      type: boolean
 *                                      description: Whether the plan is currently available.
 *              401:
 *                  description: The user is not logged in (missing or invalid session cookie).
 *              500:
 *                  description: Plan creation failed (e.g. invalid input, duplicate name, or a database error).
 */
router.post("/createPlan", requireAuth, createPlan);

/**
 *  @openapi
 *  /api/plans/getPlanByName:
 *      get:
 *          summary: Get a single plan by its name.
 *          description: Looks up one plan by its exact name and returns it. The name is passed as a query parameter. Requires a valid session cookie.
 *          security:
 *              - cookieAuth: []
 *          parameters:
 *              - in: query
 *                name: name
 *                required: true
 *                schema:
 *                    type: string
 *                description: Exact name of the plan to look up.
 *          responses:
 *              200:
 *                  description: The plan was found and returned.
 *                  content:
 *                      application/json:
 *                          schema:
 *                              type: object
 *                              properties:
 *                                  _id:
 *                                      type: string
 *                                      description: Unique id of the plan.
 *                                  name:
 *                                      type: string
 *                                      description: Name of the plan.
 *                                  tier:
 *                                      type: string
 *                                      enum: [Free, Premium]
 *                                      description: Subscription tier.
 *                                  billingCycle:
 *                                      type: string
 *                                      enum: [None, Monthly, Yearly]
 *                                      description: How often the plan is billed.
 *                                  price:
 *                                      type: number
 *                                      description: Price of the plan.
 *                                  currency:
 *                                      type: string
 *                                      description: Currency in which the price is given.
 *                                  active:
 *                                      type: boolean
 *                                      description: Whether the plan is currently available.
 *              401:
 *                  description: The user is not logged in (missing or invalid session cookie).
 *              404:
 *                  description: No plan was found under that name.
 *              500:
 *                  description: The lookup failed (e.g. a database error).
 */
router.get("/getPlanByName", requireAuth, getPlanByName);

export default router;
