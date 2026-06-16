import express from 'express';
import requireAuth from '../middleware/authMiddleware.js';
import { confirmRound } from '../controllers/roundController.js';

const router = express.Router({ mergeParams: true });

/**
 * @openapi
 * /api/rounds/{roundId}/confirm:
 *   post:
 *     summary: Confirm or dispute a round
 *     description: A non-host player submits their response (Confirmed or Disputed) for a round. Can be called multiple times — the last response overwrites the previous one.
 *     tags:
 *       - Games/Rounds
 *     parameters:
 *       - in: path
 *         name: roundId
 *         required: true
 *         schema:
 *           type: string
 *         description: The ID of the round to confirm or dispute
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [Confirmed, Disputed]
 *                 example: Confirmed
 *     responses:
 *       201:
 *         description: Confirmation saved
 *       400:
 *         description: Invalid status value
 *       401:
 *         description: Not authenticated
 *       500:
 *         description: Server error
 */
router.post('/:roundId/confirm', requireAuth, confirmRound);

export default router;