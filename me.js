import { getSession } from "../_lib/auth.js";

export default function handler(req, res) {
  const user = getSession(req);
  if (!user) return res.status(401).json({ error: "Not logged in" });
  return res.status(200).json({ user });
}
