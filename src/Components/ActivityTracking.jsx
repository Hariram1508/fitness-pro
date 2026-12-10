import { useEffect, useState } from "react";
import {
  Flame,
  Footprints,
  HeartPulse,
  MapPin,
  Moon,
  Plus,
  Trash2,
  Timer
} from "lucide-react";
import { apiRequest } from "../api";

function heartRateZone(bpm) {
  if (bpm >= 155) return { label: "Zone 4-5 (Peak)", color: "text-rose-300 bg-rose-500/20 border-rose-500/30" };
  if (bpm >= 130) return { label: "Zone 3 (Aerobic)", color: "text-amber-300 bg-amber-500/20 border-amber-500/30" };
  if (bpm >= 105) return { label: "Zone 2 (Fat Burn)", color: "text-emerald-300 bg-emerald-500/20 border-emerald-500/30" };
  return { label: "Zone 1 (Rest / Recovery)", color: "text-sky-300 bg-sky-500/20 border-sky-500/30" };
}

function RouteMapSvg({ route }) {
  const pts = route.waypoints || [];
  if (pts.length < 2) return null;
  const polyPoints = pts.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <svg
      viewBox="0 0 100 92"
      className="w-full h-36 rounded-xl bg-slate-950/90 border border-white/10"
      aria-label={`GPS route map for ${route.title}`}
    >
      <defs>
        <linearGradient id={`routeGrad-${route.id}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#34d399" />
        </linearGradient>
      </defs>
      {/* Subtle topographic grid */}
      {[20, 40, 60, 80].map((v) => (
        <g key={v} stroke="rgba(148,163,184,0.1)" strokeWidth="0.4">
          <line x1="0" y1={v} x2="100" y2={v} />
          <line x1={v} y1="0" x2={v} y2="92" />
        </g>
      ))}
      <polyline
        fill="none"
        stroke={`url(#routeGrad-${route.id})`}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={polyPoints}
      />
      {pts.map((p, idx) => {
        const isEnd = idx === 0 || idx === pts.length - 1;
        return (
          <g key={idx}>
            <circle
              cx={p.x}
              cy={p.y}
              r={isEnd ? 3 : 1.7}
              fill={idx === 0 ? "#38bdf8" : idx === pts.length - 1 ? "#34d399" : "#e2e8f0"}
            />
            {p.label && (
              <text
                x={Math.min(82, Math.max(8, p.x))}
                y={Math.max(10, p.y - 5)}
                fontSize="4.6"
                fill="#cbd5e1"
                textAnchor="middle"
              >
                {p.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export default function ActivityTracking({ goals, onDataChanged }) {
  const [activities, setActivities] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingActivity, setSavingActivity] = useState(false);
  const [savingRoute, setSavingRoute] = useState(false);

  const today = new Date().toISOString().slice(0, 10);
  const [actForm, setActForm] = useState({
    date: today,
    steps: 8500,
    distance_km: 6.4,
    calories_burned: 480,
    active_minutes: 45,
    avg_heart_rate: 128,
    resting_heart_rate: 59,
    sleep_hours: 7.8,
    sleep_quality: 85
  });

  const [routeForm, setRouteForm] = useState({
    title: "",
    activity_type: "Run",
    date: today,
    distance_km: 5.0,
    duration_min: 28,
    elevation_m: 35
  });

  async function loadData() {
    try {
      const [actRes, routeRes] = await Promise.all([
        apiRequest("/api/activities"),
        apiRequest("/api/routes")
      ]);
      setActivities(actRes.activities || []);
      setRoutes(routeRes.routes || []);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleAddActivity(e) {
    e.preventDefault();
    setSavingActivity(true);
    setError("");
    try {
      await apiRequest("/api/activities", {
        method: "POST",
        body: {
          ...actForm,
          steps: Number(actForm.steps),
          distance_km: Number(actForm.distance_km),
          calories_burned: Number(actForm.calories_burned),
          active_minutes: Number(actForm.active_minutes),
          avg_heart_rate: Number(actForm.avg_heart_rate),
          resting_heart_rate: Number(actForm.resting_heart_rate),
          sleep_hours: Number(actForm.sleep_hours),
          sleep_quality: Number(actForm.sleep_quality)
        }
      });
      await loadData();
      onDataChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingActivity(false);
    }
  }

  async function handleDeleteActivity(id) {
    try {
      await apiRequest(`/api/activities/${id}`, { method: "DELETE" });
      await loadData();
      onDataChanged?.();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddRoute(e) {
    e.preventDefault();
    setSavingRoute(true);
    setError("");
    try {
      const waypoints = [
        { x: 10, y: 76, label: "Start" },
        { x: 26, y: 48 + Math.round(Math.random() * 16 - 8) },
        { x: 48, y: 26 + Math.round(Math.random() * 14 - 7), label: "Peak" },
        { x: 70, y: 42 + Math.round(Math.random() * 16 - 8) },
        { x: 88, y: 24, label: "Finish" }
      ];
      await apiRequest("/api/routes", {
        method: "POST",
        body: {
          ...routeForm,
          distance_km: Number(routeForm.distance_km),
          duration_min: Number(routeForm.duration_min),
          elevation_m: Number(routeForm.elevation_m),
          waypoints
        }
      });
      setRouteForm((prev) => ({ ...prev, title: "" }));
      await loadData();
      onDataChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingRoute(false);
    }
  }

  async function handleDeleteRoute(id) {
    try {
      await apiRequest(`/api/routes/${id}`, { method: "DELETE" });
      await loadData();
      onDataChanged?.();
    } catch (err) {
      setError(err.message);
    }
  }

  const latest = activities[0] || {
    steps: 0,
    distance_km: 0,
    calories_burned: 0,
    active_minutes: 0,
    avg_heart_rate: 72,
    resting_heart_rate: 60,
    sleep_hours: 0,
    sleep_quality: 0
  };
  const stepGoal = goals?.daily_steps || 10000;
  const stepPct = Math.min(100, Math.round((latest.steps / stepGoal) * 100));
  const zone = heartRateZone(latest.avg_heart_rate);

  return (
    <section className="rounded-3xl bg-slate-900/75 border border-white/10 backdrop-blur-xl p-6 shadow-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-sky-400 flex items-center gap-2">
            <Footprints className="w-6 h-6" />
            Activity &amp; Health Tracking
          </h2>
          <p className="text-sm text-slate-400">
            Track daily steps, heart rate zones, restorative sleep, and mapped GPS routes.
          </p>
        </div>
        <span className="text-xs px-3 py-1.5 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-300 font-medium">
          Latest record: {latest.date || today}
        </span>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-slate-800/70 border border-white/10 p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Steps &amp; Distance</span>
            <Footprints className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-extrabold text-white">
            {latest.steps.toLocaleString()}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            {latest.distance_km} km • Goal {stepGoal.toLocaleString()}
          </div>
          <div className="w-full h-2 rounded-full bg-slate-700 mt-3 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 rounded-full transition-all"
              style={{ width: `${stepPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl bg-slate-800/70 border border-white/10 p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Calories &amp; Active Min</span>
            <Flame className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-extrabold text-white">
            {latest.calories_burned} <span className="text-sm font-normal text-slate-400">kcal</span>
          </div>
          <div className="text-xs text-slate-400 mt-1 flex items-center gap-1">
            <Timer className="w-3.5 h-3.5 text-amber-300" />
            {latest.active_minutes} active mins
          </div>
        </div>

        <div className="rounded-2xl bg-slate-800/70 border border-white/10 p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Heart Rate</span>
            <HeartPulse className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-extrabold text-white">
            {latest.avg_heart_rate} <span className="text-sm font-normal text-slate-400">bpm avg</span>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-400">Resting: {latest.resting_heart_rate} bpm</span>
            <span className={`text-[11px] px-2 py-0.5 rounded-full border ${zone.color}`}>
              {zone.label}
            </span>
          </div>
        </div>

        <div className="rounded-2xl bg-slate-800/70 border border-white/10 p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Sleep Monitoring</span>
            <Moon className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-2xl font-extrabold text-white">
            {latest.sleep_hours} <span className="text-sm font-normal text-slate-400">hrs</span>
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Sleep quality score: <span className="text-indigo-300 font-semibold">{latest.sleep_quality}/100</span>
          </div>
        </div>
      </div>

      {/* Log Daily Activity + Recent History */}
      <div className="grid lg:grid-cols-5 gap-6">
        <form
          onSubmit={handleAddActivity}
          className="lg:col-span-2 rounded-2xl bg-slate-800/50 border border-white/10 p-5 space-y-3"
        >
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-sky-400" />
            Log / Update Daily Health
          </h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="col-span-2">
              <span className="text-slate-300 block mb-1">Date</span>
              <input
                type="date"
                value={actForm.date}
                onChange={(e) => setActForm({ ...actForm, date: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
              />
            </label>
            <label>
              <span className="text-slate-300 block mb-1">Steps</span>
              <input
                type="number"
                min={0}
                value={actForm.steps}
                onChange={(e) => {
                  const steps = Number(e.target.value);
                  setActForm({
                    ...actForm,
                    steps,
                    distance_km: Number((steps * 0.00075).toFixed(1)),
                    calories_burned: Math.round(steps * 0.048)
                  });
                }}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
              />
            </label>
            <label>
              <span className="text-slate-300 block mb-1">Distance (km)</span>
              <input
                type="number"
                step="0.1"
                min={0}
                value={actForm.distance_km}
                onChange={(e) => setActForm({ ...actForm, distance_km: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
              />
            </label>
            <label>
              <span className="text-slate-300 block mb-1">Calories Burned</span>
              <input
                type="number"
                min={0}
                value={actForm.calories_burned}
                onChange={(e) => setActForm({ ...actForm, calories_burned: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
              />
            </label>
            <label>
              <span className="text-slate-300 block mb-1">Active Minutes</span>
              <input
                type="number"
                min={0}
                value={actForm.active_minutes}
                onChange={(e) => setActForm({ ...actForm, active_minutes: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
              />
            </label>
            <label>
              <span className="text-slate-300 block mb-1">Avg HR (bpm)</span>
              <input
                type="number"
                min={40}
                max={220}
                value={actForm.avg_heart_rate}
                onChange={(e) => setActForm({ ...actForm, avg_heart_rate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
              />
            </label>
            <label>
              <span className="text-slate-300 block mb-1">Resting HR (bpm)</span>
              <input
                type="number"
                min={35}
                max={130}
                value={actForm.resting_heart_rate}
                onChange={(e) => setActForm({ ...actForm, resting_heart_rate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
              />
            </label>
            <label>
              <span className="text-slate-300 block mb-1">Sleep (hours)</span>
              <input
                type="number"
                step="0.1"
                min={0}
                max={24}
                value={actForm.sleep_hours}
                onChange={(e) => setActForm({ ...actForm, sleep_hours: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
              />
            </label>
            <label>
              <span className="text-slate-300 block mb-1">Sleep Quality (1-100)</span>
              <input
                type="number"
                min={1}
                max={100}
                value={actForm.sleep_quality}
                onChange={(e) => setActForm({ ...actForm, sleep_quality: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={savingActivity}
            className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm transition cursor-pointer disabled:opacity-60"
          >
            {savingActivity ? "Saving..." : "Save Activity Log"}
          </button>
        </form>

        <div className="lg:col-span-3 rounded-2xl bg-slate-800/50 border border-white/10 p-5">
          <h3 className="text-base font-bold text-white mb-3">Recent Daily Telemetry</h3>
          {loading ? (
            <p className="text-sm text-slate-400">Loading activity logs...</p>
          ) : activities.length === 0 ? (
            <p className="text-sm text-slate-400">No activity logs yet. Add your first entry on the left!</p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {activities.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-900/70 border border-white/5 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">
                      {a.date}{" "}
                      <span className="text-[11px] font-normal text-slate-400 ml-1">({a.source})</span>
                    </div>
                    <div className="text-slate-300 mt-0.5">
                      {a.steps.toLocaleString()} steps • {a.distance_km} km • {a.calories_burned} kcal
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-slate-300">
                    <span>❤️ {a.avg_heart_rate} bpm</span>
                    <span>🌙 {a.sleep_hours}h ({a.sleep_quality}%)</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteActivity(a.id)}
                      title="Delete entry"
                      className="text-slate-500 hover:text-rose-400 transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* GPS Route Mapping */}
      <div className="rounded-2xl bg-slate-800/50 border border-white/10 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-400" />
            GPS Route Mapping &amp; Pace Telemetry
          </h3>
          <span className="text-xs text-slate-400">{routes.length} mapped routes</span>
        </div>

        <form onSubmit={handleAddRoute} className="grid sm:grid-cols-6 gap-3 text-xs">
          <input
            type="text"
            required
            placeholder="Route title (e.g., Sunset Trail 5K)"
            value={routeForm.title}
            onChange={(e) => setRouteForm({ ...routeForm, title: e.target.value })}
            className="sm:col-span-2 px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white placeholder-slate-500"
          />
          <select
            value={routeForm.activity_type}
            onChange={(e) => setRouteForm({ ...routeForm, activity_type: e.target.value })}
            className="px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
          >
            <option value="Run">Run</option>
            <option value="Cycle">Cycle</option>
            <option value="Walk">Walk</option>
          </select>
          <input
            type="number"
            step="0.1"
            min="0.2"
            required
            placeholder="Dist (km)"
            value={routeForm.distance_km}
            onChange={(e) => setRouteForm({ ...routeForm, distance_km: e.target.value })}
            className="px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
          />
          <input
            type="number"
            min="1"
            required
            placeholder="Min"
            value={routeForm.duration_min}
            onChange={(e) => setRouteForm({ ...routeForm, duration_min: e.target.value })}
            className="px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
          />
          <button
            type="submit"
            disabled={savingRoute}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold transition cursor-pointer disabled:opacity-60"
          >
            {savingRoute ? "Mapping..." : "Map Route"}
          </button>
        </form>

        <div className="grid md:grid-cols-2 gap-4">
          {routes.map((route) => (
            <div
              key={route.id}
              className="rounded-xl bg-slate-900/80 border border-white/10 p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-semibold">
                    {route.activity_type}
                  </span>
                  <h4 className="text-sm font-bold text-white mt-1.5">{route.title}</h4>
                  <p className="text-xs text-slate-400">{route.date}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteRoute(route.id)}
                  className="text-slate-500 hover:text-rose-400 transition cursor-pointer"
                  title="Delete route"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <RouteMapSvg route={route} />
              <div className="grid grid-cols-4 gap-2 text-center text-xs bg-slate-800/60 rounded-xl p-2">
                <div>
                  <div className="text-slate-400">Dist</div>
                  <div className="font-bold text-white">{route.distance_km} km</div>
                </div>
                <div>
                  <div className="text-slate-400">Time</div>
                  <div className="font-bold text-white">{route.duration_min} min</div>
                </div>
                <div>
                  <div className="text-slate-400">Speed</div>
                  <div className="font-bold text-sky-300">{route.avg_speed_kmh} km/h</div>
                </div>
                <div>
                  <div className="text-slate-400">Elev / Cal</div>
                  <div className="font-bold text-emerald-300">+{route.elevation_m}m / {route.calories}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
