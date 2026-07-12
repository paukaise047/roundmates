import User from "../models/User.js";
import { FRONTEND_URL, stripe, PREMIUM_PRICE_IDS } from "../config.js";

export async function createCheckoutSession(req, res) {
  const { plan } = req.body;

  try {
    const user = await User.findOne({ _id: req.userId }).select("-profilePicture");

    if (user.isPremium) {
      return res
        .status(409)
        .json({ message: "You already have an active subscription." });
    }
    const priceId = PREMIUM_PRICE_IDS[plan];
    if (!priceId) {
      return res.status(400).json({ message: "Unknown subscription plan." });
    }

    // Guard against a whitelisted price that has been deactivated in Stripe.
    const price = await stripe.prices.retrieve(priceId);
    if (!price.active) {
      return res
        .status(400)
        .json({ message: "This subscription plan is no longer available." });
    }

    if (!user.stripeCustomerId) {
      const customer = await stripe.customers.create({ email: user.email });
      user.stripeCustomerId = customer.id;
      await user.save();
    }

    const checkoutSession = await stripe.checkout.sessions.create({
      success_url: FRONTEND_URL + "/successful-premium-subscription",
      cancel_url: FRONTEND_URL + "/choose-subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      mode: "subscription",
      customer: user.stripeCustomerId,
      client_reference_id: req.userId,
    });

    return res.status(200).json({ url: checkoutSession.url });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
}

export async function createPortalSession(req, res) {
  try {
    const user = await User.findById(req.userId).select("-profilePicture");
    if (!user || !user.stripeCustomerId) {
      return res
        .status(400)
        .json({ message: "No Stripe customer exists for this user." });
    }

    const portalSession = await stripe.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      return_url: FRONTEND_URL + "/settings",
    });

    return res.status(200).json({ url: portalSession.url });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
}
