// server.ts
import express from "express";
import { Expo } from "expo-server-sdk";

const app = express();
app.use(express.json());

const expo = new Expo(); // no access token needed

app.post("/send-alert", async (req, res) => {
  const { expoPushToken, title, body, data } = req.body;

  if (!Expo.isExpoPushToken(expoPushToken)) {
    return res.status(400).json({ error: "Invalid Expo push token" });
  }

  const messages = [{
    to: expoPushToken,
    sound: "default",
    title,
    body,
    data,                 // e.g. { severity: "HIGH", windMph: 52 }
    priority: "high"
  }];

  const chunks = expo.chunkPushNotifications(messages);
  try {
    const tickets: any[] = [];
    for (const chunk of chunks) {
      const ticketChunk = await expo.sendPushNotificationsAsync(chunk);
      tickets.push(...ticketChunk);
    }
    return res.json({ ok: true, tickets });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Push send failed" });
  }
});

app.listen(3000, () => console.log("Push server on :3000"));
