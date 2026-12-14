import { useEffect, useState } from "react";
import { BookHeart, Download, Link2, RefreshCw, Smartphone, Trash2, Watch } from "lucide-react";
import { apiRequest } from "../api";

export default function IntegrationData({ onDataChanged }) {
  const [integrations, setIntegrations] = useState([]);
  const [journal, setJournal] = useState([]);
  const [syncMessage, setSyncMessage] = useState("");
  const [error, setError] = useState("");
  const [journalForm, setJournalForm] = useState({
    mood: "Energized",
    energy_level: 4,
    symptoms: "",
    notes: ""
  });

  async function loadAll() {
    try {
      const [intRes, jRes] = await Promise.all([
        apiRequest("/api/integrations"),
        apiRequest("/api/journal")
      ]);
      setIntegrations(intRes.integrations || []);
      setJournal(jRes.entries || []);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleToggle(id) {
    try {
      const res = await apiRequest(`/api/integrations/${id}/toggle`, { method: "POST" });
      setIntegrations((prev) => prev.map((i) => (i.id === id ? res.integration : i)));
      setSyncMessage("");
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSync(id) {
    try {
      const res = await apiRequest(`/api/integrations/${id}/sync`, { method: "POST" });
      setIntegrations((prev) => prev.map((i) => (i.id === id ? res.integration : i)));
      setSyncMessage(
        `${res.integration.provider} synced +${res.syncedSteps.toLocaleString()} steps into today's telemetry!`
      );
      onDataChanged?.();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddJournal(e) {
    e.preventDefault();
    try {
      await apiRequest("/api/journal", {
        method: "POST",
        body: {
          ...journalForm,
          energy_level: Number(journalForm.energy_level)
        }
      });
      setJournalForm({ mood: "Energized", energy_level: 4, symptoms: "", notes: "" });
      await loadAll();
      onDataChanged?.();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteJournal(id) {
    try {
      await apiRequest(`/api/journal/${id}`, { method: "DELETE" });
      setJournal((prev) => prev.filter((j) => j.id !== id));
      onDataChanged?.();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleExportData() {
    try {
      const data = await apiRequest("/api/export");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `fitness-pro-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="rounded-3xl bg-slate-900/75 border border-white/10 backdrop-blur-xl p-6 shadow-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-rose-400 flex items-center gap-2">
            <Link2 className="w-6 h-6" />
            Integration &amp; Data Management
          </h2>
          <p className="text-sm text-slate-400">
            Sync wearables &amp; health apps, record daily mood/symptom reflections, and export your archive.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportData}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-bold text-white cursor-pointer"
        >
          <Download className="w-4 h-4 text-rose-400" />
          Export JSON Archive
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {syncMessage && (
        <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 px-4 py-3 text-sm text-emerald-200">
          {syncMessage}
        </div>
      )}

      {/* Wearables & Cross-App Sync */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {integrations.map((item) => {
          const Icon = item.category === "wearable" ? Watch : Smartphone;
          return (
            <div
              key={item.id}
              className={`rounded-2xl border p-4 space-y-3 ${
                item.connected
                  ? "bg-slate-800/80 border-emerald-500/35"
                  : "bg-slate-800/40 border-white/10"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-slate-900 border border-white/10">
                    <Icon className="w-4 h-4 text-rose-300" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">{item.provider}</h3>
                    <span className="text-[11px] uppercase tracking-wider text-slate-400">
                      {item.category === "wearable" ? "Wearable Device" : "Health Platform"}
                    </span>
                  </div>
                </div>
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                    item.connected
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-slate-700 text-slate-300"
                  }`}
                >
                  {item.connected ? "Connected" : "Offline"}
                </span>
              </div>

              <p className="text-xs text-slate-300">{item.metrics_summary || "Ready to connect"}</p>
              {item.last_synced_at && (
                <p className="text-[11px] text-slate-500">
                  Last synced: {new Date(item.last_synced_at).toLocaleString()}
                </p>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleToggle(item.id)}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
                    item.connected
                      ? "bg-slate-900 hover:bg-slate-950 text-slate-300 border border-white/10"
                      : "bg-rose-500 hover:bg-rose-400 text-slate-950"
                  }`}
                >
                  {item.connected ? "Disconnect" : "Connect"}
                </button>
                {Boolean(item.connected) && (
                  <button
                    type="button"
                    onClick={() => handleSync(item.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Sync
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Health Journal */}
      <div className="grid lg:grid-cols-5 gap-6 pt-2">
        <form
          onSubmit={handleAddJournal}
          className="lg:col-span-2 rounded-2xl bg-slate-800/50 border border-white/10 p-4 space-y-3 text-xs"
        >
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <BookHeart className="w-4 h-4 text-rose-400" />
            Health Journal Entry
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="text-slate-300 block mb-1">Mood</span>
              <select
                value={journalForm.mood}
                onChange={(e) => setJournalForm({ ...journalForm, mood: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
              >
                <option value="Energized">Energized</option>
                <option value="Good">Good</option>
                <option value="Tired">Tired</option>
                <option value="Sore">Sore</option>
                <option value="Stressed">Stressed</option>
              </select>
            </label>
            <label>
              <span className="text-slate-300 block mb-1">Energy (1-5)</span>
              <input
                type="number"
                min={1}
                max={5}
                value={journalForm.energy_level}
                onChange={(e) => setJournalForm({ ...journalForm, energy_level: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
              />
            </label>
          </div>
          <input
            type="text"
            placeholder="Symptoms (optional, e.g., knee soreness)"
            value={journalForm.symptoms}
            onChange={(e) => setJournalForm({ ...journalForm, symptoms: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
          />
          <textarea
            rows={3}
            required
            placeholder="How are you feeling physically and mentally today?"
            value={journalForm.notes}
            onChange={(e) => setJournalForm({ ...journalForm, notes: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-slate-950 font-bold cursor-pointer"
          >
            Save Journal Note
          </button>
        </form>

        <div className="lg:col-span-3 rounded-2xl bg-slate-800/50 border border-white/10 p-4 space-y-3">
          <h3 className="text-sm font-bold text-white">Recent Health Reflections</h3>
          {journal.length === 0 ? (
            <p className="text-xs text-slate-400">No health journal entries yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {journal.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl bg-slate-900/70 border border-white/5 p-3.5 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 font-semibold">
                        {entry.mood}
                      </span>
                      <span className="text-slate-400">
                        Energy {entry.energy_level}/5 • {entry.date}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteJournal(entry.id)}
                      className="text-slate-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {entry.symptoms && entry.symptoms !== "None" && (
                    <div className="text-amber-300">Symptoms: {entry.symptoms}</div>
                  )}
                  <p className="text-slate-200">{entry.notes}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
