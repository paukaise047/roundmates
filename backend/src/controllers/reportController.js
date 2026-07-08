import Report from "../models/Report.js";
import GameParticipation from "../models/GameParticipation.js";
import { stripHtml } from "../utils/sanitize.js";

const REPORT_CATEGORIES = [
  "FalseResult",
  "UnsportsmanlikeBehavior",
  "Harassment",
  "Other",
];

// POST /api/reports
// Any participant of a game can report another participant of that same game
// (e.g. suspected cheating, unsportsmanlike behavior). This just saves the
// report — there is no admin workflow yet, the team reviews these by hand.
export async function createReport(req, res) {
  try {
    const { reportedUser, gameSession, category, description } = req.body;

    if (!reportedUser || !gameSession || !category || !description?.trim()) {
      return res.status(400).json({ message: "Missing required fields" });
    }
    if (reportedUser === req.userId) {
      return res.status(400).json({ message: "You cannot report yourself" });
    }
    if (!REPORT_CATEGORIES.includes(category)) {
      return res.status(400).json({ message: "Invalid category" });
    }

    // Both players must actually have taken part in this game — otherwise
    // there is no shared game to substantiate the report.
    const [reporterParticipation, reportedParticipation] = await Promise.all([
      GameParticipation.findOne({ gameSession, user: req.userId }),
      GameParticipation.findOne({ gameSession, user: reportedUser }),
    ]);
    if (!reporterParticipation || !reportedParticipation) {
      return res.status(403).json({
        message: "Both players must be part of this game to report",
      });
    }

    const report = await Report.create({
      reportedUser,
      reportedBy: req.userId,
      gameSession,
      category,
      description: stripHtml(description),
    });
    res.status(201).json(report);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Failed to submit report" });
  }
}
