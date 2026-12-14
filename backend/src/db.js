import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const backendRoot = path.resolve(__dirname, "..");
const dataDir = path.join(backendRoot, "data");
const rawDbPath = process.env.FITNESS_DB_PATH;
export const dbPath = rawDbPath
  ? path.isAbsolute(rawDbPath)
    ? rawDbPath
    : path.resolve(backendRoot, rawDbPath)
  : path.join(dataDir, "fitness-pro.db");
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
export const db = new DatabaseSync(dbPath);

db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

export function getDatabaseStatus() {
  db.exec("SELECT 1");
  const users = db.prepare("SELECT COUNT(*) AS count FROM users").get().count;
  const workouts = db.prepare("SELECT COUNT(*) AS count FROM workouts").get().count;
  return {
    connected: true,
    engine: "sqlite",
    path: dbPath,
    users,
    workouts
  };
}

export function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { hash, salt };
}

export function verifyPassword(password, salt, expectedHash) {
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, "hex");
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function formatDateOffset(daysOffset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      height_cm REAL DEFAULT 175,
      age INTEGER DEFAULT 28,
      avatar_emoji TEXT DEFAULT '🏃',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      daily_steps INTEGER DEFAULT 10000,
      target_weight_kg REAL DEFAULT 70,
      daily_calories_out INTEGER DEFAULT 600,
      daily_calories_in INTEGER DEFAULT 2200,
      daily_water_ml INTEGER DEFAULT 2500,
      daily_sleep_hours REAL DEFAULT 8,
      weekly_workouts INTEGER DEFAULT 4,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      steps INTEGER NOT NULL DEFAULT 0,
      distance_km REAL NOT NULL DEFAULT 0,
      calories_burned INTEGER NOT NULL DEFAULT 0,
      active_minutes INTEGER NOT NULL DEFAULT 0,
      avg_heart_rate INTEGER NOT NULL DEFAULT 72,
      resting_heart_rate INTEGER NOT NULL DEFAULT 60,
      sleep_hours REAL NOT NULL DEFAULT 7.5,
      sleep_quality INTEGER NOT NULL DEFAULT 80,
      source TEXT DEFAULT 'Manual',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS gps_routes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      activity_type TEXT NOT NULL DEFAULT 'Run',
      date TEXT NOT NULL,
      distance_km REAL NOT NULL,
      duration_min INTEGER NOT NULL,
      avg_speed_kmh REAL NOT NULL,
      elevation_m INTEGER NOT NULL DEFAULT 0,
      calories INTEGER NOT NULL DEFAULT 0,
      waypoints_json TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS workouts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      duration_min INTEGER NOT NULL,
      calories_est INTEGER NOT NULL,
      equipment TEXT NOT NULL,
      instructions_json TEXT NOT NULL,
      video_tip TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS workout_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      workout_id INTEGER,
      workout_title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Strength',
      duration_min INTEGER NOT NULL,
      calories_burned INTEGER NOT NULL,
      notes TEXT DEFAULT '',
      completed_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS nutrition_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      meal_type TEXT NOT NULL,
      food_name TEXT NOT NULL,
      calories INTEGER NOT NULL,
      protein_g REAL NOT NULL DEFAULT 0,
      carbs_g REAL NOT NULL DEFAULT 0,
      fat_g REAL NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS water_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      amount_ml INTEGER NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS weight_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      weight_kg REAL NOT NULL,
      body_fat_pct REAL,
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS health_journal (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      mood TEXT NOT NULL,
      energy_level INTEGER NOT NULL DEFAULT 4,
      symptoms TEXT DEFAULT '',
      notes TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS integrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      provider TEXT NOT NULL,
      category TEXT NOT NULL,
      connected INTEGER NOT NULL DEFAULT 0,
      last_synced_at TEXT,
      metrics_summary TEXT DEFAULT '',
      UNIQUE(user_id, provider),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS community_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      author_name TEXT NOT NULL,
      author_avatar TEXT NOT NULL DEFAULT '🏃',
      content TEXT NOT NULL,
      activity_badge TEXT DEFAULT '',
      likes_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS community_likes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      UNIQUE(post_id, user_id),
      FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_activity_user_date ON activity_logs(user_id, date);
    CREATE INDEX IF NOT EXISTS idx_nutrition_user_date ON nutrition_logs(user_id, date);
    CREATE INDEX IF NOT EXISTS idx_water_user_date ON water_logs(user_id, date);
    CREATE INDEX IF NOT EXISTS idx_weight_user_date ON weight_logs(user_id, date);
    CREATE INDEX IF NOT EXISTS idx_journal_user_date ON health_journal(user_id, date);
  `);

  seedWorkouts();
  seedDemoAccount();
}

function seedWorkouts() {
  const workouts = [
    {
      title: "Full-Body Kettlebell Power",
      category: "Strength",
      difficulty: "Intermediate",
      duration_min: 35,
      calories_est: 340,
      equipment: "Kettlebell / Dumbbell",
      instructions: [
        "5 min dynamic hip & shoulder warm-up",
        "4 rounds: 15 Kettlebell Swings + 10 Goblet Squats",
        "3 rounds: 8 Single-Arm Presses per side + 12 Bent-Over Rows",
        "4 min core finisher & hamstring stretch"
      ],
      video_tip: "Drive swings from your hips rather than lifting with your lower back."
    },
    {
      title: "HIIT Metabolic Burner",
      category: "HIIT",
      difficulty: "Advanced",
      duration_min: 25,
      calories_est: 320,
      equipment: "Bodyweight Only",
      instructions: [
        "3 min jumping jacks & high knees warm-up",
        "40s work / 20s rest x 4 rounds: Burpees, Mountain Climbers, Squat Jumps, Plank Jacks",
        "2 min walking recovery & deep breathing"
      ],
      video_tip: "Land softly with bent knees on jump squats to protect joints."
    },
    {
      title: "Zone 2 Endurance Run",
      category: "Cardio",
      difficulty: "Beginner",
      duration_min: 40,
      calories_est: 390,
      equipment: "Running Shoes",
      instructions: [
        "5 min brisk walk & ankle mobility",
        "30 min steady conversational-pace jog (130-145 BPM)",
        "5 min cool-down walk & calf stretches"
      ],
      video_tip: "Keep cadence quick (~170 spm) and shoulders relaxed."
    },
    {
      title: "Morning Mobility & Yoga Flow",
      category: "Flexibility",
      difficulty: "Beginner",
      duration_min: 20,
      calories_est: 110,
      equipment: "Yoga Mat",
      instructions: [
        "Cat-Cow & Thoracic Rotations (4 min)",
        "Sun Salutation A & B slow flow (10 min)",
        "Pigeon Pose, Child's Pose & Box Breathing (6 min)"
      ],
      video_tip: "Sync every movement transition with a slow nasal inhale or exhale."
    },
    {
      title: "Upper Body Push & Pull",
      category: "Strength",
      difficulty: "Intermediate",
      duration_min: 45,
      calories_est: 310,
      equipment: "Dumbbells & Pull-up Bar",
      instructions: [
        "Warm-up band pull-aparts & scapular push-ups",
        "4x10 Dumbbell Bench Press superset with 4x10 Dumbbell Rows",
        "3x12 Overhead Shoulder Press superset with 3x10 Hammer Curls",
        "3x45s Dead Hang & chest doorway stretch"
      ],
      video_tip: "Control the eccentric lowering phase for 2 full seconds."
    },
    {
      title: "Core Stability & Posture",
      category: "Core",
      difficulty: "Beginner",
      duration_min: 18,
      calories_est: 135,
      equipment: "Yoga Mat",
      instructions: [
        "3x10 Dead Bugs (slow controlled leg extensions)",
        "3x30s Forearm Plank + 20s Side Plank each side",
        "3x12 Glute Bridges with 2-second squeeze at top"
      ],
      video_tip: "Press your lower back gently into the mat during Dead Bugs."
    },
    {
      title: "Cycling Hill Climb Intervals",
      category: "Cardio",
      difficulty: "Advanced",
      duration_min: 50,
      calories_est: 520,
      equipment: "Road / Stationary Bike",
      instructions: [
        "10 min progressive warm-up spin (85-95 RPM)",
        "5x4 min high-resistance climb intervals @ 70 RPM with 2 min easy spin",
        "10 min flat cadence cool-down"
      ],
      video_tip: "Keep your upper body stable and pull smoothly through the pedal stroke."
    },
    {
      title: "Lower Body Athletic Power",
      category: "Strength",
      difficulty: "Intermediate",
      duration_min: 40,
      calories_est: 360,
      equipment: "Barbell or Dumbbells",
      instructions: [
        "5 min glute activation & bodyweight lunges",
        "4x8 Romanian Deadlifts + 4x10 Bulgarian Split Squats",
        "3x15 Standing Calf Raises & hip flexor stretch"
      ],
      video_tip: "Hinge back into your hips on RDLs until you feel a clean hamstring stretch."
    }
  ];

  const stmt = db.prepare(`
    INSERT OR IGNORE INTO workouts
      (title, category, difficulty, duration_min, calories_est, equipment, instructions_json, video_tip)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const w of workouts) {
    stmt.run(
      w.title,
      w.category,
      w.difficulty,
      w.duration_min,
      w.calories_est,
      w.equipment,
      JSON.stringify(w.instructions),
      w.video_tip
    );
  }
}

