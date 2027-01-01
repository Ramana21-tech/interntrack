import bcrypt from "bcryptjs";
import { ObjectId } from "mongodb";
import { getDb } from "./_lib/db.js";
import { getSession } from "./_lib/auth.js";

export default async function handler(req, res) {
  const session = getSession(req);
  if (session?.role !== "admin") return res.status(403).json({ error: "Admins only" });

  try {
    const db = await getDb();
    const users = db.collection("users");

    if (req.method === "GET") {
      const list = await users.find({ role: "intern" }, { projection: { passwordHash: 0 } }).toArray();
      return res.status(200).json(list.map(({ _id, ...u }) => ({ id: String(_id), ...u })));
    }

    if (req.method === "POST") {
      const { name, email, password, department } = req.body ?? {};
      if (![name, email, password, department].every((v) => typeof v === "string" && v.trim())) {
        return res.status(400).json({ error: "All fields are required." });
      }
      if (password.length < 8) return res.status(400).json({ error: "Password needs at least 8 characters." });
      await users.insertOne({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        department: department.trim(),
        role: "intern",
        joinDate: new Date().toISOString().slice(0, 10),
        passwordHash: await bcrypt.hash(password, 10),
      });
      return res.status(201).json({ ok: true });
    }

    if (req.method === "DELETE") {
      const { id } = req.query;
      if (!ObjectId.isValid(id)) return res.status(400).json({ error: "Invalid id" });
      await users.deleteOne({ _id: new ObjectId(id), role: "intern" });
      await db.collection("attendance").deleteMany({ internId: id });
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: "That email already exists." });
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
}
