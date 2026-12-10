import { useEffect, useState } from "react";
import { Award, BarChart3, Heart, MessageSquarePlus, Trash2, Trophy, Users } from "lucide-react";
import { apiRequest } from "../api";

function StepsChart({ activities, stepGoal }) {
  if (!activities?.length) {
    return <p className="text-xs text-slate-400">Log daily activity to view step trends.</p>;
  }
  const maxVal = Math.max(stepGoal || 10000, ...activities.map((a) => a.steps));

  return (
    <div className="space-y-2">
      <div className="flex items-end gap-2 h-40 pt-4 px-2 rounded-2xl bg-slate-900/80 border border-white/5">
        {activities.map((a) => {
          const heightPct = Math.max(6, Math.round((a.steps / maxVal) * 100));
          const hit = a.steps >= (stepGoal || 10000);
          return (
            <div key={a.id} className="flex-1 flex flex-col items-center h-full justify-end group">
              <div className="text-[10px] text-slate-300 opacity-0 group-hover:opacity-100 transition mb-1">
                {a.steps.toLocaleString()}
              </div>
              <div
                className={`w-full max-w-[34px] rounded-t-lg transition-all ${
                  hit
                    ? "bg-gradient-to-t from-emerald-500 to-teal-300"
                    : "bg-gradient-to-t from-violet-500 to-sky-400"
                }`}
                style={{ height: `${heightPct}%` }}
                title={`${a.date}: ${a.steps.toLocaleString()} steps`}
              />
              <div className="text-[10px] text-slate-400 mt-1.5 mb-1">
                {a.date.slice(5)}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span>Green = Daily Goal ({(stepGoal || 10000).toLocaleString()}) Met</span>
        <span>Hover bars for exact step counts</span>
      </div>
    </div>
  );
}

function WeightSparkline({ weights }) {
  if (!weights || weights.length < 2) {
    return <p className="text-xs text-slate-400">Log at least 2 weigh-ins to plot trend.</p>;
  }
  const vals = weights.map((w) => w.weight_kg);
  const min = Math.min(...vals) - 0.5;
  const max = Math.max(...vals) + 0.5;
  const span = Math.max(0.5, max - min);

  const pts = weights
    .map((w, i) => {
      const x = 10 + (i / (weights.length - 1)) * 80;
      const y = 75 - ((w.weight_kg - min) / span) * 60;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg viewBox="0 0 100 85" className="w-full h-36 rounded-2xl bg-slate-900/80 border border-white/5">
      <polyline
        fill="none"
        stroke="#a78bfa"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
      {weights.map((w, i) => {
        const x = 10 + (i / (weights.length - 1)) * 80;
        const y = 75 - ((w.weight_kg - min) / span) * 60;
        return (
          <g key={w.id}>
            <circle cx={x} cy={y} r="2.4" fill="#e9d5ff" />
            <text x={x} y={y - 5} fontSize="4.5" fill="#cbd5e1" textAnchor="middle">
              {w.weight_kg}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function ProgressMotivation({ user }) {
  const [progress, setProgress] = useState(null);
  const [posts, setPosts] = useState([]);
  const [postContent, setPostContent] = useState("");
  const [postBadge, setPostBadge] = useState("");
  const [error, setError] = useState("");

  async function loadAll() {
    try {
      const [progRes, commRes] = await Promise.all([
        apiRequest("/api/progress"),
        apiRequest("/api/community")
      ]);
      setProgress(progRes);
      setPosts(commRes.posts || []);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleSharePost(e) {
    e.preventDefault();
    if (!postContent.trim()) return;
    try {
      await apiRequest("/api/community", {
        method: "POST",
        body: { content: postContent, activity_badge: postBadge }
      });
      setPostContent("");
      setPostBadge("");
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleLike(postId) {
    try {
      const res = await apiRequest(`/api/community/${postId}/like`, { method: "POST" });
      setPosts((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeletePost(postId) {
    try {
      await apiRequest(`/api/community/${postId}`, { method: "DELETE" });
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="rounded-3xl bg-slate-900/75 border border-white/10 backdrop-blur-xl p-6 shadow-2xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-violet-400 flex items-center gap-2">
          <BarChart3 className="w-6 h-6" />
          Progress &amp; Motivation
        </h2>
        <p className="text-sm text-slate-400">
          Visual trends, dynamically unlocked milestone badges, and your community leaderboard.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Progress Charts & Totals */}
      {progress && (
        <>
          <div className="grid sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-2xl bg-slate-800/60 border border-white/10 p-4">
              <div className="text-slate-400">Tracked Steps</div>
              <div className="text-2xl font-extrabold text-white mt-1">
                {progress.summary.totalSteps.toLocaleString()}
              </div>
            </div>
            <div className="rounded-2xl bg-slate-800/60 border border-white/10 p-4">
              <div className="text-slate-400">Calories Burned</div>
              <div className="text-2xl font-extrabold text-amber-300 mt-1">
                {progress.summary.totalCalories.toLocaleString()} kcal
              </div>
            </div>
            <div className="rounded-2xl bg-slate-800/60 border border-white/10 p-4">
              <div className="text-slate-400">Avg Sleep</div>
              <div className="text-2xl font-extrabold text-indigo-300 mt-1">
                {progress.summary.avgSleep} hrs
              </div>
            </div>
            <div className="rounded-2xl bg-slate-800/60 border border-white/10 p-4">
              <div className="text-slate-400">Workouts &amp; Routes</div>
              <div className="text-2xl font-extrabold text-emerald-300 mt-1">
                {progress.summary.workoutCount} / {progress.summary.routeCount}
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-slate-800/50 border border-white/10 p-4 space-y-3">
              <h3 className="text-sm font-bold text-white">Daily Step Progress</h3>
              <StepsChart
                activities={progress.activities}
                stepGoal={progress.goals?.daily_steps}
              />
            </div>

            <div className="rounded-2xl bg-slate-800/50 border border-white/10 p-4 space-y-3">
              <h3 className="text-sm font-bold text-white">Weight Trend (kg)</h3>
              <WeightSparkline weights={progress.weights} />
            </div>
          </div>

          {/* Achievements */}
          <div className="space-y-3">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-400" />
              Achievements &amp; Milestones
            </h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {progress.achievements.map((ach) => (
                <div
                  key={ach.id}
                  className={`rounded-2xl border p-4 transition ${
                    ach.unlocked
                      ? "bg-gradient-to-br from-amber-500/15 to-violet-500/15 border-amber-400/40"
                      : "bg-slate-800/50 border-white/10 opacity-80"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-2xl">{ach.icon}</span>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        ach.unlocked
                          ? "bg-amber-400 text-slate-950"
                          : "bg-slate-700 text-slate-300"
                      }`}
                    >
                      {ach.unlocked ? "Unlocked" : `${ach.progress}%`}
                    </span>
                  </div>
                  <div className="font-bold text-white text-sm mt-2">{ach.title}</div>
                  <p className="text-xs text-slate-400 mt-0.5">{ach.description}</p>
                  <div className="w-full h-1.5 rounded-full bg-slate-700 mt-3 overflow-hidden">
                    <div
                      className="h-full bg-amber-400 rounded-full"
                      style={{ width: `${ach.progress}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Community & Leaderboard */}
      <div className="grid lg:grid-cols-5 gap-6 pt-2">
        <div className="lg:col-span-2 rounded-2xl bg-slate-800/50 border border-white/10 p-4 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            Today&apos;s Step Leaderboard
          </h3>
          <div className="space-y-2">
            {(progress?.leaderboard || []).map((row, idx) => (
              <div
                key={row.id}
                className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs ${
                  row.id === user?.id
                    ? "bg-violet-500/20 border border-violet-400/40"
                    : "bg-slate-900/70"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-bold text-slate-400 w-4">#{idx + 1}</span>
                  <span>{row.avatar_emoji}</span>
                  <span className="font-semibold text-white">{row.name}</span>
                </div>
                <span className="font-bold text-emerald-300">
                  {row.steps.toLocaleString()} steps
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-3 rounded-2xl bg-slate-800/50 border border-white/10 p-4 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-violet-400" />
            Community Feed
          </h3>

          <form onSubmit={handleSharePost} className="space-y-2 text-xs">
            <textarea
              rows={2}
              required
              value={postContent}
              onChange={(e) => setPostContent(e.target.value)}
              placeholder="Share a workout win, PR, or healthy habit..."
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white placeholder-slate-500"
            />
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={postBadge}
                onChange={(e) => setPostBadge(e.target.value)}
                placeholder="Optional badge (e.g., 5K PR)"
                className="flex-1 min-w-[160px] px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white placeholder-slate-500"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-500 hover:bg-violet-400 text-slate-950 font-bold cursor-pointer"
              >
                <MessageSquarePlus className="w-4 h-4" />
                Share Update
              </button>
            </div>
          </form>

          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {posts.map((p) => (
              <div
                key={p.id}
                className="rounded-xl bg-slate-900/70 border border-white/5 p-3.5 text-xs space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-base">{p.author_avatar}</span>
                    <span className="font-bold text-white">{p.author_name}</span>
                    {p.activity_badge && (
                      <span className="px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-300 border border-violet-500/30 text-[10px] font-semibold">
                        {p.activity_badge}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleLike(p.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border cursor-pointer transition ${
                        p.liked_by_me
                          ? "bg-rose-500/20 border-rose-400/40 text-rose-300"
                          : "bg-slate-800 border-white/10 text-slate-300 hover:text-white"
                      }`}
                    >
                      <Heart className="w-3.5 h-3.5" />
                      {p.likes_count}
                    </button>
                    {p.user_id === user?.id && (
                      <button
                        type="button"
                        onClick={() => handleDeletePost(p.id)}
                        className="text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-slate-200 leading-relaxed">{p.content}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
