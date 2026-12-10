import { db, formatDateOffset } from "./db.js";

export function buildUserMetricsSnapshot(userId) {
  const today = formatDateOffset(0);
  const weekAgo = formatDateOffset(-6);

  const goals = db.prepare("SELECT * FROM goals WHERE user_id = ?").get(userId) || {
    daily_steps: 10000,
    target_weight_kg: 70,
    daily_calories_out: 600,
    daily_calories_in: 2200,
    daily_water_ml: 2500,
    daily_sleep_hours: 8,
    weekly_workouts: 4
  };

  const recentActivities = db
    .prepare(
      "SELECT * FROM activity_logs WHERE user_id = ? AND date >= ? ORDER BY date DESC"
    )
    .all(userId, weekAgo);

  const todayActivity = recentActivities.find((a) => a.date === today) || {
    steps: 0,
    distance_km: 0,
    calories_burned: 0,
    active_minutes: 0,
    avg_heart_rate: 72,
    resting_heart_rate: 60,
    sleep_hours: 0,
    sleep_quality: 0
  };

  const avgSteps = recentActivities.length
    ? Math.round(recentActivities.reduce((sum, a) => sum + a.steps, 0) / recentActivities.length)
    : 0;
  const avgSleep = recentActivities.length
    ? Number(
        (
          recentActivities.reduce((sum, a) => sum + a.sleep_hours, 0) / recentActivities.length
        ).toFixed(1)
      )
    : 0;
  const avgRhr = recentActivities.length
    ? Math.round(
        recentActivities.reduce((sum, a) => sum + a.resting_heart_rate, 0) /
          recentActivities.length
      )
    : 60;

  const waterRow = db
    .prepare("SELECT COALESCE(SUM(amount_ml), 0) AS total FROM water_logs WHERE user_id = ? AND date = ?")
    .get(userId, today);
  const todayWater = waterRow ? waterRow.total : 0;

  const nutritionRow = db
    .prepare(
      `SELECT COALESCE(SUM(calories), 0) AS calories,
              COALESCE(SUM(protein_g), 0) AS protein_g
       FROM nutrition_logs WHERE user_id = ? AND date = ?`
    )
    .get(userId, today);

  const weeklyWorkoutCount = db
    .prepare(
      "SELECT COUNT(*) AS count FROM workout_logs WHERE user_id = ? AND substr(completed_at, 1, 10) >= ?"
    )
    .get(userId, weekAgo).count;

  const latestWeights = db
    .prepare("SELECT weight_kg, date FROM weight_logs WHERE user_id = ? ORDER BY date DESC, id DESC LIMIT 2")
    .all(userId);

  const latestJournal = db
    .prepare("SELECT mood, energy_level, symptoms FROM health_journal WHERE user_id = ? ORDER BY date DESC, id DESC LIMIT 1")
    .get(userId);

  return {
    goals,
    todayActivity,
    avgSteps,
    avgSleep,
    avgRhr,
    todayWater,
    todayCaloriesIn: nutritionRow?.calories || 0,
    todayProteinG: Math.round(nutritionRow?.protein_g || 0),
    weeklyWorkoutCount,
    latestWeight: latestWeights[0]?.weight_kg ?? null,
    prevWeight: latestWeights[1]?.weight_kg ?? null,
    latestJournal
  };
}