export function seedDefaultIntegrations(userId) {
  const providers = [
    { provider: "Apple Watch", category: "wearable", connected: 1, summary: "Steps, HR & Sleep synced" },
    { provider: "Garmin Forerunner", category: "wearable", connected: 0, summary: "GPS & VO2 Max ready" },
    { provider: "Fitbit Charge", category: "wearable", connected: 0, summary: "Ready to pair" },
    { provider: "Apple Health", category: "app", connected: 1, summary: "Bi-directional sync active" },
    { provider: "Google Fit", category: "app", connected: 0, summary: "Connect Google Fit account" }
  ];

  const stmt = db.prepare(`
    INSERT OR IGNORE INTO integrations (user_id, provider, category, connected, last_synced_at, metrics_summary)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const now = new Date().toISOString();
  for (const p of providers) {
    stmt.run(userId, p.provider, p.category, p.connected, p.connected ? now : null, p.summary);
  }
}

function seedDemoAccount() {
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get("alex@fitnesspro.app");
  if (existing) return;

  const { hash, salt } = hashPassword("demo1234");
  const result = db
    .prepare(
      "INSERT INTO users (name, email, password_hash, salt, height_cm, age, avatar_emoji) VALUES (?, ?, ?, ?, ?, ?, ?)"
    )
    .run("Alex Rivera", "alex@fitnesspro.app", hash, salt, 178, 29, "🏃");

  const userId = Number(result.lastInsertRowid);

  db.prepare(
    `INSERT INTO goals (user_id, daily_steps, target_weight_kg, daily_calories_out, daily_calories_in, daily_water_ml, daily_sleep_hours, weekly_workouts)
     VALUES (?, 10000, 72.5, 600, 2200, 2500, 8, 5)`
  ).run(userId);

  const activitySeed = [
    { offset: -6, steps: 8420, dist: 6.3, cal: 490, active: 46, hr: 124, rhr: 61, sleep: 7.2, sq: 78, source: "Apple Watch" },
    { offset: -5, steps: 11240, dist: 8.5, cal: 650, active: 64, hr: 136, rhr: 60, sleep: 7.8, sq: 85, source: "Apple Watch" },
    { offset: -4, steps: 9650, dist: 7.2, cal: 540, active: 52, hr: 128, rhr: 60, sleep: 6.9, sq: 74, source: "Apple Watch" },
    { offset: -3, steps: 12480, dist: 9.4, cal: 720, active: 72, hr: 141, rhr: 59, sleep: 8.1, sq: 90, source: "Apple Watch" },
    { offset: -2, steps: 7890, dist: 5.9, cal: 430, active: 39, hr: 118, rhr: 59, sleep: 7.6, sq: 83, source: "Apple Health" },
    { offset: -1, steps: 10850, dist: 8.2, cal: 635, active: 61, hr: 134, rhr: 58, sleep: 8.3, sq: 92, source: "Apple Watch" },
    { offset: 0, steps: 7640, dist: 5.8, cal: 465, active: 45, hr: 129, rhr: 58, sleep: 7.7, sq: 86, source: "Apple Watch" }
  ];

  const actStmt = db.prepare(`
    INSERT INTO activity_logs
      (user_id, date, steps, distance_km, calories_burned, active_minutes, avg_heart_rate, resting_heart_rate, sleep_hours, sleep_quality, source)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const a of activitySeed) {
    actStmt.run(
      userId,
      formatDateOffset(a.offset),
      a.steps,
      a.dist,
      a.cal,
      a.active,
      a.hr,
      a.rhr,
      a.sleep,
      a.sq,
      a.source
    );
  }

  const routesSeed = [
    {
      title: "Riverside Morning 5K",
      type: "Run",
      offset: -1,
      dist: 5.4,
      dur: 28,
      speed: 11.6,
      elev: 42,
      cal: 365,
      waypoints: [
        { x: 10, y: 78, label: "Start" },
        { x: 26, y: 58 },
        { x: 45, y: 42 },
        { x: 65, y: 28, label: "Bridge Peak" },
        { x: 82, y: 46 },
        { x: 90, y: 72, label: "Finish" }
      ]
    },
    {
      title: "City Park Cycling Loop",
      type: "Cycle",
      offset: -3,
      dist: 18.6,
      dur: 46,
      speed: 24.3,
      elev: 135,
      cal: 510,
      waypoints: [
        { x: 12, y: 70, label: "Gate A" },
        { x: 28, y: 24 },
        { x: 56, y: 18, label: "North Hill" },
        { x: 84, y: 36 },
        { x: 74, y: 76 },
        { x: 18, y: 74, label: "Loop End" }
      ]
    }
  ];

  const routeStmt = db.prepare(`
    INSERT INTO gps_routes (user_id, title, activity_type, date, distance_km, duration_min, avg_speed_kmh, elevation_m, calories, waypoints_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const r of routesSeed) {
    routeStmt.run(
      userId,
      r.title,
      r.type,
      formatDateOffset(r.offset),
      r.dist,
      r.dur,
      r.speed,
      r.elev,
      r.cal,
      JSON.stringify(r.waypoints)
    );
  }

  const firstWorkout = db.prepare("SELECT id, title, category, duration_min, calories_est FROM workouts LIMIT 1").get();
  const thirdWorkout = db.prepare("SELECT id, title, category, duration_min, calories_est FROM workouts LIMIT 1 OFFSET 2").get();
  const wlStmt = db.prepare(`
    INSERT INTO workout_logs (user_id, workout_id, workout_title, category, duration_min, calories_burned, notes, completed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  if (firstWorkout) {
    wlStmt.run(
      userId,
      firstWorkout.id,
      firstWorkout.title,
      firstWorkout.category,
      firstWorkout.duration_min,
      firstWorkout.calories_est,
      "Felt strong on kettlebell swings",
      `${formatDateOffset(-1)}T07:45:00.000Z`
    );
  }
  if (thirdWorkout) {
    wlStmt.run(
      userId,
      thirdWorkout.id,
      thirdWorkout.title,
      thirdWorkout.category,
      thirdWorkout.duration_min,
      thirdWorkout.calories_est,
      "Steady Zone 2 heart rate throughout",
      `${formatDateOffset(-3)}T06:50:00.000Z`
    );
  }

  const meals = [
    { meal: "Breakfast", food: "Oats with berries & whey protein", cal: 460, p: 32, c: 58, f: 10 },
    { meal: "Lunch", food: "Grilled chicken quinoa bowl", cal: 640, p: 46, c: 62, f: 20 },
    { meal: "Snack", food: "Greek yogurt & almonds", cal: 240, p: 18, c: 14, f: 12 }
  ];
  const nutStmt = db.prepare(`
    INSERT INTO nutrition_logs (user_id, date, meal_type, food_name, calories, protein_g, carbs_g, fat_g)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const m of meals) {
    nutStmt.run(userId, formatDateOffset(0), m.meal, m.food, m.cal, m.p, m.c, m.f);
  }

  db.prepare("INSERT INTO water_logs (user_id, date, amount_ml) VALUES (?, ?, ?)").run(userId, formatDateOffset(0), 750);
  db.prepare("INSERT INTO water_logs (user_id, date, amount_ml) VALUES (?, ?, ?)").run(userId, formatDateOffset(0), 1000);

  const weights = [
    { offset: -21, w: 76.2, bf: 18.8, note: "Starting baseline" },
    { offset: -14, w: 75.5, bf: 18.4, note: "Consistent 10k steps" },
    { offset: -7, w: 74.8, bf: 18.0, note: "Added Zone 2 runs" },
    { offset: 0, w: 74.1, bf: 17.6, note: "Feeling lean & energized" }
  ];
  const wtStmt = db.prepare(
    "INSERT INTO weight_logs (user_id, date, weight_kg, body_fat_pct, notes) VALUES (?, ?, ?, ?, ?)"
  );
  for (const wt of weights) {
    wtStmt.run(userId, formatDateOffset(wt.offset), wt.w, wt.bf, wt.note);
  }

  db.prepare(
    "INSERT INTO health_journal (user_id, date, mood, energy_level, symptoms, notes) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(userId, formatDateOffset(0), "Energized", 5, "None", "Great morning mobility session, resting HR dropped to 58 bpm.");
  db.prepare(
    "INSERT INTO health_journal (user_id, date, mood, energy_level, symptoms, notes) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(userId, formatDateOffset(-2), "Sore", 3, "Mild calf tightness", "Foam rolled calves after intervals and prioritized 8h sleep.");

  seedDefaultIntegrations(userId);

  // Seed a couple of community peers + posts
  const peerPass = hashPassword("peer1234");
  const maya = db
    .prepare("INSERT INTO users (name, email, password_hash, salt, avatar_emoji) VALUES (?, ?, ?, ?, ?)")
    .run("Maya Lin", "maya@fitnesspro.app", peerPass.hash, peerPass.salt, "🚴");
  const liam = db
    .prepare("INSERT INTO users (name, email, password_hash, salt, avatar_emoji) VALUES (?, ?, ?, ?, ?)")
    .run("Liam Chen", "liam@fitnesspro.app", peerPass.hash, peerPass.salt, "🏋️");

  const mayaId = Number(maya.lastInsertRowid);
  const liamId = Number(liam.lastInsertRowid);

  // Seed some steps for leaderboard peers
  actStmt.run(mayaId, formatDateOffset(0), 11420, 8.9, 640, 62, 134, 56, 8.0, 89, "Garmin Forerunner");
  actStmt.run(liamId, formatDateOffset(0), 9180, 6.8, 530, 50, 128, 60, 7.4, 82, "Fitbit Charge");

  const postStmt = db.prepare(
    "INSERT INTO community_posts (user_id, author_name, author_avatar, content, activity_badge, likes_count) VALUES (?, ?, ?, ?, ?, ?)"
  );
  postStmt.run(
    mayaId,
    "Maya Lin",
    "🚴",
    "Just wrapped up a 20km sunrise cycling ride along the lakefront! Legs feel great.",
    "20km Ride",
    7
  );
  postStmt.run(
    liamId,
    "Liam Chen",
    "🏋️",
    "Hit a new personal best on Full-Body Kettlebell Power today. Stay consistent everyone!",
    "Strength PR",
    5
  );
  postStmt.run(
    userId,
    "Alex Rivera",
    "🏃",
    "6-day streak of hitting sleep & movement goals. Loving the Riverside 5K route!",
    "5K Run",
    4
  );
}
