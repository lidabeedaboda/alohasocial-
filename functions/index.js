const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const admin = require("firebase-admin");

admin.initializeApp();
const db = admin.firestore();
const ROBLOX_TRACKING_KEY = defineSecret("ROBLOX_TRACKING_KEY");

// This endpoint is intended to be called only by a Roblox server Script.
// Keep the secret in Firebase Secret Manager, never in a LocalScript or website code.
exports.recordRobloxMinutes = onRequest(
  { secrets: [ROBLOX_TRACKING_KEY], cors: false },
  async (req, res) => {
    if (req.method !== "POST") return res.status(405).send("Method not allowed");
    const supplied = req.get("x-aloha-tracking-key") || "";
    if (!supplied || supplied !== ROBLOX_TRACKING_KEY.value()) return res.status(401).send("Unauthorized");

    const { robloxUserId, minutes } = req.body || {};
    const id = String(robloxUserId || "");
    const amount = Number(minutes);
    if (!/^\\d{5,20}$/.test(id) || !Number.isInteger(amount) || amount < 1 || amount > 60) {
      return res.status(400).send("Invalid tracking payload");
    }

    try {
      const matches = await db.collection("users").where("robloxUserId", "==", id).limit(1).get();
      if (matches.empty) return res.status(404).send("No linked Aloha staff profile");
      const staffDoc = matches.docs[0];
      const ref = db.collection("robloxMinutes").doc(id);
      await db.runTransaction(async tx => {
        const snap = await tx.get(ref);
        const current = snap.exists ? Number(snap.data().minutes || 0) : 0;
        tx.set(ref, {
          robloxUserId: id,
          username: staffDoc.data().username || "Roblox player",
          minutes: current + amount,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
      });
      return res.status(200).json({ ok: true });
    } catch (error) {
      console.error(error);
      return res.status(500).send("Tracking failed");
    }
  }
);
