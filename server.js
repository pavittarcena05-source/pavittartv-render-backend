
express();
const PORT = process.env.PORT || 3000;

app.use(cors({ origin: true }));
app.use(express.json());

app.get("/", (req, res) => {
  res.status(200).send("Pavittar TV Backend Running");
});

app.post("/create-subscription", async (req, res) => {
  try {
    const keyId = process.env.RZP_KEY_ID;
    const keySecret = process.env.RZP_KEY_SECRET;
    const planId = process.env.RZP_MONTHLY_PLAN_ID;

    if (!keyId || !keySecret || !planId) {
      return res.status(500).json({ error: "Razorpay environment variables missing" });
    }

    const { phone = "", trialDays = 15 } = req.body || {};
    const safeTrialDays = Math.max(1, Math.min(90, Number(trialDays) || 15));
    const startAtUnix = Math.floor(Date.now() / 1000) + safeTrialDays * 24 * 60 * 60;

    const authHeader =
      "Basic " + Buffer.from(`${keyId}:${keySecret}`).toString("base64");

    const rzpRes = await fetch("https://api.razorpay.com/v1/subscriptions", {
      method: "POST",
      headers: {
        Authorization: authHeader,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        plan_id: planId,
        total_count: 120,
        quantity: 1,
        customer_notify: 1,
        start_at: (400).json({
        error:
          (rzpData.error && rzpData.error.description) ||
          "Subscription creation failed",
      });
    }

    return res.status(200).json({
