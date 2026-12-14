import express from "express";
import cors from "cors";
import {
  db,
  initDatabase,
  getDatabaseStatus,
  hashPassword,
  verifyPassword,
  seedDefaultIntegrations,
  formatDateOffset
} from "./db.js";
import { createSession, deleteSession, requireAuth, sanitizeUser } from "./auth.js";
import { generateCoachingInsights, answerCoachQuestion } from "./coach.js";

initDatabase();

const app = express();
const PORT = Number(process.env.PORT || 5000);
const allowedOrigins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : true
  })
);
app.use(express.json({ limit: "2mb" }));

// Root info
app.get("/", (_req, res) => {
  try {
    const database = getDatabaseStatus();
    res.json({
      service: "fitness-pro-backend",
      status: "ok",
      database,
      health: "/api/health"
    });
  } catch (err) {
    res.status(500).json({ service: "fitness-pro-backend", status: "error", error: err.message });
  }
});

// Health check
app.get("/api/health", (_req, res) => {
  try {
    const database = getDatabaseStatus();
    res.json({
      ok: true,
      service: "fitness-pro-api",
      database,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      service: "fitness-pro-api",
      database: { connected: false, error: err.message },
      timestamp: new Date().toISOString()
    });
  }
});

// ================= AUTH & PROFILE =================
app.post("/api/auth/register", (req, res) => {
  try {
    const { name, email, password, height_cm = 175, age = 28, avatar_emoji = "🏃" } = req.body || {};
    const trimmedName = String(name || "").trim();
    const normalizedEmail = String(email || "").trim().toLowerCase();

    if (!trimmedName || !normalizedEmail || !password || String(password).length < 6) {
      return res
        .status(400)
        .json({ error: "Name, valid email, and password (min 6 chars) are required." });
    }

    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(normalizedEmail);
    if (existing) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }

    const { hash, salt } = hashPassword(String(password));
    const result = db
      .prepare(
        "INSERT INTO users (name, email, password_hash, salt, height_cm, age, avatar_emoji) VALUES (?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        trimmedName,
        normalizedEmail,
        hash,
        salt,
        Number(height_cm) || 175,
        Number(age) || 28,
        String(avatar_emoji || "🏃")
      );

    const userId = Number(result.lastInsertRowid);
    db.prepare("INSERT INTO goals (user_id) VALUES (?)").run(userId);
    seedDefaultIntegrations(userId);

    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
    const token = createSession(userId);
    return res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Registration failed" });
  }
});

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body || {};
  const normalizedEmail = String(email || "").trim().toLowerCase();
  if (!normalizedEmail || !password) {
    return res.status(400).json({ error: "Email and password are required." });
  }

  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(normalizedEmail);
  if (!user || !verifyPassword(String(password), user.salt, user.password_hash)) {
    return res.status(401).json({ error: "Invalid email or password." });
  }

  const token = createSession(user.id);
  return res.json({ token, user: sanitizeUser(user) });
});

app.post("/api/auth/demo", (_req, res) => {
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get("alex@fitnesspro.app");
  if (!user) {
    return res.status(404).json({ error: "Demo account not initialized" });
  }
  const token = createSession(user.id);
  return res.json({ token, user: sanitizeUser(user) });
});

app.post("/api/auth/logout", requireAuth, (req, res) => {
  deleteSession(req.token);
  res.json({ ok: true });
});

