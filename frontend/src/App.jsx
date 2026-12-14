import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  Database,
  Droplets,
  Flame,
  Footprints,
  LayoutGrid,
  Link2,
  LogOut,
  Settings,
  Target,
  X
} from "lucide-react";
import { apiRequest, getStoredToken, setStoredToken } from "./api";
import AuthScreen from "./Components/AuthScreen";
import ActivityTracking from "./Components/ActivityTracking";
import GuidancePlanning from "./Components/GuidancePlanning";
import ProgressMotivation from "./Components/ProgressMotivation";
import IntegrationData from "./Components/IntegrationData";

const NAV_TABS = [
  { id: "all", label: "Overview (All)", icon: LayoutGrid },
  { id: "activity", label: "Activity & Health", icon: Footprints },
  { id: "guidance", label: "Guidance & Planning", icon: Target },
  { id: "progress", label: "Progress & Motivation", icon: BarChart3 },
  { id: "integrations", label: "Integrations & Journal", icon: Link2 }
];

export default function App() {
  const [user, setUser] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [booting, setBooting] = useState(true);
  const [activeTab, setActiveTab] = useState("all");
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: "",
    height_cm: 175,
    age: 28,
    avatar_emoji: "🏃"
  });

  const loadDashboard = useCallback(async () => {
    try {
      const data = await apiRequest("/api/dashboard");
      setDashboard(data);
      setUser(data.user);
      setProfileForm({
        name: data.user.name,
        height_cm: data.user.height_cm,
        age: data.user.age,
        avatar_emoji: data.user.avatar_emoji || "🏃"
      });
    } catch (err) {
      if (err.status === 401) {
        setStoredToken("");
        setUser(null);
        setDashboard(null);
      }
    } finally {
      setBooting(false);
    }
  }, []);

  useEffect(() => {
    if (getStoredToken()) {
      loadDashboard();
    } else {
      setBooting(false);
    }
  }, [loadDashboard]);

  function handleAuthenticated(token, authedUser) {
    setStoredToken(token);
    setUser(authedUser);
    loadDashboard();
  }

  async function handleLogout() {
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore network error on logout
    }
    setStoredToken("");
    setUser(null);
    setDashboard(null);
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    try {
      const res = await apiRequest("/api/auth/profile", {
        method: "PUT",
        body: {
          ...profileForm,
          height_cm: Number(profileForm.height_cm),
          age: Number(profileForm.age)
        }
      });
      setUser(res.user);
      setShowProfileModal(false);
      loadDashboard();
    } catch (err) {
      alert(err.message);
    }
  }

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-300 text-sm">
        Loading Fitness Pro...
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const snap = dashboard?.snapshot;
  const goals = snap?.goals;

  return (
    <div className="min-h-screen px-4 sm:px-8 py-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Bar */}
        <header className="rounded-3xl bg-slate-900/75 border border-white/10 backdrop-blur-xl px-6 py-4 flex flex-wrap items-center justify-between gap-4 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-400 to-sky-500 flex items-center justify-center text-2xl shadow-lg shadow-emerald-500/20">
              {user.avatar_emoji || "🏃"}
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                Fitness Pro
              </h1>
              <p className="text-xs text-slate-400">
                Welcome back, <span className="text-slate-200 font-semibold">{user.name}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-xs font-semibold text-emerald-300">
              <Database className="w-3.5 h-3.5" />
              API &amp; SQLite Connected
            </span>
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <Settings className="w-4 h-4" />
              Profile
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-semibold text-rose-200 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </header>

        {/* Live Summary Strip */}
        {snap && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-slate-900/75 border border-white/10 p-4 flex items-center gap-3.5">
              <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-400">
                <Activity className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-slate-400">Readiness Score</div>
                <div className="text-xl font-extrabold text-white">
                  {dashboard.readinessScore}/100
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-900/75 border border-white/10 p-4 flex items-center gap-3.5">
              <div className="p-2.5 rounded-xl bg-sky-500/15 text-sky-400">
                <Footprints className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-slate-400">Today&apos;s Steps</div>
                <div className="text-xl font-extrabold text-white">
                  {snap.todayActivity.steps.toLocaleString()}{" "}
                  <span className="text-xs font-normal text-slate-400">
                    / {(goals?.daily_steps || 10000).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-900/75 border border-white/10 p-4 flex items-center gap-3.5">
              <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-400">
                <Flame className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-slate-400">Calories (Out / In)</div>
                <div className="text-xl font-extrabold text-white">
                  {snap.todayActivity.calories_burned}{" "}
                  <span className="text-xs font-normal text-slate-400">
                    / {snap.todayCaloriesIn} kcal
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-900/75 border border-white/10 p-4 flex items-center gap-3.5">
              <div className="p-2.5 rounded-xl bg-cyan-500/15 text-cyan-400">
                <Droplets className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-slate-400">Hydration</div>
                <div className="text-xl font-extrabold text-white">
                  {snap.todayWater}{" "}
                  <span className="text-xs font-normal text-slate-400">
                    / {goals?.daily_water_ml || 2500} ml
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Section Tabs */}
        <nav className="flex flex-wrap gap-2">
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                  active
                    ? "bg-white text-slate-950 shadow-lg"
                    : "bg-slate-900/70 text-slate-300 hover:text-white border border-white/10"
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Main Pillar Views */}
        <main className="space-y-6">
          {(activeTab === "all" || activeTab === "activity") && (
            <ActivityTracking goals={goals} onDataChanged={loadDashboard} />
          )}

          {(activeTab === "all" || activeTab === "guidance") && (
            <GuidancePlanning
              user={user}
              goals={goals}
              onGoalsUpdated={loadDashboard}
              onDataChanged={loadDashboard}
            />
          )}

          {(activeTab === "all" || activeTab === "progress") && (
            <ProgressMotivation user={user} />
          )}

          {(activeTab === "all" || activeTab === "integrations") && (
            <IntegrationData onDataChanged={loadDashboard} />
          )}
        </main>

        <footer className="text-center text-slate-400 py-6 text-xs">
          © {new Date().getFullYear()} Fitness Pro • Full-Stack React + Express + SQLite Health Tracker 💪
        </footer>
      </div>

      {/* Profile Modal */}
      {showProfileModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-white/15 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Edit Profile</h3>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="space-y-3 text-xs">
              <label className="block">
                <span className="text-slate-300 block mb-1">Display Name</span>
                <input
                  type="text"
                  required
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-white/10 text-white"
                />
              </label>
              <div className="grid grid-cols-3 gap-3">
                <label>
                  <span className="text-slate-300 block mb-1">Height (cm)</span>
                  <input
                    type="number"
                    value={profileForm.height_cm}
                    onChange={(e) => setProfileForm({ ...profileForm, height_cm: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-white/10 text-white"
                  />
                </label>
                <label>
                  <span className="text-slate-300 block mb-1">Age</span>
                  <input
                    type="number"
                    value={profileForm.age}
                    onChange={(e) => setProfileForm({ ...profileForm, age: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-white/10 text-white"
                  />
                </label>
                <label>
                  <span className="text-slate-300 block mb-1">Avatar</span>
                  <select
                    value={profileForm.avatar_emoji}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, avatar_emoji: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-white/10 text-white"
                  >
                    <option value="🏃">🏃</option>
                    <option value="🚴">🚴</option>
                    <option value="🏋️">🏋️</option>
                    <option value="🧘">🧘</option>
                    <option value="🏊">🏊</option>
                  </select>
                </label>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
              >
                Save Profile
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
