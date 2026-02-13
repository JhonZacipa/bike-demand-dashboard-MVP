import { useState, useEffect, useCallback } from "react";
import { LineChart, Line, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

// ── Simulated API (replace BASE_URL with your .NET API in production) ──
const BASE_URL = null; // Set to "http://localhost:5000/api" in production

// Realistic demand model for demo
function simulateDemand(temp, humidity, wind, hour, isWeekend, season) {
  const base = 200 + 8 * temp - 0.15 * temp * temp - 1.5 * humidity + 0.5 * wind - 0.02 * wind * wind + 30 * Math.sin(Math.PI * hour / 12) + (isWeekend ? 50 : 0) + (season === 2 ? 20 : season === 4 ? -40 : 0);
  const noise = (Math.random() - 0.5) * 30;
  return Math.max(0, Math.round((base + noise) * 10) / 10);
}

function generateScenario(params) {
  return Array.from({ length: 24 }, (_, hour) => {
    const demand = simulateDemand(params.temperature, params.humidity, params.windSpeed, hour, params.isWeekend, params.season);
    const std = demand * 0.12;
    return {
      hour, label: `${hour}:00`,
      demand: Math.round(demand * 10) / 10,
      lower: Math.round(Math.max(0, demand - std) * 10) / 10,
      upper: Math.round((demand + std) * 10) / 10,
      staff: demand > 400 ? "High (4+)" : demand > 250 ? "Med (2-3)" : demand > 100 ? "Low (1-2)" : "Min (1)",
    };
  });
}

function generateSensitivity(params) {
  const results = [];
  for (let t = -5; t <= 42; t += 2) {
    const d = simulateDemand(t, params.humidity, params.windSpeed, params.hour, params.isWeekend, params.season);
    const std = d * 0.12;
    results.push({ temperature: t, demand: Math.round(d), lower: Math.round(Math.max(0, d - std)), upper: Math.round(d + std) });
  }
  return results;
}

// ── Custom Tooltip ──
const ChartTooltip = ({ active, payload, label, prefix = "" }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: "rgba(15,23,42,0.95)", border: "1px solid rgba(139,92,246,0.3)", borderRadius: 8, padding: "10px 14px", backdropFilter: "blur(8px)" }}>
      <p style={{ color: "#a5b4fc", fontSize: 11, margin: 0, fontWeight: 600, letterSpacing: 1 }}>{prefix}{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color, fontSize: 13, margin: "4px 0 0", fontFamily: "'JetBrains Mono', monospace" }}>
          {p.name}: <strong>{typeof p.value === 'number' ? p.value.toLocaleString() : p.value}</strong>
        </p>
      ))}
    </div>
  );
};

// ── Stat Card ──
const StatCard = ({ label, value, sub, color = "#a78bfa", icon }) => (
  <div style={{ background: "linear-gradient(135deg, rgba(30,27,75,0.7), rgba(15,23,42,0.9))", border: "1px solid rgba(139,92,246,0.15)", borderRadius: 14, padding: "20px 22px", flex: 1, minWidth: 160, position: "relative", overflow: "hidden" }}>
    <div style={{ position: "absolute", top: -20, right: -20, width: 80, height: 80, background: `radial-gradient(circle, ${color}15, transparent)`, borderRadius: "50%" }} />
    <div style={{ fontSize: 11, color: "#94a3b8", textTransform: "uppercase", letterSpacing: 1.5, fontWeight: 600, marginBottom: 6, display: "flex", alignItems: "center", gap: 6 }}>
      <span style={{ fontSize: 16 }}>{icon}</span>{label}
    </div>
    <div style={{ fontSize: 28, fontWeight: 800, color, fontFamily: "'JetBrains Mono', monospace", letterSpacing: -0.5 }}>{value}</div>
    {sub && <div style={{ fontSize: 11, color: "#64748b", marginTop: 4 }}>{sub}</div>}
  </div>
);