app.get("/api/auth/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});

app.put("/api/auth/profile", requireAuth, (req, res) => {
  const { name, height_cm, age, avatar_emoji } = req.body || {};
  const trimmedName = String(name || req.user.name).trim();
  db.prepare(
    "UPDATE users SET name = ?, height_cm = ?, age = ?, avatar_emoji = ? WHERE id = ?"
  ).run(
    trimmedName,
    Number(height_cm) || req.user.height_cm,
    Number(age) || req.user.age,
    String(avatar_emoji || req.user.avatar_emoji),
    req.user.id
  );
  const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
  res.json({ user: sanitizeUser(updated) });
});

// ================= DASHBOARD SUMMARY =================
app.get("/api/dashboard", requireAuth, (req, res) => {
  const coaching = generateCoachingInsights(req.user.id);
  const activities = db
    .prepare("SELECT * FROM activity_logs WHERE user_id = ? ORDER BY date DESC, id DESC LIMIT 14")
    .all(req.user.id);

  res.json({
    user: req.user,
    today: formatDateOffset(0),
    ...coaching,
    recentActivities: activities
  });
});

// ================= ACTIVITY & HEALTH TRACKING =================
app.get("/api/activities", requireAuth, (req, res) => {
  const rows = db
    .prepare("SELECT * FROM activity_logs WHERE user_id = ? ORDER BY date DESC, id DESC LIMIT 30")
    .all(req.user.id);
  res.json({ activities: rows });
});

app.post("/api/activities", requireAuth, (req, res) => {
  const {
    date = formatDateOffset(0),
    steps = 0,
    distance_km = 0,
    calories_burned = 0,
    active_minutes = 0,
    avg_heart_rate = 75,
    resting_heart_rate = 60,
    sleep_hours = 7.5,
    sleep_quality = 80,
    source = "Manual"
  } = req.body || {};

  const existing = db
    .prepare("SELECT id FROM activity_logs WHERE user_id = ? AND date = ? AND source = ?")
    .get(req.user.id, date, source);

  if (existing && source === "Manual") {
    db.prepare(
      `UPDATE activity_logs
       SET steps = ?, distance_km = ?, calories_burned = ?, active_minutes = ?,
           avg_heart_rate = ?, resting_heart_rate = ?, sleep_hours = ?, sleep_quality = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      Number(steps) || 0,
      Number(distance_km) || 0,
      Number(calories_burned) || 0,
      Number(active_minutes) || 0,
      Number(avg_heart_rate) || 75,
      Number(resting_heart_rate) || 60,
      Number(sleep_hours) || 7.5,
      Math.min(100, Math.max(1, Number(sleep_quality) || 80)),
      existing.id,
      req.user.id
    );
    const updated = db.prepare("SELECT * FROM activity_logs WHERE id = ?").get(existing.id);
    return res.json({ activity: updated });
  }

  const result = db
    .prepare(
      `INSERT INTO activity_logs
        (user_id, date, steps, distance_km, calories_burned, active_minutes, avg_heart_rate, resting_heart_rate, sleep_hours, sleep_quality, source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user.id,
      date,
      Number(steps) || 0,
      Number(distance_km) || 0,
      Number(calories_burned) || 0,
      Number(active_minutes) || 0,
      Number(avg_heart_rate) || 75,
      Number(resting_heart_rate) || 60,
      Number(sleep_hours) || 7.5,
      Math.min(100, Math.max(1, Number(sleep_quality) || 80)),
      source
    );

  const created = db
    .prepare("SELECT * FROM activity_logs WHERE id = ?")
    .get(Number(result.lastInsertRowid));
  return res.status(201).json({ activity: created });
});

app.delete("/api/activities/:id", requireAuth, (req, res) => {
  const info = db
    .prepare("DELETE FROM activity_logs WHERE id = ? AND user_id = ?")
    .run(Number(req.params.id), req.user.id);
  if (info.changes === 0) return res.status(404).json({ error: "Activity not found" });
  res.json({ ok: true });
});

// ================= GPS ROUTES =================
app.get("/api/routes", requireAuth, (req, res) => {
  const rows = db
    .prepare("SELECT * FROM gps_routes WHERE user_id = ? ORDER BY date DESC, id DESC LIMIT 20")
    .all(req.user.id)
    .map((r) => ({ ...r, waypoints: JSON.parse(r.waypoints_json) }));
  res.json({ routes: rows });
});

app.post("/api/routes", requireAuth, (req, res) => {
  const {
    title,
    activity_type = "Run",
    date = formatDateOffset(0),
    distance_km,
    duration_min,
    elevation_m = 25,
    waypoints
  } = req.body || {};

  if (!title || !Number(distance_km) || !Number(duration_min)) {
    return res.status(400).json({ error: "Title, distance_km, and duration_min are required." });
  }

  const dist = Number(distance_km);
  const dur = Number(duration_min);
  const avgSpeed = Number((dist / (dur / 60)).toFixed(1));
  const calories = Math.round(dist * (activity_type === "Cycle" ? 32 : 65));

  const generatedWaypoints =
    Array.isArray(waypoints) && waypoints.length >= 2
      ? waypoints
      : [
          { x: 12, y: 74, label: "Start" },
          { x: 28, y: 52 },
          { x: 48, y: 30, label: "Midpoint" },
          { x: 68, y: 44 },
          { x: 88, y: 24, label: "Finish" }
        ];

  const result = db
    .prepare(
      `INSERT INTO gps_routes (user_id, title, activity_type, date, distance_km, duration_min, avg_speed_kmh, elevation_m, calories, waypoints_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user.id,
      String(title).trim(),
      activity_type,
      date,
      dist,
      dur,
      avgSpeed,
      Number(elevation_m) || 0,
      calories,
      JSON.stringify(generatedWaypoints)
    );

  const created = db
    .prepare("SELECT * FROM gps_routes WHERE id = ?")
    .get(Number(result.lastInsertRowid));
  res.status(201).json({ route: { ...created, waypoints: generatedWaypoints } });
});

app.delete("/api/routes/:id", requireAuth, (req, res) => {
  const info = db
    .prepare("DELETE FROM gps_routes WHERE id = ? AND user_id = ?")
    .run(Number(req.params.id), req.user.id);
  if (info.changes === 0) return res.status(404).json({ error: "Route not found" });
  res.json({ ok: true });
});

// ================= GOALS =================
app.get("/api/goals", requireAuth, (req, res) => {
  const goals = db.prepare("SELECT * FROM goals WHERE user_id = ?").get(req.user.id);
  res.json({ goals });
});

app.put("/api/goals", requireAuth, (req, res) => {
  const current = db.prepare("SELECT * FROM goals WHERE user_id = ?").get(req.user.id);
  const {
    daily_steps = current?.daily_steps || 10000,
    target_weight_kg = current?.target_weight_kg || 70,
    daily_calories_out = current?.daily_calories_out || 600,
    daily_calories_in = current?.daily_calories_in || 2200,
    daily_water_ml = current?.daily_water_ml || 2500,
    daily_sleep_hours = current?.daily_sleep_hours || 8,
    weekly_workouts = current?.weekly_workouts || 4
  } = req.body || {};

  db.prepare(
    `INSERT INTO goals (user_id, daily_steps, target_weight_kg, daily_calories_out, daily_calories_in, daily_water_ml, daily_sleep_hours, weekly_workouts)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       daily_steps = excluded.daily_steps,
       target_weight_kg = excluded.target_weight_kg,
       daily_calories_out = excluded.daily_calories_out,
       daily_calories_in = excluded.daily_calories_in,
       daily_water_ml = excluded.daily_water_ml,
       daily_sleep_hours = excluded.daily_sleep_hours,
       weekly_workouts = excluded.weekly_workouts`
  ).run(
    req.user.id,
    Number(daily_steps),
    Number(target_weight_kg),
    Number(daily_calories_out),
    Number(daily_calories_in),
    Number(daily_water_ml),
    Number(daily_sleep_hours),
    Number(weekly_workouts)
  );

  const goals = db.prepare("SELECT * FROM goals WHERE user_id = ?").get(req.user.id);
  res.json({ goals });
});

// ================= WORKOUT LIBRARY & LOGS =================
app.get("/api/workouts", requireAuth, (_req, res) => {
  const rows = db.prepare("SELECT * FROM workouts ORDER BY id ASC").all();
  res.json({
    workouts: rows.map((w) => ({
      ...w,
      instructions: JSON.parse(w.instructions_json)
    }))
  });
});

app.get("/api/workout-logs", requireAuth, (req, res) => {
  const rows = db
    .prepare("SELECT * FROM workout_logs WHERE user_id = ? ORDER BY completed_at DESC, id DESC LIMIT 30")
    .all(req.user.id);
  res.json({ logs: rows });
});

app.post("/api/workout-logs", requireAuth, (req, res) => {
  const { workout_id = null, workout_title, category = "Strength", duration_min, calories_burned, notes = "" } =
    req.body || {};

  if (!workout_title || !Number(duration_min)) {
    return res.status(400).json({ error: "workout_title and duration_min are required." });
  }

  const result = db
    .prepare(
      `INSERT INTO workout_logs (user_id, workout_id, workout_title, category, duration_min, calories_burned, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user.id,
      workout_id ? Number(workout_id) : null,
      String(workout_title).trim(),
      category,
      Number(duration_min),
      Number(calories_burned) || Math.round(Number(duration_min) * 8),
      String(notes || "")
    );

  const created = db
    .prepare("SELECT * FROM workout_logs WHERE id = ?")
    .get(Number(result.lastInsertRowid));
  res.status(201).json({ log: created });
});

app.delete("/api/workout-logs/:id", requireAuth, (req, res) => {
  const info = db
    .prepare("DELETE FROM workout_logs WHERE id = ? AND user_id = ?")
    .run(Number(req.params.id), req.user.id);
  if (info.changes === 0) return res.status(404).json({ error: "Workout log not found" });
  res.json({ ok: true });
});

// ================= AI COACHING =================
app.get("/api/coach", requireAuth, (req, res) => {
  res.json(generateCoachingInsights(req.user.id));
});

app.post("/api/coach/ask", requireAuth, (req, res) => {
  const { question } = req.body || {};
  if (!String(question || "").trim()) {
    return res.status(400).json({ error: "Question is required." });
  }
  const answer = answerCoachQuestion(req.user.id, question);
  res.json({ answer });
});

// ================= NUTRITION & HYDRATION =================
app.get("/api/nutrition", requireAuth, (req, res) => {
  const date = String(req.query.date || formatDateOffset(0));
  const meals = db
    .prepare("SELECT * FROM nutrition_logs WHERE user_id = ? AND date = ? ORDER BY id DESC")
    .all(req.user.id, date);
  const waterLogs = db
    .prepare("SELECT * FROM water_logs WHERE user_id = ? AND date = ? ORDER BY id DESC")
    .all(req.user.id, date);

  const totals = meals.reduce(
    (acc, m) => {
      acc.calories += m.calories;
      acc.protein_g += m.protein_g;
      acc.carbs_g += m.carbs_g;
      acc.fat_g += m.fat_g;
      return acc;
    },
    { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 }
  );
  const waterTotalMl = waterLogs.reduce((sum, w) => sum + w.amount_ml, 0);

  res.json({ date, meals, waterLogs, totals, waterTotalMl });
});

app.post("/api/nutrition", requireAuth, (req, res) => {
  const {
    date = formatDateOffset(0),
    meal_type = "Lunch",
    food_name,
    calories,
    protein_g = 0,
    carbs_g = 0,
    fat_g = 0
  } = req.body || {};

  if (!food_name || calories === undefined) {
    return res.status(400).json({ error: "food_name and calories are required." });
  }

  const result = db
    .prepare(
      `INSERT INTO nutrition_logs (user_id, date, meal_type, food_name, calories, protein_g, carbs_g, fat_g)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user.id,
      date,
      meal_type,
      String(food_name).trim(),
      Number(calories) || 0,
      Number(protein_g) || 0,
      Number(carbs_g) || 0,
      Number(fat_g) || 0
    );

  const created = db
    .prepare("SELECT * FROM nutrition_logs WHERE id = ?")
    .get(Number(result.lastInsertRowid));
  res.status(201).json({ meal: created });
});

app.delete("/api/nutrition/:id", requireAuth, (req, res) => {
  const info = db
    .prepare("DELETE FROM nutrition_logs WHERE id = ? AND user_id = ?")
    .run(Number(req.params.id), req.user.id);
  if (info.changes === 0) return res.status(404).json({ error: "Meal not found" });
  res.json({ ok: true });
});

app.post("/api/water", requireAuth, (req, res) => {
  const { date = formatDateOffset(0), amount_ml = 250 } = req.body || {};
  const amount = Number(amount_ml);
  if (!amount || amount <= 0) {
    return res.status(400).json({ error: "Positive amount_ml is required." });
  }

  db.prepare("INSERT INTO water_logs (user_id, date, amount_ml) VALUES (?, ?, ?)").run(
    req.user.id,
    date,
    amount
  );
  const total = db
    .prepare("SELECT COALESCE(SUM(amount_ml), 0) AS total FROM water_logs WHERE user_id = ? AND date = ?")
    .get(req.user.id, date).total;

  res.status(201).json({ date, waterTotalMl: total });
});

// ================= WEIGHT MANAGEMENT =================
app.get("/api/weights", requireAuth, (req, res) => {
  const weights = db
    .prepare("SELECT * FROM weight_logs WHERE user_id = ? ORDER BY date DESC, id DESC LIMIT 30")
    .all(req.user.id);
  res.json({ weights });
});

app.post("/api/weights", requireAuth, (req, res) => {
  const { date = formatDateOffset(0), weight_kg, body_fat_pct = null, notes = "" } = req.body || {};
  if (!Number(weight_kg)) {
    return res.status(400).json({ error: "Valid weight_kg is required." });
  }

  const result = db
    .prepare(
      "INSERT INTO weight_logs (user_id, date, weight_kg, body_fat_pct, notes) VALUES (?, ?, ?, ?, ?)"
    )
    .run(
      req.user.id,
      date,
      Number(weight_kg),
      body_fat_pct !== null && body_fat_pct !== "" ? Number(body_fat_pct) : null,
      String(notes || "")
    );

  const created = db
    .prepare("SELECT * FROM weight_logs WHERE id = ?")
    .get(Number(result.lastInsertRowid));
  res.status(201).json({ weight: created });
});

app.delete("/api/weights/:id", requireAuth, (req, res) => {
  const info = db
    .prepare("DELETE FROM weight_logs WHERE id = ? AND user_id = ?")
    .run(Number(req.params.id), req.user.id);
  if (info.changes === 0) return res.status(404).json({ error: "Weight log not found" });
  res.json({ ok: true });
});

// ================= PROGRESS REPORTS & ACHIEVEMENTS =================
app.get("/api/progress", requireAuth, (req, res) => {
  const activities = db
    .prepare("SELECT * FROM activity_logs WHERE user_id = ? ORDER BY date ASC LIMIT 14")
    .all(req.user.id);
  const weights = db
    .prepare("SELECT * FROM weight_logs WHERE user_id = ? ORDER BY date ASC LIMIT 14")
    .all(req.user.id);
  const workoutCount = db
    .prepare("SELECT COUNT(*) AS count FROM workout_logs WHERE user_id = ?")
    .get(req.user.id).count;
  const routeCount = db
    .prepare("SELECT COUNT(*) AS count FROM gps_routes WHERE user_id = ?")
    .get(req.user.id).count;
  const journalCount = db
    .prepare("SELECT COUNT(*) AS count FROM health_journal WHERE user_id = ?")
    .get(req.user.id).count;
  const goals = db.prepare("SELECT * FROM goals WHERE user_id = ?").get(req.user.id);

  const totalSteps = activities.reduce((sum, a) => sum + a.steps, 0);
  const totalCalories = activities.reduce((sum, a) => sum + a.calories_burned, 0);
  const maxSteps = activities.reduce((m, a) => Math.max(m, a.steps), 0);
  const bestSleep = activities.reduce((m, a) => Math.max(m, a.sleep_hours), 0);

  const achievements = [
    {
      id: "first-10k",
      title: "10K Step Club",
      icon: "👟",
      description: "Hit 10,000+ steps in a single day",
      progress: Math.min(100, Math.round((maxSteps / 10000) * 100)),
      unlocked: maxSteps >= 10000
    },
    {
      id: "50k-total",
      title: "50K Stride Master",
      icon: "🔥",
      description: "Accumulate 50,000 tracked steps",
      progress: Math.min(100, Math.round((totalSteps / 50000) * 100)),
      unlocked: totalSteps >= 50000
    },
    {
      id: "sleep-champ",
      title: "Deep Rest Champion",
      icon: "🌙",
      description: "Log 8+ hours of restorative sleep",
      progress: Math.min(100, Math.round((bestSleep / 8) * 100)),
      unlocked: bestSleep >= 8
    },
    {
      id: "workout-warrior",
      title: "Workout Warrior",
      icon: "🏋️",
      description: "Complete 2+ guided workouts",
      progress: Math.min(100, Math.round((workoutCount / 2) * 100)),
      unlocked: workoutCount >= 2
    },
    {
      id: "route-explorer",
      title: "GPS Explorer",
      icon: "🗺️",
      description: "Map 2+ outdoor running or cycling routes",
      progress: Math.min(100, Math.round((routeCount / 2) * 100)),
      unlocked: routeCount >= 2
    },
    {
      id: "mindful-logger",
      title: "Mindful Tracker",
      icon: "📓",
      description: "Record 2+ health journal reflections",
      progress: Math.min(100, Math.round((journalCount / 2) * 100)),
      unlocked: journalCount >= 2
    }
  ];

  // Leaderboard based on today's steps across users
  const today = formatDateOffset(0);
  const leaderboard = db
    .prepare(
      `SELECT u.id, u.name, u.avatar_emoji, COALESCE(MAX(a.steps), 0) AS steps, COALESCE(MAX(a.calories_burned), 0) AS calories
       FROM users u
       LEFT JOIN activity_logs a ON a.user_id = u.id AND a.date = ?
       GROUP BY u.id
       ORDER BY steps DESC, u.id ASC
       LIMIT 10`
    )
    .all(today);

  res.json({
    summary: {
      totalSteps,
      totalCalories,
      workoutCount,
      routeCount,
      avgSleep: activities.length
        ? Number((activities.reduce((s, a) => s + a.sleep_hours, 0) / activities.length).toFixed(1))
        : 0
    },
    goals,
    activities,
    weights,
    achievements,
    leaderboard
  });
});

// ================= COMMUNITY =================
app.get("/api/community", requireAuth, (req, res) => {
  const posts = db
    .prepare(
      `SELECT p.*,
        EXISTS(SELECT 1 FROM community_likes l WHERE l.post_id = p.id AND l.user_id = ?) AS liked_by_me
       FROM community_posts p
       ORDER BY p.id DESC
       LIMIT 30`
    )
    .all(req.user.id);
  res.json({ posts });
});

app.post("/api/community", requireAuth, (req, res) => {
  const { content, activity_badge = "" } = req.body || {};
  if (!String(content || "").trim()) {
    return res.status(400).json({ error: "Post content is required." });
  }

  const result = db
    .prepare(
      `INSERT INTO community_posts (user_id, author_name, author_avatar, content, activity_badge)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(
      req.user.id,
      req.user.name,
      req.user.avatar_emoji || "🏃",
      String(content).trim(),
      String(activity_badge || "").trim()
    );

  const created = db
    .prepare("SELECT *, 0 AS liked_by_me FROM community_posts WHERE id = ?")
    .get(Number(result.lastInsertRowid));
  res.status(201).json({ post: created });
});

app.post("/api/community/:id/like", requireAuth, (req, res) => {
  const postId = Number(req.params.id);
  const post = db.prepare("SELECT * FROM community_posts WHERE id = ?").get(postId);
  if (!post) return res.status(404).json({ error: "Post not found" });

  const existingLike = db
    .prepare("SELECT id FROM community_likes WHERE post_id = ? AND user_id = ?")
    .get(postId, req.user.id);

  if (existingLike) {
    db.prepare("DELETE FROM community_likes WHERE id = ?").run(existingLike.id);
    db.prepare("UPDATE community_posts SET likes_count = MAX(0, likes_count - 1) WHERE id = ?").run(postId);
  } else {
    db.prepare("INSERT INTO community_likes (post_id, user_id) VALUES (?, ?)").run(postId, req.user.id);
    db.prepare("UPDATE community_posts SET likes_count = likes_count + 1 WHERE id = ?").run(postId);
  }

  const updated = db
    .prepare(
      `SELECT p.*,
        EXISTS(SELECT 1 FROM community_likes l WHERE l.post_id = p.id AND l.user_id = ?) AS liked_by_me
       FROM community_posts p WHERE p.id = ?`
    )
    .get(req.user.id, postId);
  res.json({ post: updated });
});

app.delete("/api/community/:id", requireAuth, (req, res) => {
  const info = db
    .prepare("DELETE FROM community_posts WHERE id = ? AND user_id = ?")
    .run(Number(req.params.id), req.user.id);
  if (info.changes === 0) return res.status(404).json({ error: "Post not found or unauthorized" });
  res.json({ ok: true });
});

// ================= INTEGRATIONS & HEALTH JOURNAL =================
app.get("/api/integrations", requireAuth, (req, res) => {
  const rows = db
    .prepare("SELECT * FROM integrations WHERE user_id = ? ORDER BY category DESC, id ASC")
    .all(req.user.id);
  res.json({ integrations: rows });
});

app.post("/api/integrations/:id/toggle", requireAuth, (req, res) => {
  const row = db
    .prepare("SELECT * FROM integrations WHERE id = ? AND user_id = ?")
    .get(Number(req.params.id), req.user.id);
  if (!row) return res.status(404).json({ error: "Integration not found" });

  const nextConnected = row.connected ? 0 : 1;
  const now = nextConnected ? new Date().toISOString() : row.last_synced_at;
  const summary = nextConnected
    ? `${row.provider} linked & ready to sync`
    : "Disconnected";

  db.prepare(
    "UPDATE integrations SET connected = ?, last_synced_at = ?, metrics_summary = ? WHERE id = ?"
  ).run(nextConnected, now, summary, row.id);

  const updated = db.prepare("SELECT * FROM integrations WHERE id = ?").get(row.id);
  res.json({ integration: updated });
});

app.post("/api/integrations/:id/sync", requireAuth, (req, res) => {
  const row = db
    .prepare("SELECT * FROM integrations WHERE id = ? AND user_id = ?")
    .get(Number(req.params.id), req.user.id);
  if (!row) return res.status(404).json({ error: "Integration not found" });
  if (!row.connected) {
    return res.status(400).json({ error: "Connect this device or app before syncing." });
  }

  const today = formatDateOffset(0);
  const deltaSteps = 650 + Math.floor(Math.random() * 900);
  const deltaDist = Number((deltaSteps * 0.00076).toFixed(2));
  const deltaCal = Math.round(deltaSteps * 0.045);
  const deltaActive = Math.max(5, Math.round(deltaSteps / 115));

  const todayRow = db
    .prepare("SELECT * FROM activity_logs WHERE user_id = ? AND date = ? ORDER BY id DESC LIMIT 1")
    .get(req.user.id, today);

  if (todayRow) {
    db.prepare(
      `UPDATE activity_logs
       SET steps = steps + ?, distance_km = ROUND(distance_km + ?, 2), calories_burned = calories_burned + ?,
           active_minutes = active_minutes + ?, source = ?
       WHERE id = ?`
    ).run(deltaSteps, deltaDist, deltaCal, deltaActive, row.provider, todayRow.id);
  } else {
    db.prepare(
      `INSERT INTO activity_logs
        (user_id, date, steps, distance_km, calories_burned, active_minutes, avg_heart_rate, resting_heart_rate, sleep_hours, sleep_quality, source)
       VALUES (?, ?, ?, ?, ?, ?, 126, 59, 7.8, 86, ?)`
    ).run(req.user.id, today, deltaSteps, deltaDist, deltaCal, deltaActive, row.provider);
  }

  const now = new Date().toISOString();
  const summary = `Synced +${deltaSteps.toLocaleString()} steps & HR telemetry`;
  db.prepare(
    "UPDATE integrations SET last_synced_at = ?, metrics_summary = ? WHERE id = ?"
  ).run(now, summary, row.id);

  const updated = db.prepare("SELECT * FROM integrations WHERE id = ?").get(row.id);
  res.json({ integration: updated, syncedSteps: deltaSteps });
});

app.get("/api/journal", requireAuth, (req, res) => {
  const entries = db
    .prepare("SELECT * FROM health_journal WHERE user_id = ? ORDER BY date DESC, id DESC LIMIT 30")
    .all(req.user.id);
  res.json({ entries });
});

app.post("/api/journal", requireAuth, (req, res) => {
  const { date = formatDateOffset(0), mood = "Good", energy_level = 4, symptoms = "", notes } =
    req.body || {};
  if (!String(notes || "").trim()) {
    return res.status(400).json({ error: "Journal notes are required." });
  }

  const result = db
    .prepare(
      "INSERT INTO health_journal (user_id, date, mood, energy_level, symptoms, notes) VALUES (?, ?, ?, ?, ?, ?)"
    )
    .run(
      req.user.id,
      date,
      mood,
      Math.min(5, Math.max(1, Number(energy_level) || 4)),
      String(symptoms || "").trim(),
      String(notes).trim()
    );

  const created = db
    .prepare("SELECT * FROM health_journal WHERE id = ?")
    .get(Number(result.lastInsertRowid));
  res.status(201).json({ entry: created });
});

app.delete("/api/journal/:id", requireAuth, (req, res) => {
  const info = db
    .prepare("DELETE FROM health_journal WHERE id = ? AND user_id = ?")
    .run(Number(req.params.id), req.user.id);
  if (info.changes === 0) return res.status(404).json({ error: "Journal entry not found" });
  res.json({ ok: true });
});

// ================= DATA EXPORT =================
app.get("/api/export", requireAuth, (req, res) => {
  const payload = {
    exportedAt: new Date().toISOString(),
    user: req.user,
    goals: db.prepare("SELECT * FROM goals WHERE user_id = ?").get(req.user.id),
    activities: db.prepare("SELECT * FROM activity_logs WHERE user_id = ? ORDER BY date DESC").all(req.user.id),
    routes: db.prepare("SELECT * FROM gps_routes WHERE user_id = ? ORDER BY date DESC").all(req.user.id),
    workoutLogs: db.prepare("SELECT * FROM workout_logs WHERE user_id = ? ORDER BY completed_at DESC").all(req.user.id),
    nutrition: db.prepare("SELECT * FROM nutrition_logs WHERE user_id = ? ORDER BY date DESC").all(req.user.id),
    water: db.prepare("SELECT * FROM water_logs WHERE user_id = ? ORDER BY date DESC").all(req.user.id),
    weights: db.prepare("SELECT * FROM weight_logs WHERE user_id = ? ORDER BY date DESC").all(req.user.id),
    journal: db.prepare("SELECT * FROM health_journal WHERE user_id = ? ORDER BY date DESC").all(req.user.id),
    integrations: db.prepare("SELECT * FROM integrations WHERE user_id = ?").all(req.user.id)
  };
  res.json(payload);
});

// API 404 JSON fallback
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API route not found" });
});

// Global error handler
app.use((err, _req, res, _next) => {
  console.error("Unhandled API error:", err);
  res.status(err.status || 500).json({ error: err.message || "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`Fitness Pro API listening on http://localhost:${PORT}`);
});
