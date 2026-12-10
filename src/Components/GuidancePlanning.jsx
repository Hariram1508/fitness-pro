import { useEffect, useState } from "react";
import {
  Bot,
  CheckCircle2,
  Droplets,
  Dumbbell,
  Scale,
  Send,
  Target,
  Trash2,
  Utensils
} from "lucide-react";
import { apiRequest } from "../api";

export default function GuidancePlanning({ user, goals, onGoalsUpdated, onDataChanged }) {
  const [subTab, setSubTab] = useState("coach");
  const [coachData, setCoachData] = useState(null);
  const [question, setQuestion] = useState("");
  const [coachReply, setCoachReply] = useState("");
  const [askingCoach, setAskingCoach] = useState(false);

  const [goalForm, setGoalForm] = useState(
    goals || {
      daily_steps: 10000,
      target_weight_kg: 72,
      daily_calories_out: 600,
      daily_calories_in: 2200,
      daily_water_ml: 2500,
      daily_sleep_hours: 8,
      weekly_workouts: 5
    }
  );
  const [savingGoals, setSavingGoals] = useState(false);
  const [goalMsg, setGoalMsg] = useState("");

  const [workouts, setWorkouts] = useState([]);
  const [workoutLogs, setWorkoutLogs] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [expandedWorkoutId, setExpandedWorkoutId] = useState(null);

  const [nutrition, setNutrition] = useState({ meals: [], totals: {}, waterTotalMl: 0 });
  const [mealForm, setMealForm] = useState({
    meal_type: "Lunch",
    food_name: "",
    calories: "",
    protein_g: "",
    carbs_g: "",
    fat_g: ""
  });

  const [weights, setWeights] = useState([]);
  const [weightForm, setWeightForm] = useState({
    weight_kg: "",
    body_fat_pct: "",
    notes: ""
  });

  const [error, setError] = useState("");

  useEffect(() => {
    if (goals) setGoalForm(goals);
  }, [goals]);

  async function loadAll() {
    try {
      const [coachRes, wRes, wlRes, nutRes, wtRes] = await Promise.all([
        apiRequest("/api/coach"),
        apiRequest("/api/workouts"),
        apiRequest("/api/workout-logs"),
        apiRequest("/api/nutrition"),
        apiRequest("/api/weights")
      ]);
      setCoachData(coachRes);
      setWorkouts(wRes.workouts || []);
      setWorkoutLogs(wlRes.logs || []);
      setNutrition(nutRes);
      setWeights(wtRes.weights || []);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleSaveGoals(e) {
    e.preventDefault();
    setSavingGoals(true);
    setGoalMsg("");
    try {
      const res = await apiRequest("/api/goals", { method: "PUT", body: goalForm });
      setGoalMsg("Goals saved!");
      onGoalsUpdated?.(res.goals);
      await loadAll();
      onDataChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingGoals(false);
    }
  }

  async function handleAskCoach(e) {
    e.preventDefault();
    if (!question.trim()) return;
    setAskingCoach(true);
    try {
      const res = await apiRequest("/api/coach/ask", {
        method: "POST",
        body: { question }
      });
      setCoachReply(res.answer);
      setQuestion("");
    } catch (err) {
      setError(err.message);
    } finally {
      setAskingCoach(false);
    }
  }

  async function handleCompleteWorkout(workout) {
    try {
      await apiRequest("/api/workout-logs", {
        method: "POST",
        body: {
          workout_id: workout.id,
          workout_title: workout.title,
          category: workout.category,
          duration_min: workout.duration_min,
          calories_burned: workout.calories_est,
          notes: "Completed from Workout Library"
        }
      });
      await loadAll();
      onDataChanged?.();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteWorkoutLog(id) {
    try {
      await apiRequest(`/api/workout-logs/${id}`, { method: "DELETE" });
      await loadAll();
      onDataChanged?.();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddMeal(e) {
    e.preventDefault();
    try {
      await apiRequest("/api/nutrition", {
        method: "POST",
        body: {
          ...mealForm,
          calories: Number(mealForm.calories),
          protein_g: Number(mealForm.protein_g || 0),
          carbs_g: Number(mealForm.carbs_g || 0),
          fat_g: Number(mealForm.fat_g || 0)
        }
      });
      setMealForm({
        meal_type: "Lunch",
        food_name: "",
        calories: "",
        protein_g: "",
        carbs_g: "",
        fat_g: ""
      });
      await loadAll();
      onDataChanged?.();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteMeal(id) {
    try {
      await apiRequest(`/api/nutrition/${id}`, { method: "DELETE" });
      await loadAll();
      onDataChanged?.();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddWater(amountMl) {
    try {
      await apiRequest("/api/water", { method: "POST", body: { amount_ml: amountMl } });
      await loadAll();
      onDataChanged?.();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddWeight(e) {
    e.preventDefault();
    try {
      await apiRequest("/api/weights", {
        method: "POST",
        body: {
          weight_kg: Number(weightForm.weight_kg),
          body_fat_pct: weightForm.body_fat_pct ? Number(weightForm.body_fat_pct) : null,
          notes: weightForm.notes
        }
      });
      setWeightForm({ weight_kg: "", body_fat_pct: "", notes: "" });
      await loadAll();
      onDataChanged?.();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteWeight(id) {
    try {
      await apiRequest(`/api/weights/${id}`, { method: "DELETE" });
      await loadAll();
      onDataChanged?.();
    } catch (err) {
      setError(err.message);
    }
  }

  const tabs = [
    { id: "coach", label: "AI Coaching", icon: Bot },
    { id: "workouts", label: "Workout Library", icon: Dumbbell },
    { id: "nutrition", label: "Nutrition & Water", icon: Utensils },
    { id: "weight", label: "Weight Management", icon: Scale },
    { id: "goals", label: "Goal Setting", icon: Target }
  ];

  const categories = ["All", "Strength", "Cardio", "HIIT", "Flexibility", "Core"];
  const filteredWorkouts =
    categoryFilter === "All"
      ? workouts
      : workouts.filter((w) => w.category === categoryFilter);

  const waterGoal = goalForm.daily_water_ml || 2500;
  const waterPct = Math.min(100, Math.round(((nutrition.waterTotalMl || 0) / waterGoal) * 100));
  const calGoal = goalForm.daily_calories_in || 2200;
  const calPct = Math.min(100, Math.round(((nutrition.totals?.calories || 0) / calGoal) * 100));

  const latestWeight = weights[0]?.weight_kg;
  const heightM = (user?.height_cm || 175) / 100;
  const bmi = latestWeight ? (latestWeight / (heightM * heightM)).toFixed(1) : null;

  return (
    <section className="rounded-3xl bg-slate-900/75 border border-white/10 backdrop-blur-xl p-6 shadow-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-emerald-400 flex items-center gap-2">
            <Target className="w-6 h-6" />
            Personalized Guidance &amp; Planning
          </h2>
          <p className="text-sm text-slate-400">
            Adaptive AI coaching, guided workouts, nutrition &amp; hydration tracking, weight trends, and custom targets.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                active
                  ? "bg-emerald-500 text-slate-950 shadow"
                  : "bg-slate-800/70 text-slate-300 hover:text-white border border-white/5"
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* 1. AI COACHING */}
      {subTab === "coach" && coachData && (
        <div className="space-y-5">
          <div className="grid md:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-gradient-to-br from-emerald-500/20 to-sky-500/15 border border-emerald-400/30 p-5 flex flex-col justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                  Daily Readiness Score
                </div>
                <div className="text-5xl font-black text-white mt-2">
                  {coachData.readinessScore}
                  <span className="text-lg font-normal text-slate-300">/100</span>
                </div>
              </div>
              <p className="text-xs text-slate-300 mt-4">
                Calculated from your 7-day sleep average ({coachData.snapshot.avgSleep}h), hydration, and movement consistency.
              </p>
            </div>

            <div className="md:col-span-2 rounded-2xl bg-slate-800/60 border border-white/10 p-5 space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Bot className="w-4 h-4 text-emerald-400" />
                Ask Your AI Fitness Coach
              </h3>
              <form onSubmit={handleAskCoach} className="flex gap-2">
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Ask about workouts, sleep recovery, protein, or hydration..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-sm text-white placeholder-slate-500"
                />
                <button
                  type="submit"
                  disabled={askingCoach}
                  className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Send className="w-4 h-4" />
                  Ask
                </button>
              </form>
              <div className="flex flex-wrap gap-2 text-xs">
                {[
                  "What workout should I do today?",
                  "How is my sleep recovery?",
                  "Am I hitting my nutrition targets?"
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setQuestion(prompt)}
                    className="px-2.5 py-1 rounded-lg bg-slate-900/80 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
              {coachReply && (
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3.5 text-sm text-emerald-100">
                  {coachReply}
                </div>
              )}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {coachData.insights.map((ins) => (
              <div
                key={ins.id}
                className="rounded-2xl bg-slate-800/60 border border-white/10 p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-900 text-emerald-300 border border-white/10">
                    {ins.category}
                  </span>
                  <span className="text-xs text-slate-400 capitalize">{ins.priority}</span>
                </div>
                <h4 className="font-bold text-white text-sm">{ins.title}</h4>
                <p className="text-xs text-slate-300 leading-relaxed">{ins.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. WORKOUT LIBRARY */}
      {subTab === "workouts" && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  categoryFilter === cat
                    ? "bg-sky-500 text-slate-950"
                    : "bg-slate-800 text-slate-300 hover:text-white"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {filteredWorkouts.map((w) => {
              const isOpen = expandedWorkoutId === w.id;
              return (
                <div
                  key={w.id}
                  className="rounded-2xl bg-slate-800/60 border border-white/10 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-semibold">
                          {w.category}
                        </span>
                        <span className="text-slate-400">{w.difficulty}</span>
                      </div>
                      <h4 className="text-base font-bold text-white mt-1.5">{w.title}</h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {w.duration_min} min • ~{w.calories_est} kcal • {w.equipment}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCompleteWorkout(w)}
                      className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Log Done
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpandedWorkoutId(isOpen ? null : w.id)}
                    className="text-xs text-sky-400 hover:text-sky-300 font-semibold cursor-pointer"
                  >
                    {isOpen ? "Hide instructions ▲" : "View instructions & form tip ▼"}
                  </button>

                  {isOpen && (
                    <div className="rounded-xl bg-slate-900/80 border border-white/5 p-3 space-y-2 text-xs text-slate-300">
                      <ol className="list-decimal list-inside space-y-1">
                        {w.instructions.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                      <div className="pt-2 border-t border-white/10 text-emerald-300">
                        💡 Form cue: {w.video_tip}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl bg-slate-800/40 border border-white/10 p-4">
            <h4 className="text-sm font-bold text-white mb-3">
              Completed Workouts ({workoutLogs.length})
            </h4>
            {workoutLogs.length === 0 ? (
              <p className="text-xs text-slate-400">No workouts logged yet. Click &quot;Log Done&quot; on any workout above.</p>
            ) : (
              <div className="space-y-2">
                {workoutLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between rounded-xl bg-slate-900/70 px-3.5 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-white">{log.workout_title}</span>
                      <span className="text-slate-400 ml-2">
                        {log.duration_min} min • {log.calories_burned} kcal •{" "}
                        {String(log.completed_at).slice(0, 10)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteWorkoutLog(log.id)}
                      className="text-slate-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. NUTRITION & HYDRATION */}
      {subTab === "nutrition" && (
        <div className="grid lg:grid-cols-5 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="rounded-2xl bg-slate-800/60 border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Droplets className="w-4 h-4 text-sky-400" />
                  Hydration Tracker
                </h4>
                <span className="text-xs text-sky-300 font-semibold">
                  {nutrition.waterTotalMl || 0} / {waterGoal} ml
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-700 overflow-hidden">
                <div
                  className="h-full bg-sky-400 rounded-full transition-all"
                  style={{ width: `${waterPct}%` }}
                />
              </div>
              <div className="flex gap-2">
                {[250, 500, 750].map((ml) => (
                  <button
                    key={ml}
                    type="button"
                    onClick={() => handleAddWater(ml)}
                    className="flex-1 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-sky-300 text-xs font-bold cursor-pointer"
                  >
                    +{ml} ml
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleAddMeal}
              className="rounded-2xl bg-slate-800/60 border border-white/10 p-4 space-y-3 text-xs"
            >
              <h4 className="text-sm font-bold text-white">Log Meal</h4>
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={mealForm.meal_type}
                  onChange={(e) => setMealForm({ ...mealForm, meal_type: e.target.value })}
                  className="px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
                >
                  <option value="Breakfast">Breakfast</option>
                  <option value="Lunch">Lunch</option>
                  <option value="Dinner">Dinner</option>
                  <option value="Snack">Snack</option>
                </select>
                <input
                  type="number"
                  required
                  min={0}
                  placeholder="Calories"
                  value={mealForm.calories}
                  onChange={(e) => setMealForm({ ...mealForm, calories: e.target.value })}
                  className="px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
                />
              </div>
              <input
                type="text"
                required
                placeholder="Food / meal description"
                value={mealForm.food_name}
                onChange={(e) => setMealForm({ ...mealForm, food_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min={0}
                  placeholder="Protein (g)"
                  value={mealForm.protein_g}
                  onChange={(e) => setMealForm({ ...mealForm, protein_g: e.target.value })}
                  className="px-2.5 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Carbs (g)"
                  value={mealForm.carbs_g}
                  onChange={(e) => setMealForm({ ...mealForm, carbs_g: e.target.value })}
                  className="px-2.5 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Fat (g)"
                  value={mealForm.fat_g}
                  onChange={(e) => setMealForm({ ...mealForm, fat_g: e.target.value })}
                  className="px-2.5 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold cursor-pointer"
              >
                Add Meal
              </button>
            </form>
          </div>

          <div className="lg:col-span-3 rounded-2xl bg-slate-800/60 border border-white/10 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-white">Today&apos;s Nutrition Summary</h4>
              <span className="text-xs text-emerald-300 font-semibold">
                {nutrition.totals?.calories || 0} / {calGoal} kcal ({calPct}%)
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center text-xs">
              <div className="rounded-xl bg-slate-900/70 p-3">
                <div className="text-slate-400">Protein</div>
                <div className="text-lg font-bold text-emerald-300">
                  {Math.round(nutrition.totals?.protein_g || 0)}g
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/70 p-3">
                <div className="text-slate-400">Carbs</div>
                <div className="text-lg font-bold text-sky-300">
                  {Math.round(nutrition.totals?.carbs_g || 0)}g
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/70 p-3">
                <div className="text-slate-400">Fat</div>
                <div className="text-lg font-bold text-amber-300">
                  {Math.round(nutrition.totals?.fat_g || 0)}g
                </div>
              </div>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {(nutrition.meals || []).map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between rounded-xl bg-slate-900/70 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <span className="text-emerald-400 font-semibold mr-2">[{m.meal_type}]</span>
                    <span className="text-white font-medium">{m.food_name}</span>
                    <div className="text-slate-400 mt-0.5">
                      {m.calories} kcal • P {m.protein_g}g • C {m.carbs_g}g • F {m.fat_g}g
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteMeal(m.id)}
                    className="text-slate-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. WEIGHT MANAGEMENT */}
      {subTab === "weight" && (
        <div className="grid lg:grid-cols-5 gap-6">
          <form
            onSubmit={handleAddWeight}
            className="lg:col-span-2 rounded-2xl bg-slate-800/60 border border-white/10 p-4 space-y-3 text-xs"
          >
            <h4 className="text-sm font-bold text-white">Log Body Weight</h4>
            <div className="grid grid-cols-2 gap-3">
              <label>
                <span className="text-slate-300 block mb-1">Weight (kg)</span>
                <input
                  type="number"
                  step="0.1"
                  required
                  value={weightForm.weight_kg}
                  onChange={(e) => setWeightForm({ ...weightForm, weight_kg: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
                />
              </label>
              <label>
                <span className="text-slate-300 block mb-1">Body Fat % (opt)</span>
                <input
                  type="number"
                  step="0.1"
                  value={weightForm.body_fat_pct}
                  onChange={(e) => setWeightForm({ ...weightForm, body_fat_pct: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
                />
              </label>
            </div>
            <input
              type="text"
              placeholder="Notes (e.g., morning weigh-in)"
              value={weightForm.notes}
              onChange={(e) => setWeightForm({ ...weightForm, notes: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold cursor-pointer"
            >
              Record Weigh-In
            </button>
          </form>

          <div className="lg:col-span-3 rounded-2xl bg-slate-800/60 border border-white/10 p-4 space-y-4">
            <div className="grid grid-cols-3 gap-3 text-center text-xs">
              <div className="rounded-xl bg-slate-900/70 p-3">
                <div className="text-slate-400">Current</div>
                <div className="text-lg font-bold text-white">
                  {latestWeight ? `${latestWeight} kg` : "—"}
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/70 p-3">
                <div className="text-slate-400">Target</div>
                <div className="text-lg font-bold text-emerald-300">
                  {goalForm.target_weight_kg} kg
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/70 p-3">
                <div className="text-slate-400">BMI</div>
                <div className="text-lg font-bold text-sky-300">{bmi || "—"}</div>
              </div>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {weights.map((wt) => (
                <div
                  key={wt.id}
                  className="flex items-center justify-between rounded-xl bg-slate-900/70 px-3.5 py-2 text-xs"
                >
                  <div>
                    <span className="font-bold text-white">{wt.weight_kg} kg</span>
                    {wt.body_fat_pct && (
                      <span className="text-slate-400 ml-2">• {wt.body_fat_pct}% BF</span>
                    )}
                    <span className="text-slate-400 ml-2">• {wt.date}</span>
                    {wt.notes && <span className="text-slate-500 ml-2">({wt.notes})</span>}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteWeight(wt.id)}
                    className="text-slate-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5. GOAL SETTING */}
      {subTab === "goals" && (
        <form
          onSubmit={handleSaveGoals}
          className="rounded-2xl bg-slate-800/60 border border-white/10 p-5 space-y-4"
        >
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <label>
              <span className="text-slate-300 block mb-1">Daily Steps Goal</span>
              <input
                type="number"
                value={goalForm.daily_steps}
                onChange={(e) => setGoalForm({ ...goalForm, daily_steps: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
              />
            </label>
            <label>
              <span className="text-slate-300 block mb-1">Target Weight (kg)</span>
              <input
                type="number"
                step="0.1"
                value={goalForm.target_weight_kg}
                onChange={(e) =>
                  setGoalForm({ ...goalForm, target_weight_kg: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
              />
            </label>
            <label>
              <span className="text-slate-300 block mb-1">Daily Burn Goal (kcal)</span>
              <input
                type="number"
                value={goalForm.daily_calories_out}
                onChange={(e) =>
                  setGoalForm({ ...goalForm, daily_calories_out: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
              />
            </label>
            <label>
              <span className="text-slate-300 block mb-1">Daily Calorie Intake (kcal)</span>
              <input
                type="number"
                value={goalForm.daily_calories_in}
                onChange={(e) =>
                  setGoalForm({ ...goalForm, daily_calories_in: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
              />
            </label>
            <label>
              <span className="text-slate-300 block mb-1">Daily Water Goal (ml)</span>
              <input
                type="number"
                value={goalForm.daily_water_ml}
                onChange={(e) =>
                  setGoalForm({ ...goalForm, daily_water_ml: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
              />
            </label>
            <label>
              <span className="text-slate-300 block mb-1">Sleep Target (hours)</span>
              <input
                type="number"
                step="0.5"
                value={goalForm.daily_sleep_hours}
                onChange={(e) =>
                  setGoalForm({ ...goalForm, daily_sleep_hours: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
              />
            </label>
            <label>
              <span className="text-slate-300 block mb-1">Weekly Workouts</span>
              <input
                type="number"
                value={goalForm.weekly_workouts}
                onChange={(e) =>
                  setGoalForm({ ...goalForm, weekly_workouts: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
              />
            </label>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="submit"
              disabled={savingGoals}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer disabled:opacity-60"
            >
              {savingGoals ? "Saving..." : "Save Personal Goals"}
            </button>
            {goalMsg && <span className="text-xs text-emerald-300 font-semibold">{goalMsg}</span>}
          </div>
        </form>
      )}
    </section>
  );
}
