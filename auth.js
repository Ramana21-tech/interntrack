import jwt from "jsonwebtoken";

const FLAGS = "HttpOnly; Secure; SameSite=Strict; Path=/";

export const publicUser = ({ _id, name, email, role, department }) => ({
  id: String(_id), name, email, role, department,
});

export function setSession(res, user) {
  const token = jwt.sign(publicUser(user), process.env.JWT_SECRET, { expiresIn: "8h" });
  res.setHeader("Set-Cookie", `token=${token}; ${FLAGS}; Max-Age=28800`);
}

export function clearSession(res) {
  res.setHeader("Set-Cookie", `token=; ${FLAGS}; Max-Age=0`);
}

export function getSession(req) {
  try {
    return jwt.verify(req.cookies.token, process.env.JWT_SECRET);
  } catch {
    return null;
  }
}
