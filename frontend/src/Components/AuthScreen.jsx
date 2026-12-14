import { useCallback, useEffect, useState } from "react";
import { Activity, ArrowRight, Database, Lock, Mail, RefreshCw, Sparkles, User } from "lucide-react";
import { apiRequest } from "../api";

export default function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [heightCm, setHeightCm] = useState("175");
  const [age, setAge] = useState("28");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [health, setHealth] = useState({ status: "checking", db: false, detail: "" });

  const checkHealth = useCallback(async () => {
    setHealth({ status: "checking", db: false, detail: "" });
    try {
      const res = await apiRequest("/api/health", { token: "" });
      setHealth({
        status: res.ok && res.database?.connected ? "online" : "error",
        db: Boolean(res.database?.connected),
        detail: res.database?.connected
          ? `SQLite connected (${res.database.users} users, ${res.database.workouts} workouts)`
          : "Database unavailable"
      });
    } catch (err) {
      setHealth({ status: "offline", db: false, detail: err.message });
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : { name, email, password, height_cm: Number(heightCm), age: Number(age) };
      const data = await apiRequest(endpoint, { method: "POST", body: payload, token: "" });
      onAuthenticated(data.token, data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin() {
    setError("");
    setLoading(true);
    try {
      const data = await apiRequest("/api/auth/demo", { method: "POST", token: "" });
      onAuthenticated(data.token, data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-4xl grid md:grid-cols-2 gap-6 items-stretch">
        <div className="rounded-3xl bg-gradient-to-br from-emerald-500/20 via-sky-500/15 to-violet-500/20 border border-white/10 backdrop-blur-xl p-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-400/15 border border-emerald-400/30 text-emerald-300 text-xs font-semibold">
                <Activity className="w-4 h-4" />
                All-in-One Health Platform
              </div>
              <button
                type="button"
                onClick={checkHealth}
                title={health.detail || "Check backend & database status"}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-semibold cursor-pointer transition ${
                  health.status === "online"
                    ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-300"
                    : health.status === "checking"
                      ? "bg-slate-800/70 border-white/15 text-slate-300"
                      : "bg-rose-500/15 border-rose-400/40 text-rose-200"
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                {health.status === "online"
                  ? "API & DB Connected"
                  : health.status === "checking"
                    ? "Checking Backend..."
                    : "Backend Offline"}
                {health.status !== "checking" && <RefreshCw className="w-3 h-3 opacity-80" />}
              </button>
            </div>
            {(health.status === "offline" || health.status === "error") && (
              <div className="mb-4 rounded-xl bg-rose-500/15 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-200">
                {health.detail}
              </div>
            )}
            <h1 className="text-4xl font-extrabold tracking-tight text-white mb-4">
              🏃 Fitness Pro
            </h1>
            <p className="text-slate-300 leading-relaxed mb-6">
              Track daily steps, heart rate, sleep, and GPS routes. Plan goals, log meals &amp; workouts, get adaptive AI coaching, and sync your wearables.
            </p>
            <div className="space-y-3 text-sm text-slate-200">
              <div className="flex items-center gap-3 bg-white/5 rounded-xl px-4 py-2.5 border border-white/5">
                <span>📍</span>
                <span>Real-time activity, sleep, heart rate &amp; SVG GPS route maps</span>
              </div>
              <div className="flex items-center gap-3 bg-white/5 rounded-xl px-4 py-2.5 border border-white/5">
                <span>🤖</span>
                <span>Personalized AI readiness &amp; interactive training coach</span>
              </div>
              <div className="flex items-center gap-3 bg-white/5 rounded-xl px-4 py-2.5 border border-white/5">
                <span>⌚</span>
                <span>Wearable sync, health journal, badges &amp; community feed</span>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-white/10">
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold transition shadow-lg shadow-emerald-500/25 cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              One-Click Demo Sign In (Alex Rivera)
            </button>
            <p className="text-xs text-slate-400 text-center mt-2">
              Demo credentials: <code className="text-slate-200">alex@fitnesspro.app</code> / <code className="text-slate-200">demo1234</code>
            </p>
          </div>
        </div>

        <div className="rounded-3xl bg-slate-900/80 border border-white/10 backdrop-blur-xl p-8 flex flex-col justify-center">
          <div className="flex gap-2 p-1 rounded-xl bg-slate-800/80 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
              }}
              className={`flex-1 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
                mode === "login"
                  ? "bg-sky-500 text-slate-950 shadow"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError("");
              }}
              className={`flex-1 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
                mode === "register"
                  ? "bg-sky-500 text-slate-950 shadow"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Create Account
            </button>
          </div>

          <h2 className="text-2xl font-bold text-white mb-1">
            {mode === "login" ? "Welcome back" : "Start your fitness journey"}
          </h2>
          <p className="text-sm text-slate-400 mb-6">
            {mode === "login"
              ? "Sign in to access your persisted health telemetry."
              : "Create an account backed by local SQLite storage."}
          </p>

          {error && (
            <div className="mb-4 rounded-xl bg-rose-500/15 border border-rose-500/40 px-4 py-3 text-sm text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jordan Taylor"
                    className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-800/80 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-sky-400"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-800/80 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-800/80 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>
            </div>

            {mode === "register" && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Height (cm)</label>
                  <input
                    type="number"
                    min={100}
                    max={250}
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-800/80 border border-white/10 text-white focus:outline-none focus:border-sky-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Age</label>
                  <input
                    type="number"
                    min={13}
                    max={110}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-800/80 border border-white/10 text-white focus:outline-none focus:border-sky-400"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold transition cursor-pointer disabled:opacity-60"
            >
              {loading ? "Working..." : mode === "login" ? "Sign In" : "Create Account"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
