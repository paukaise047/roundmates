import Plan from "../models/Payment/Plan.js";

export async function createPlan(req, res) {
  try {
    const { name, tier, billingCycle, price } = req.body;
    const plan = await Plan.create({ name, tier, billingCycle, price });

    return res.status(200).json(plan);
  } catch (error) {
    console.error("createPlan failed:", error);
    return res.status(500).json({ message: error.message });
  }
}