// ── Slider Input ──
const Slider = ({ label, value, onChange, min, max, step = 1, unit = "", icon }) => (
  <div style={{ marginBottom: 16 }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
      <label style={{ fontSize: 12, color: "#cbd5e1", fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
        <span style={{ fontSize: 14 }}>{icon}</span>{label}
      </label>
      <span style={{ fontSize: 13, color: "#a78bfa", fontFamily: "'JetBrains Mono', monospace", fontWeight: 700 }}>{value}{unit}</span>
    </div>
    <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))}
      style={{ width: "100%", height: 6, borderRadius: 3, appearance: "none", background: "linear-gradient(90deg, #7c3aed, #a78bfa)", cursor: "pointer", outline: "none" }} />
  </div>
);

// ── Toggle ──
const Toggle = ({ label, checked, onChange, icon }) => (
  <div onClick={() => onChange(!checked)} style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", padding: "8px 0" }}>
    <div style={{ width: 40, height: 22, borderRadius: 11, background: checked ? "#7c3aed" : "#334155", transition: "all 0.2s", position: "relative" }}>
      <div style={{ width: 18, height: 18, borderRadius: 9, background: "#fff", position: "absolute", top: 2, left: checked ? 20 : 2, transition: "all 0.2s", boxShadow: "0 1px 4px rgba(0,0,0,0.3)" }} />
    </div>
    <span style={{ fontSize: 12, color: "#cbd5e1", fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
      <span style={{ fontSize: 14 }}>{icon}</span>{label}
    </span>
  </div>
);

// ── Season Selector ──
const SeasonPicker = ({ value, onChange }) => {
  const seasons = [
    { id: 1, label: "Spring", icon: "🌱", color: "#4ade80" },
    { id: 2, label: "Summer", icon: "☀️", color: "#facc15" },
    { id: 3, label: "Fall", icon: "🍂", color: "#f97316" },
    { id: 4, label: "Winter", icon: "❄️", color: "#60a5fa" },
  ];
  return (
    <div style={{ display: "flex", gap: 6, marginBottom: 16 }}>
      {seasons.map(s => (
        <button key={s.id} onClick={() => onChange(s.id)} style={{
          flex: 1, padding: "10px 4px", borderRadius: 10, border: `2px solid ${value === s.id ? s.color : "transparent"}`,
          background: value === s.id ? `${s.color}18` : "rgba(30,41,59,0.5)", cursor: "pointer", transition: "all 0.2s",
          display: "flex", flexDirection: "column", alignItems: "center", gap: 4
        }}>
          <span style={{ fontSize: 20 }}>{s.icon}</span>
          <span style={{ fontSize: 10, color: value === s.id ? s.color : "#64748b", fontWeight: 700, textTransform: "uppercase", letterSpacing: 1 }}>{s.label}</span>
        </button>
      ))}
    </div>
  );
};

// ── Tab System ──
const Tabs = ({ active, onChange, tabs }) => (
  <div style={{ display: "flex", gap: 4, background: "rgba(15,23,42,0.6)", borderRadius: 12, padding: 4, marginBottom: 24 }}>
    {tabs.map(t => (
      <button key={t.id} onClick={() => onChange(t.id)} style={{
        flex: 1, padding: "10px 16px", borderRadius: 10, border: "none", cursor: "pointer", transition: "all 0.25s",
        background: active === t.id ? "linear-gradient(135deg, #7c3aed, #6d28d9)" : "transparent",
        color: active === t.id ? "#fff" : "#64748b", fontWeight: 700, fontSize: 13, letterSpacing: 0.3,
        boxShadow: active === t.id ? "0 2px 12px rgba(124,58,237,0.3)" : "none",
        display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
      }}>
        <span style={{ fontSize: 16 }}>{t.icon}</span>{t.label}
      </button>
    ))}
  </div>
);

// ── Main App ──
export default function App() {
  const [tab, setTab] = useState("forecast");
  const [params, setParams] = useState({ temperature: 22, humidity: 45, windSpeed: 12, isWeekend: false, isHoliday: false, season: 2 });
  const [scenarioData, setScenarioData] = useState([]);
  const [sensitivityData, setSensitivityData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modelInfo] = useState({
    model_name: "BikeDemandPredictor", model_type: "GradientBoosting + Poly(2)",
    cv_score_r2: 0.9347, cv_score_rmse: 22.41, training_samples: 5000, license: "MIT/BSD - $0"
  });

  const runPrediction = useCallback(() => {
    setLoading(true);
    setTimeout(() => {
      setScenarioData(generateScenario(params));
      setSensitivityData(generateSensitivity(params));
      setLoading(false);
    }, 300);
  }, [params]);

  useEffect(() => { runPrediction(); }, [runPrediction]);

  const peak = scenarioData.reduce((max, d) => d.demand > (max?.demand ?? 0) ? d : max, null);
  const totalDemand = scenarioData.reduce((s, d) => s + d.demand, 0);
  const avgDemand = scenarioData.length ? totalDemand / scenarioData.length : 0;

  const set = (key) => (val) => setParams(p => ({ ...p, [key]: val }));

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(160deg, #0c0a1d 0%, #0f172a 40%, #0c1222 100%)", color: "#e2e8f0", fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&family=Outfit:wght@400;600;800;900&display=swap" rel="stylesheet" />

      {/* Header */}
      <div style={{ padding: "28px 32px 20px", borderBottom: "1px solid rgba(139,92,246,0.1)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 26, fontFamily: "'Outfit', sans-serif", fontWeight: 900, letterSpacing: -0.5, background: "linear-gradient(135deg, #c4b5fd, #818cf8, #6366f1)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              🚲 Bike Demand AI
            </h1>
            <p style={{ margin: "4px 0 0", fontSize: 12, color: "#64748b", letterSpacing: 0.5 }}>
              .NET 10 + FastAPI + scikit-learn — 100% Open Source Stack
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {[
              { label: ".NET 10", color: "#6366f1", bg: "#6366f118" },
              { label: "FastAPI", color: "#10b981", bg: "#10b98118" },
              { label: "scikit-learn", color: "#f59e0b", bg: "#f59e0b18" },
              { label: "$0 License", color: "#4ade80", bg: "#4ade8018" },
            ].map(b => (
              <span key={b.label} style={{ fontSize: 10, fontWeight: 700, color: b.color, background: b.bg, padding: "4px 10px", borderRadius: 6, letterSpacing: 0.8, textTransform: "uppercase", border: `1px solid ${b.color}25` }}>
                {b.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div style={{ display: "flex", gap: 0, minHeight: "calc(100vh - 90px)" }}>
        {/* Sidebar Controls */}
        <div style={{ width: 300, flexShrink: 0, padding: "24px 20px", borderRight: "1px solid rgba(139,92,246,0.08)", background: "rgba(8,6,22,0.4)", overflowY: "auto" }}>
          <div style={{ fontSize: 11, color: "#7c3aed", fontWeight: 700, textTransform: "uppercase", letterSpacing: 2, marginBottom: 16 }}>⚙️ Parameters</div>

          <SeasonPicker value={params.season} onChange={set("season")} />
          <Slider label="Temperature" value={params.temperature} onChange={set("temperature")} min={-10} max={45} unit="°C" icon="🌡️" />
          <Slider label="Humidity" value={params.humidity} onChange={set("humidity")} min={0} max={100} unit="%" icon="💧" />
          <Slider label="Wind Speed" value={params.windSpeed} onChange={set("windSpeed")} min={0} max={60} unit=" km/h" icon="💨" />

          <div style={{ borderTop: "1px solid rgba(139,92,246,0.1)", margin: "8px 0 12px", paddingTop: 12 }}>
            <Toggle label="Weekend" checked={params.isWeekend} onChange={set("isWeekend")} icon="📅" />
            <Toggle label="Holiday" checked={params.isHoliday} onChange={set("isHoliday")} icon="🎉" />
          </div>

          {/* Model Info Card */}
          <div style={{ marginTop: 20, padding: 16, background: "rgba(30,27,75,0.5)", borderRadius: 12, border: "1px solid rgba(139,92,246,0.1)" }}>
            <div style={{ fontSize: 11, color: "#7c3aed", fontWeight: 700, textTransform: "uppercase", letterSpacing: 2, marginBottom: 12 }}>🧠 Model Info</div>
            {[
              ["Type", modelInfo.model_type],
              ["R² Score", modelInfo.cv_score_r2],
              ["RMSE", modelInfo.cv_score_rmse],
              ["Samples", modelInfo.training_samples.toLocaleString()],
              ["Cost", modelInfo.license],
            ].map(([k, v]) => (
              <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", borderBottom: "1px solid rgba(139,92,246,0.06)" }}>
                <span style={{ fontSize: 11, color: "#64748b" }}>{k}</span>
                <span style={{ fontSize: 11, color: "#c4b5fd", fontFamily: "'JetBrains Mono', monospace", fontWeight: 700 }}>{v}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Main Content */}
        <div style={{ flex: 1, padding: "24px 28px", overflowY: "auto" }}>
          {/* Stats Row */}
          <div style={{ display: "flex", gap: 14, marginBottom: 24, flexWrap: "wrap" }}>
            <StatCard label="Peak Demand" value={peak ? Math.round(peak.demand) : "—"} sub={peak ? `at ${peak.hour}:00` : ""} color="#a78bfa" icon="📈" />
            <StatCard label="Daily Total" value={Math.round(totalDemand).toLocaleString()} sub="bicycles/day" color="#818cf8" icon="🔄" />
            <StatCard label="Avg / Hour" value={Math.round(avgDemand)} sub="bicycles" color="#6366f1" icon="⏱️" />
            <StatCard label="Model R²" value={modelInfo.cv_score_r2} sub="cross-validated" color="#4ade80" icon="🎯" />
          </div>

          {/* Tabs */}
          <Tabs active={tab} onChange={setTab} tabs={[
            { id: "forecast", label: "24h Forecast", icon: "📊" },
            { id: "sensitivity", label: "Temp Sensitivity", icon: "🌡️" },
            { id: "staffing", label: "Staffing", icon: "👥" },
            { id: "architecture", label: "Architecture", icon: "🏗️" },
          ]} />

          {loading && (
            <div style={{ textAlign: "center", padding: 60, color: "#7c3aed" }}>
              <div style={{ fontSize: 32, animation: "spin 1s linear infinite" }}>⚙️</div>
              <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
              <p style={{ marginTop: 12, fontSize: 13, color: "#64748b" }}>Running inference...</p>
            </div>
          )}

          {!loading && tab === "forecast" && (
            <div>
              <h2 style={{ fontSize: 18, fontFamily: "'Outfit', sans-serif", fontWeight: 800, color: "#c4b5fd", margin: "0 0 16px" }}>24-Hour Demand Forecast</h2>
              <div style={{ background: "rgba(15,23,42,0.5)", borderRadius: 16, border: "1px solid rgba(139,92,246,0.1)", padding: "24px 16px 12px" }}>
                <ResponsiveContainer width="100%" height={360}>
                  <AreaChart data={scenarioData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gDemand" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#7c3aed" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gCI" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#6366f1" stopOpacity={0.15} />
                        <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(139,92,246,0.08)" />
                    <XAxis dataKey="label" tick={{ fill: "#64748b", fontSize: 11 }} axisLine={{ stroke: "rgba(139,92,246,0.15)" }} />
                    <YAxis tick={{ fill: "#64748b", fontSize: 11 }} axisLine={{ stroke: "rgba(139,92,246,0.15)" }} />
                    <Tooltip content={<ChartTooltip prefix="Hour: " />} />
                    <Area type="monotone" dataKey="upper" stroke="none" fill="url(#gCI)" name="Upper CI" />
                    <Area type="monotone" dataKey="lower" stroke="none" fill="transparent" name="Lower CI" />
                    <Area type="monotone" dataKey="demand" stroke="#7c3aed" strokeWidth={2.5} fill="url(#gDemand)" name="Predicted Demand" dot={false} activeDot={{ r: 5, fill: "#a78bfa", stroke: "#7c3aed", strokeWidth: 2 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {!loading && tab === "sensitivity" && (
            <div>
              <h2 style={{ fontSize: 18, fontFamily: "'Outfit', sans-serif", fontWeight: 800, color: "#c4b5fd", margin: "0 0 16px" }}>Temperature Sensitivity Analysis</h2>
              <div style={{ background: "rgba(15,23,42,0.5)", borderRadius: 16, border: "1px solid rgba(139,92,246,0.1)", padding: "24px 16px 12px" }}>
                <ResponsiveContainer width="100%" height={360}>
                  <AreaChart data={sensitivityData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gSens" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="#f59e0b" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(139,92,246,0.08)" />
                    <XAxis dataKey="temperature" tick={{ fill: "#64748b", fontSize: 11 }} label={{ value: "Temperature (°C)", position: "insideBottom", offset: -2, style: { fill: "#64748b", fontSize: 11 } }} />
                    <YAxis tick={{ fill: "#64748b", fontSize: 11 }} />
                    <Tooltip content={<ChartTooltip prefix="Temp: " />} />
                    <Area type="monotone" dataKey="upper" stroke="none" fill="rgba(245,158,11,0.08)" name="Upper CI" />
                    <Area type="monotone" dataKey="lower" stroke="none" fill="transparent" name="Lower CI" />
                    <Line type="monotone" dataKey="demand" stroke="#f59e0b" strokeWidth={2.5} name="Demand" dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <p style={{ fontSize: 12, color: "#64748b", marginTop: 12, fontStyle: "italic" }}>
                La demanda muestra una relación cuadrática con la temperatura — crece hasta ~25°C y luego decrece por el calor excesivo.
              </p>
            </div>
          )}

          {!loading && tab === "staffing" && (
            <div>
              <h2 style={{ fontSize: 18, fontFamily: "'Outfit', sans-serif", fontWeight: 800, color: "#c4b5fd", margin: "0 0 16px" }}>Staffing Recommendations</h2>
              <div style={{ background: "rgba(15,23,42,0.5)", borderRadius: 16, border: "1px solid rgba(139,92,246,0.1)", padding: "24px 16px 12px" }}>
                <ResponsiveContainer width="100%" height={360}>
                  <BarChart data={scenarioData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(139,92,246,0.08)" />
                    <XAxis dataKey="label" tick={{ fill: "#64748b", fontSize: 11 }} />
                    <YAxis tick={{ fill: "#64748b", fontSize: 11 }} />
                    <Tooltip content={<ChartTooltip prefix="Hour: " />} />
                    <Bar dataKey="demand" name="Demand" radius={[4, 4, 0, 0]}
                      fill="#7c3aed"
                      fillOpacity={0.8}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 10, marginTop: 16 }}>
                {scenarioData.filter((_, i) => i % 3 === 0).map(d => (
                  <div key={d.hour} style={{ background: "rgba(30,27,75,0.4)", borderRadius: 10, padding: "10px 14px", border: "1px solid rgba(139,92,246,0.08)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 12, color: "#94a3b8", fontFamily: "'JetBrains Mono', monospace" }}>{d.label}</span>
                    <span style={{ fontSize: 11, fontWeight: 700, color: d.demand > 400 ? "#f87171" : d.demand > 250 ? "#facc15" : d.demand > 100 ? "#4ade80" : "#64748b", background: d.demand > 400 ? "#f8717118" : d.demand > 250 ? "#facc1518" : d.demand > 100 ? "#4ade8018" : "#64748b18", padding: "3px 8px", borderRadius: 6 }}>
                      {d.staff}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!loading && tab === "architecture" && (
            <div>
              <h2 style={{ fontSize: 18, fontFamily: "'Outfit', sans-serif", fontWeight: 800, color: "#c4b5fd", margin: "0 0 16px" }}>System Architecture — $0 Licensing</h2>
              <div style={{ display: "grid", gap: 16 }}>
                {/* Architecture Diagram */}
                <div style={{ background: "rgba(15,23,42,0.5)", borderRadius: 16, border: "1px solid rgba(139,92,246,0.1)", padding: 28 }}>
                  <div style={{ display: "flex", gap: 20, justifyContent: "center", alignItems: "stretch", flexWrap: "wrap" }}>
                    {[
                      { title: "Frontend", icon: "🎨", tech: "React + Recharts", license: "MIT", color: "#60a5fa", desc: "Interactive dashboard SPA" },
                      { title: ".NET 10 API", icon: "🔵", tech: "ASP.NET Core", license: "MIT", color: "#818cf8", desc: "BFF + Business Logic" },
                      { title: "AI Service", icon: "🐍", tech: "FastAPI + sklearn", license: "MIT/BSD", color: "#10b981", desc: "ML Model Serving" },
                      { title: "Database", icon: "🐘", tech: "PostgreSQL", license: "PostgreSQL", color: "#f59e0b", desc: "Data Persistence" },
                    ].map((s, i) => (
                      <div key={s.title} style={{ flex: "1 1 180px", maxWidth: 220 }}>
                        <div style={{ background: `${s.color}08`, border: `2px solid ${s.color}30`, borderRadius: 14, padding: 20, textAlign: "center", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", position: "relative" }}>
                          <div style={{ fontSize: 36 }}>{s.icon}</div>
                          <div style={{ fontSize: 15, fontWeight: 800, color: s.color, fontFamily: "'Outfit', sans-serif", marginTop: 8 }}>{s.title}</div>
                          <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 4 }}>{s.tech}</div>
                          <div style={{ fontSize: 10, color: "#64748b", marginTop: 2 }}>{s.desc}</div>
                          <div style={{ marginTop: 8, fontSize: 10, fontWeight: 700, color: "#4ade80", background: "#4ade8012", padding: "3px 8px", borderRadius: 4, display: "inline-block", alignSelf: "center" }}>
                            {s.license} — FREE
                          </div>
                        </div>
                        {i < 3 && <div style={{ textAlign: "center", color: "#4a3878", fontSize: 20, margin: "8px 0", display: "none" }}>→</div>}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Cost Breakdown */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                  <div style={{ background: "rgba(15,23,42,0.5)", borderRadius: 16, border: "1px solid rgba(74,222,128,0.15)", padding: 24 }}>
                    <h3 style={{ fontSize: 14, color: "#4ade80", fontFamily: "'Outfit', sans-serif", fontWeight: 800, margin: "0 0 14px", display: "flex", alignItems: "center", gap: 8 }}>
                      ✅ Completamente Gratis
                    </h3>
                    {["SDK .NET 10 (MIT)", "ASP.NET Core runtime", "Python 3.13 + FastAPI", "scikit-learn / PyTorch", "React + todas las libs", "PostgreSQL", "VS Code", "Git + GitHub", "Docker Engine", "Linux (Ubuntu/Debian)"].map(item => (
                      <div key={item} style={{ fontSize: 12, color: "#94a3b8", padding: "4px 0", borderBottom: "1px solid rgba(74,222,128,0.05)", display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ color: "#4ade80", fontSize: 10 }}>●</span> {item}
                      </div>
                    ))}
                  </div>
                  <div style={{ background: "rgba(15,23,42,0.5)", borderRadius: 16, border: "1px solid rgba(251,191,36,0.15)", padding: 24 }}>
                    <h3 style={{ fontSize: 14, color: "#fbbf24", fontFamily: "'Outfit', sans-serif", fontWeight: 800, margin: "0 0 14px", display: "flex", alignItems: "center", gap: 8 }}>
                      💰 Costos en Producción (Infraestructura)
                    </h3>
                    {[
                      ["Servidor cloud (VPS)", "~$5-20/mes"],
                      ["GPU (si modelo grande)", "~$30-100/mes"],
                      ["Dominio", "~$12/año"],
                      ["SSL Certificate", "GRATIS (Let's Encrypt)"],
                      ["CI/CD (GitHub Actions)", "GRATIS (2000 min/mes)"],
                      ["Container Registry", "GRATIS (GitHub/Docker Hub)"],
                      ["Monitoring (Grafana)", "GRATIS (self-hosted)"],
                    ].map(([item, cost]) => (
                      <div key={item} style={{ fontSize: 12, color: "#94a3b8", padding: "5px 0", borderBottom: "1px solid rgba(251,191,36,0.05)", display: "flex", justifyContent: "space-between" }}>
                        <span>{item}</span>
                        <span style={{ color: cost.includes("GRATIS") ? "#4ade80" : "#fbbf24", fontFamily: "'JetBrains Mono', monospace", fontSize: 11, fontWeight: 700 }}>{cost}</span>
                      </div>
                    ))}
                    <div style={{ marginTop: 12, padding: 10, background: "rgba(251,191,36,0.08)", borderRadius: 8, fontSize: 12, color: "#fbbf24", textAlign: "center", fontWeight: 700 }}>
                      Total mínimo producción: ~$17/mes
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
