import crypto from "node:crypto";
import { db } from "./db.js";

const SESSION_DAYS = 14;

export function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000).toISOString();
  db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)").run(
    token,
    userId,
    expiresAt
  );
  return token;
}

export function deleteSession(token) {
  db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
}

export function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    height_cm: row.height_cm,
    age: row.age,
    avatar_emoji: row.avatar_emoji,
    created_at: row.created_at
  };
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";

  if (!token) {
    return res.status(401).json({ error: "Authentication required" });
  }

  const session = db
    .prepare(
      `SELECT s.token, s.expires_at, u.*
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token);

  if (!session) {
    return res.status(401).json({ error: "Invalid or expired session" });
  }

  if (new Date(session.expires_at).getTime() < Date.now()) {
    deleteSession(token);
    return res.status(401).json({ error: "Session expired" });
  }

  req.user = sanitizeUser(session);
  req.token = token;
  return next();
}