export function generateCoachingInsights(userId) {
  const s = buildUserMetricsSnapshot(userId);
  const insights = [];

  // Steps analysis
  const stepsPct = Math.round((s.todayActivity.steps / Math.max(1, s.goals.daily_steps)) * 100);
  if (stepsPct >= 100) {
    insights.push({
      id: "steps-hit",
      category: "Activity",
      priority: "positive",
      title: "Daily Step Goal Achieved!",
      message: `You've reached ${s.todayActivity.steps.toLocaleString()} steps today (${stepsPct}% of goal). Consider a light 10-min evening mobility cool-down.`
    });
  } else {
    const remaining = Math.max(0, s.goals.daily_steps - s.todayActivity.steps);
    const estWalkMin = Math.max(5, Math.round(remaining / 105));
    insights.push({
      id: "steps-gap",
      category: "Activity",
      priority: "action",
      title: `${remaining.toLocaleString()} Steps to Daily Target`,
      message: `A brisk ${estWalkMin}-minute walk will close today's gap and keep your 7-day average (${s.avgSteps.toLocaleString()} steps/day) trending upward.`
    });
  }

  // Sleep & recovery
  if (s.avgSleep > 0 && s.avgSleep < s.goals.daily_sleep_hours - 0.5) {
    insights.push({
      id: "sleep-recovery",
      category: "Recovery",
      priority: "warning",
      title: "Prioritize Sleep Recovery Tonight",
      message: `Your 7-day sleep average is ${s.avgSleep}h against your ${s.goals.daily_sleep_hours}h goal. Swap high-intensity intervals for Zone 2 cardio or Yoga Flow today.`
    });
  } else {
    insights.push({
      id: "sleep-optimal",
      category: "Recovery",
      priority: "positive",
      title: "Strong Cardiovascular Readiness",
      message: `With ${s.avgSleep || s.goals.daily_sleep_hours}h average sleep and ${s.avgRhr} bpm resting heart rate, your body is well-primed for strength or HIIT work.`
    });
  }

  // Hydration & nutrition
  const waterPct = Math.round((s.todayWater / Math.max(1, s.goals.daily_water_ml)) * 100);
  if (waterPct < 70) {
    const mlLeft = Math.max(0, s.goals.daily_water_ml - s.todayWater);
    insights.push({
      id: "hydration",
      category: "Nutrition",
      priority: "action",
      title: "Hydration Check-in",
      message: `You're at ${s.todayWater} ml (${waterPct}%). Drink ~${mlLeft} ml across the rest of the day to support muscle recovery and focus.`
    });
  }

  // Workout cadence
  if (s.weeklyWorkoutCount < s.goals.weekly_workouts) {
    const left = s.goals.weekly_workouts - s.weeklyWorkoutCount;
    insights.push({
      id: "workouts-cadence",
      category: "Training",
      priority: "action",
      title: `${left} Workout${left > 1 ? "s" : ""} Remaining This Week`,
      message: `You've logged ${s.weeklyWorkoutCount}/${s.goals.weekly_workouts} workouts over the last 7 days. Try "Full-Body Kettlebell Power" or "Zone 2 Endurance Run" from your library.`
    });
  } else {
    insights.push({
      id: "workouts-complete",
      category: "Training",
      priority: "positive",
      title: "Weekly Training Target Complete",
      message: `You completed ${s.weeklyWorkoutCount} sessions this week! Focus on protein intake (${s.todayProteinG}g today) and active recovery.`
    });
  }

  // Recommended workout based on journal/sleep
  const lowEnergy = s.latestJournal && (s.latestJournal.energy_level <= 2 || s.latestJournal.mood === "Sore");
  const recommendedCategory = lowEnergy ? "Flexibility" : s.avgSleep < 7 ? "Cardio" : "Strength";
  const recommendedWorkout =
    db.prepare("SELECT * FROM workouts WHERE category = ? LIMIT 1").get(recommendedCategory) ||
    db.prepare("SELECT * FROM workouts LIMIT 1").get();

  return {
    readinessScore: Math.min(
      98,
      Math.max(
        52,
        Math.round(
          (Math.min(1, s.avgSleep / Math.max(1, s.goals.daily_sleep_hours)) * 40) +
            (Math.min(1, s.todayWater / Math.max(1, s.goals.daily_water_ml)) * 25) +
            (Math.min(1, s.avgSteps / Math.max(1, s.goals.daily_steps)) * 35)
        )
      )
    ),
    snapshot: s,
    insights,
    recommendedWorkout: recommendedWorkout
      ? {
          ...recommendedWorkout,
          instructions: JSON.parse(recommendedWorkout.instructions_json)
        }
      : null
  };
}

export function answerCoachQuestion(userId, question) {
  const q = String(question || "").toLowerCase();
  const { readinessScore, snapshot, recommendedWorkout } = generateCoachingInsights(userId);

  if (q.includes("sleep") || q.includes("tired") || q.includes("recover")) {
    return `Your 7-day average sleep is ${snapshot.avgSleep}h (goal: ${snapshot.goals.daily_sleep_hours}h) and your resting HR is ${snapshot.avgRhr} bpm. Readiness is ${readinessScore}/100. Keep screens dim 45 minutes before bed, hydrate early in the day, and opt for ${recommendedWorkout?.title || "light mobility"} if you feel fatigued.`;
  }

  if (q.includes("weight") || q.includes("calorie") || q.includes("protein") || q.includes("eat") || q.includes("meal")) {
    const wt = snapshot.latestWeight ? `${snapshot.latestWeight} kg` : "not logged yet";
    return `Your latest weight is ${wt} (target: ${snapshot.goals.target_weight_kg} kg). Today you've logged ${snapshot.todayCaloriesIn} kcal (target: ${snapshot.goals.daily_calories_in} kcal) and ${snapshot.todayProteinG}g protein. Aim for ~1.6-2.0g protein per kg of target weight to preserve lean muscle.`;
  }

  if (q.includes("water") || q.includes("hydrat")) {
    return `You've logged ${snapshot.todayWater} ml of water today toward your ${snapshot.goals.daily_water_ml} ml goal. Drinking 300-500 ml right before and after training helps keep heart rate drift low.`;
  }

  if (q.includes("workout") || q.includes("train") || q.includes("exercise")) {
    return `You've completed ${snapshot.weeklyWorkoutCount} of ${snapshot.goals.weekly_workouts} weekly workouts with a readiness score of ${readinessScore}/100. Today I recommend "${recommendedWorkout?.title || "Zone 2 Endurance Run"}" (${recommendedWorkout?.duration_min || 35} min, ~${recommendedWorkout?.calories_est || 320} kcal).`;
  }

  return `Readiness Score: ${readinessScore}/100. Today you're at ${snapshot.todayActivity.steps.toLocaleString()}/${snapshot.goals.daily_steps.toLocaleString()} steps, ${snapshot.todayWater}/${snapshot.goals.daily_water_ml} ml water, and ${snapshot.todayCaloriesIn}/${snapshot.goals.daily_calories_in} kcal intake. Ask me about your workouts, sleep recovery, hydration, or nutrition!`;
}
