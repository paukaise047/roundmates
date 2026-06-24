import { Link } from "react-router-dom";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import { useEffect, useState } from "react";
import { BACKEND_URL } from "../../config";

const premiumPlanNames = {
  monthly: "Premium Monthly Plan",
  yearly: "Premium Yearly Plan",
};

export default function ChooseSubscriptionPage() {
  const [plans, setPlans] = useState(null);
  const [yearly, setYearly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    const fetchPlans = async () => {
      try {
        const [monthlyRes, yearlyRes] = await Promise.all([
          fetch(
            `${BACKEND_URL}/plans/getPlanByName?name=${encodeURIComponent(premiumPlanNames.monthly)}`,
            { credentials: "include" },
          ),
          fetch(
            `${BACKEND_URL}/plans/getPlanByName?name=${encodeURIComponent(premiumPlanNames.yearly)}`,
            { credentials: "include" },
          ),
        ]);

        if (!monthlyRes.ok)
          throw new Error(`Server returned ${monthlyRes.status}`);
        if (!yearlyRes.ok)
          throw new Error(`Server returned ${yearlyRes.status}`);

        setPlans({
          monthly: await monthlyRes.json(),
          yearly: await yearlyRes.json(),
        });
      } catch (err) {
        console.error("Failed to fetch plans:", err);
        setError(true);
      }
    };
    fetchPlans();
  }, []);

  if (!plans) {
    return <Card className="max-w-4xl">Loading</Card>;
  }

  const currentPlan = yearly ? plans.yearly : plans.monthly;

  const handleUpgrade = async () => {
    if (!plans) return;
    setLoading(true);
    try {
      const priceId = currentPlan.priceId;
      const res = await fetch(
        BACKEND_URL + "/payments/create-checkout-session",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ priceId: priceId }),
        },
      );

      if (!res.ok) {
        throw new Error(
          `Failed to create checkout session. Server returned ${res.status}}`,
        );
      }

      const { url } = await res.json();
      window.location.href = url;
    } catch (error) {
      console.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  if (!error) {
    return (
      <div className="flex justify-center px-4  py-10">
        <Card className="max-w-4xl">
          <h1 className="text-center font-bold text-4xl mb-6">
            Choose Subscription
          </h1>
          <div className="flex flex-col gap-4 mt-10">
            <div className="border-2 rounded-xl flex flex-col gap-4 px-4 py-6">
              <div className="flex pt-2 justify-between items-center">
                <h2 className="text-left font-bold text-3xl">Premium</h2>
                <div className="bg-green-dark rounded-full px-4 py-1">
                  <p className="text-white text-sm font-medium">Recommended</p>
                </div>
              </div>

              <div>
                <p className="font-bold text-2xl">
                  {currentPlan.price}
                  <span className="text-ink-muted text font-medium text-sm">
                    {" / "}
                    {currentPlan.billingCycle}
                  </span>
                </p>
              </div>

              <ul className="list-disc pl-5 space-y-1">
                <li>Everything from free</li>
                <li>Create unlimited games</li>
                <li>Premium-players-only filter</li>
                <li>Advanced statistics</li>
                <li>Priority in player feed</li>
              </ul>
            </div>

            <div className="self-center inline-flex bg-gray-100 rounded-full p-1 gap-1 justify-between w-2/3 mt-4">
              <button
                type="button"
                onClick={() => setYearly(false)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
                  !yearly
                    ? "bg-green-dark text-white"
                    : "text-ink-muted hover:text-black"
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setYearly(true)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors flex items-center gap-2 ${
                  yearly
                    ? "bg-green-dark text-white"
                    : "text-ink-muted hover:text-black"
                }`}
              >
                Yearly
                <span
                  className={`text-xs px-1.5 py-0.5 rounded-full ${
                    yearly
                      ? "bg-white/20 text-white"
                      : "bg-green-dark/10 text-green-dark"
                  }`}
                >
                  -30%
                </span>
              </button>
            </div>

            <div className="flex flex-col gap-4 mt-4">
              <div className="w-4/5 self-center">
                <Button size="wide" onClick={handleUpgrade} disabled={loading}>
                  {loading ? "Loading..." : "Upgrade now"}
                </Button>
              </div>
              <p className="text-center text-sm text-ink-muted font-medium underline">
                <Link to="/discover">Continue with free subscription</Link>
              </p>
            </div>
          </div>
        </Card>
      </div>
    );
  } else {
    return (
      <Card className="max-w-4xl">
        <h1 className="text-center font-bold text-4xl mb-6">
          An Error occured while loading the available plans
        </h1>
        <p className="text-center text-sm text-ink-muted font-medium underline">
          <Link to="/discover">Continue with free subscription</Link>
        </p>
      </Card>
    );
  }
}
