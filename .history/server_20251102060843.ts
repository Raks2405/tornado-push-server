import express from "express";
import { Expo, ExpoPushMessage, ExpoPushTicket } from "expo-server-sdk";
import dotenv from "dotenv";

dotenv.config();
const app = express();
app.use(express.json());

// Create a new Expo SDK client
const expo = new Expo();

// Optional: simple health check
app.get("/", (_req, res) => res.send("Push server up ✅"));

// POST /notify
// Body:
// {
//   "to": "ExponentPushToken[xxxx]",
//   "threat": "LOW" | "MODERATE" | "HIGH" | "SEVERE",
//   "windMps": 10,
//   "gustMps": 16,
//   "pressureHpa": 1002,
//   "probability": 75              // optional, if you want server-side severity calc
// }
app.post("/notify", async (req, res) => {
  try {
    const {
      to,
      threat: threatRaw,
      windMps,
      gustMps,
      pressureHpa,
      probability,
      title,           // optional override
      data             // optional custom data payload (object)
    } = req.body ?? {};

    if (!to || typeof to !== "string") {
      return res.status(400).json({ error: "`to` (Expo push token) is required" });
    }
    if (!Expo.isExpoPushToken(to)) {
      return res.status(400).json({ error: "Invalid Expo push token format" });
    }

    // Derive threat if not explicitly provided
    let threat: "LOW" | "MODERATE" | "HIGH" | "SEVERE" =
      threatRaw && ["LOW","MODERATE","HIGH","SEVERE"].includes(threatRaw)
        ? threatRaw
        : probToThreat(typeof probability === "number" ? probability : undefined);

    // Format numbers safely
    const windMph  = toMph(windMps);
    const gustMph  = toMph(gustMps);
    const pressure = typeof pressureHpa === "number" ? pressureHpa : undefined;

    const notifTitle =
      title ??
      (threat === "HIGH" || threat === "SEVERE"
        ? `⚠️ Tornado Alert: ${threat}`
        : `Tornado Status: ${threat}`);

    const parts: string[] = [];
    if (windMph != null) parts.push(`Wind ${windMph.toFixed(0)} mph`);
    if (gustMph != null) parts.push(`Gusts ${gustMph.toFixed(0)} mph`);
    if (pressure != null) parts.push(`Pressure ${pressure} hPa`);
    const body = parts.join(" • ") || "Stay safe and monitor local alerts.";

    // Build message
    const message: ExpoPushMessage = {
      to,
      sound: "default",
      title: notifTitle,
      body,
      priority: "high",
      data: {
        severity: threat,
        windMps: windMps ?? null,
        gustMps: gustMps ?? null,
        pressureHpa: pressureHpa ?? null,
        probability: probability ?? null,
        ...(isPlainObject(data) ? data : {})
      },
      channelId: "default" // Android channel (your client already created this)
    };

    // Send (supports batching; here we just send 1)
    const tickets: ExpoPushTicket[] = await expo.sendPushNotificationsAsync([message]);

    return res.json({ ok: true, tickets });
  } catch (err: any) {
    console.error("Push error:", err);
    return res.status(500).json({ error: "Internal error", detail: String(err?.message || err) });
  }
});

// Helpers
function toMph(mps?: number) {
  return typeof mps === "number" ? mps * 2.237 : undefined;
}
function probToThreat(prob?: number): "LOW" | "MODERATE" | "HIGH" | "SEVERE" {
  if (typeof prob !== "number") return "LOW";
  if (prob >= 70) return "SEVERE";
  if (prob >= 40) return "HIGH";
  if (prob >= 20) return "MODERATE";
  return "LOW";
}
function isPlainObject(v: any): v is Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v);
}

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;
app.listen(PORT, () => console.log(`🚀 Push server listening on http://localhost:${PORT}`));
