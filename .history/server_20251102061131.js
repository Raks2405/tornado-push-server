import express from "express";
import { Expo } from "expo-server-sdk";
import dotenv from "dotenv";
dotenv.config();

const app = express();
app.use(express.json());
const expo = new Expo();

app.get("/", (_req, res) => res.send("Push server up ✅"));

app.post("/notify", async (req, res) => {
  try {
    const { to, threat, windMps, gustMps, pressureHpa, probability, title, data } = req.body ?? {};
    if (!to || typeof to !== "string") return res.status(400).json({ error: "`to` required" });
    if (!Expo.isExpoPushToken(to)) return res.status(400).json({ error: "Invalid Expo token" });

    const t = ["LOW","MODERATE","HIGH","SEVERE"].includes(threat) ? threat : probToThreat(probability);
    const windMph = num(windMps) ? windMps * 2.237 : undefined;
    const gustMph = num(gustMps) ? gustMps * 2.237 : undefined;

    const notifTitle = title ?? (t === "HIGH" || t === "SEVERE" ? `⚠️ Tornado Alert: ${t}` : `Tornado Status: ${t}`);
    const parts = [];
    if (windMph != null) parts.push(`Wind ${windMph.toFixed(0)} mph`);
    if (gustMph != null) parts.push(`Gusts ${gustMph.toFixed(0)} mph`);
    if (num(pressureHpa)) parts.push(`Pressure ${pressureHpa} hPa`);
    const body = parts.join(" • ") || "Stay safe and monitor local alerts.";

    const message = {
      to,
      sound: "default",
      title: notifTitle,
      body,
      priority: "high",
      data: { severity: t, windMps: windMps ?? null, gustMps: gustMps ?? null, pressureHpa: pressureHpa ?? null, probability: probability ?? null, ...(isObj(data) ? data : {}) },
      channelId: "default"
    };

    const tickets = await expo.sendPushNotificationsAsync([message]);
    res.json({ ok: true, tickets });
  } catch (e) {
    console.error("Push error:", e);
    res.status(500).json({ error: "Internal error", detail: String(e?.message || e) });
  }
});

function probToThreat(p) {
  if (typeof p !== "number") return "LOW";
  if (p >= 70) return "SEVERE";
  if (p >= 40) return "HIGH";
  if (p >= 20) return "MODERATE";
  return "LOW";
}
const num = (n) => typeof n === "number";
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;
app.listen(PORT, () => console.log(`🚀 Push server listening on http://localhost:${PORT}`));
