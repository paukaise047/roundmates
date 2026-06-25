import User from "../models/User.js";
import { FRONTEND_URL, stripe } from "../config.js";

export async function createCheckoutSession(req, res) {
  const { priceId } = req.body;
  const user = await User.findOne({ _id: req.userId });

  try {
    const checkoutSession = await stripe.checkout.sessions.create({
      success_url:
        FRONTEND_URL +
        "/successful-premium-subscription?sessionId={CHECKOUT_SESSION_ID}",
      cancel_url: FRONTEND_URL + "/choose-subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      mode: "subscription",
      customer_email: user.email,
      client_reference_id: req.userId,
    });

    return res.status(200).json({ url: checkoutSession.url });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
}
