const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");

const app = express();
const PORT = process.env.PORT || 3000;

app.set("trust proxy", 1);

const allowedOrigins = [
  process.env.ALLOWED_ORIGIN,
  "http://localhost:3000",
  "http://localhost:5173",
].filter(Boolean);

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      console.error("Blocked by CORS origin:", origin, "| Allowed:", allowedOrigins);
      return callback(new Error("Origin not allowed by CORS"), false);
    },
    methods: ["GET", "POST"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json({ limit: "25kb" }));

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests. Please try again later." },
});

const subscriptionLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many subscription attempts. Please try again later." },
});

app.use(globalLimiter);

app.get("/", (req, res) => {
  res.status(200).send("Pavittar TV Backend Running");
});

app.post("/create-subscription", subscriptionLimiter, async (req, res) => {
  try {
    const keyId = process.env.RZP_KEY_ID;
    const keySecret = process.env.RZP_KEY_SECRET;
    const planId = process.env.RZP_MONTHLY_PLAN_ID;

    if (!keyId || !keySecret || !planId) {
      console.error("Missing env vars:", {
        hasKeyId: Boolean(keyId),
        hasKeySecret: Boolean(keySecret),
        hasPlanId: Boolean(planId),
      });
      return res.status(500).json({ error: "Razorpay environment variables missing" });
    }

    const { phone = "", trialDays = 15 } = req.body || {};

    const cleanPhone = String(phone).trim();
    if (cleanPhone && !/^[0-9+\-\s]{7,15}$/.test(cleanPhone)) {
      return res.status(400).json({ error: "Invalid phone number format" });
    }

    const safeTrialDays = Math.max(1, Math.min(90, Number(trialDays) || 15));
    const startAtUnix = Math.floor(Date.now() / 1000) + safeTrialDays * 24 * 60 * 60;

    const authHeader =
      "Basic " + Buffer.from(`${keyId}:${keySecret}`).toString("base64");

    console.log("Creating Razorpay subscription for plan:", planId, "start_at:", startAtUnix);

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
        start_at: startAtUnix,
        addons: [
          {
            item: {
              name: "15-Day 4K Trial Access",
              amount: 200,
              currency: "INR",
            },
          },
        ],
        notes: {
          app: "Pavittar TV",
          phone: cleanPhone,
        },
      }),
    });

    const rzpData = await rzpRes.json();
    console.log("Razorpay HTTP status:", rzpRes.status, "Response:", JSON.stringify(rzpData));

    if (!rzpRes.ok || !rzpData.id) {
      return res.status(400).json({
        error:
          (rzpData.error && rzpData.error.description) ||
          "Subscription creation failed",
        details: rzpData.error || rzpData,
      });
    }

    return res.status(200).json({
      subscription_id: rzpData.id,
      status: rzpData.status,
    });
  } catch (err) {
    console.error("Create subscription exception:", err);
    return res.status(500).json({ error: err.message || "Server error" });
  }
});

app.use((err, req, res, next) => {
  if (err && err.message === "Origin not allowed by CORS") {
    return res.status(403).json({ error: "Origin not allowed" });
  }
  console.error("Unhandled app error:", err);
  return res.status(500).json({ error: "Server error" });
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
