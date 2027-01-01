import { ObjectId } from "mongodb";
import { getDb } from "./_lib/db.js";
import { getSession } from "./_lib/auth.js";

export default async function handler(req, res) {
  const session = getSession(req);
  if (!session) return res.status(401).json({ error: "Not logged in" });
  const isAdmin = session.role === "admin";

  try {
    const db = await getDb();
    const records = db.collection("attendance");

    if (req.method === "GET") {
      const list = await records.find(isAdmin ? {} : { internId: session.id }).sort({ createdAt: -1 }).toArray();
      return res.status(200).json(list.map(({ _id, ...r }) => ({ id: String(_id), ...r })));
    }

    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
    if (isAdmin || !(await db.collection("users").findOne({ _id: new ObjectId(session.id) }))) {
      return res.status(403).json({ error: "Interns only" });
    }

    const { action, work } = req.body ?? {};
    const internId = session.id;
    const now = new Date();
    const [latest] = await records.find({ internId }).sort({ createdAt: -1 }).limit(1).toArray();
    const open = latest?.clockIn && !latest.clockOut;

    if (action === "in") {
      if (!open) await records.insertOne({ internId, createdAt: now, clockIn: now, clockOut: null, work: "" });
    } else if (action === "out") {
      if (open) await records.updateOne({ _id: latest._id }, { $set: { clockOut: now } });
    } else if (action === "log" && typeof work === "string" && work.trim()) {
      const text = work.trim().slice(0, 2000);
      // Attach to the recent session if it has no log yet
      if (latest && !latest.work && now - latest.createdAt < 24 * 3600 * 1000) {
        await records.updateOne({ _id: latest._id }, { $set: { work: text } });
      } else {
        await records.insertOne({ internId, createdAt: now, clockIn: null, clockOut: null, work: text });
      }
    } else {
      return res.status(400).json({ error: "Invalid request" });
    }
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
}
