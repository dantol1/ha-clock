/**
 * Weather Clock Card for Home Assistant
 * A beautiful clock + live weather + forecast + indoor sensors card.
 * Design based on Stitch project 6827087008748898547 (Wall Tablet + Mobile).
 *
 * https://github.com/your-name/weather-clock-card
 */

const CARD_VERSION = "1.0.1";
const CARD_TAG = "weather-clock-card";
const BREAKPOINT = 640;

const CLOUD_PATH =
  "M22 46H47C51.97 46 56 41.97 56 37C56 32.38 52.52 28.58 48.03 28.06C46.53 22.84 41.72 19 36 19C29.37 19 24 24.37 24 31C24 31.34 24.02 31.68 24.05 32.01C19.53 32.49 16 36.32 16 41C16 43.76 18.24 46 21 46H22Z";

const MOON_PATH_24 =
  "M19.5 14.5C18.3 15 17 15.2 15.6 15.2C11 15.2 7.3 11.5 7.3 6.9C7.3 5.5 7.6 4.2 8.1 3C4.8 4.2 2.5 7.3 2.5 11C2.5 15.7 6.3 19.5 11 19.5C14.7 19.5 17.8 17.2 19.5 14.5Z";

const CONDITION_LABELS = {
  "clear-night": "Clear Night",
  cloudy: "Cloudy",
  exceptional: "Exceptional",
  fog: "Fog",
  hail: "Hail",
  lightning: "Lightning",
  "lightning-rainy": "Thunderstorms",
  partlycloudy: "Partly Cloudy",
  pouring: "Heavy Rain",
  rainy: "Rain",
  snowy: "Snow",
  "snowy-rainy": "Sleet",
  sunny: "Sunny",
  windy: "Windy",
  "windy-variant": "Windy",
};

const DEFAULT_CONFIG = {
  entity: undefined,
  sun_entity: "sun.sun",
  name: undefined,
  time_format: "auto",
  units: "auto",
  show_seconds: true,
  sensors: [],
};

const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[char]));

const toNumber = (value) => {
  if (value === null || value === undefined || value === "" || typeof value === "boolean") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function conditionLabel(condition) {
  if (!condition) return "—";
  if (CONDITION_LABELS[condition]) return CONDITION_LABELS[condition];
  return String(condition)
    .replace(/-/g, " ")
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

function conditionKind(condition, isNight) {
  switch (condition) {
    case "sunny":
      return isNight ? "moon" : "sun";
    case "clear-night":
      return "moon";
    case "partlycloudy":
      return isNight ? "partly-night" : "partly";
    case "cloudy":
      return "cloud";
    case "rainy":
      return "rain";
    case "pouring":
      return "pouring";
    case "snowy":
      return "snow";
    case "snowy-rainy":
      return "sleet";
    case "hail":
      return "hail";
    case "fog":
      return "fog";
    case "windy":
    case "windy-variant":
      return "wind";
    case "lightning":
    case "lightning-rainy":
      return "storm";
    case "exceptional":
      return "cloud";
    default:
      return isNight ? "partly-night" : "partly";
  }
}

function compassDirection(bearing) {
  if (bearing === null || bearing === undefined || bearing === "") return "";
  if (typeof bearing === "string") {
    const n = Number(bearing);
    if (!Number.isFinite(n)) return bearing;
    bearing = n;
  }
  const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  const index = Math.round((((Number(bearing) % 360) + 360) % 360) / 22.5) % 16;
  return dirs[index];
}

/* ------------------------------- SVG icons ------------------------------- */

let svgUid = 0;

function sunRays(cx, cy, r1, r2) {
  const angles = [0, 45, 90, 135, 180, 225, 270, 315];
  const lines = angles.map((angle) => {
    const rad = (angle * Math.PI) / 180;
    const x1 = (cx + Math.cos(rad) * r1).toFixed(2);
    const y1 = (cy + Math.sin(rad) * r1).toFixed(2);
    const x2 = (cx + Math.cos(rad) * r2).toFixed(2);
    const y2 = (cy + Math.sin(rad) * r2).toFixed(2);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  });
  return `<g stroke="#FFB95F" stroke-width="2.5" stroke-linecap="round">${lines.join("")}</g>`;
}

function moonShape(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})"><path d="${MOON_PATH_24}" fill="#8ED5FF"/></g>`;
}

function snowflake(cx, cy, r = 4) {
  const lines = [0, 60, 120].map((angle) => {
    const rad = (angle * Math.PI) / 180;
    const dx = Math.cos(rad) * r;
    const dy = Math.sin(rad) * r;
    return `<line x1="${(cx - dx).toFixed(2)}" y1="${(cy - dy).toFixed(2)}" x2="${(cx + dx).toFixed(2)}" y2="${(cy + dy).toFixed(2)}"/>`;
  });
  return `<g stroke="#8ED5FF" stroke-width="2.2" stroke-linecap="round">${lines.join("")}</g>`;
}

function weatherIcon(kind, size = 22) {
  const id = `wc${++svgUid}`;
  const defs = `<defs>
    <radialGradient id="${id}-sun" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFD180"/><stop offset="100%" stop-color="#EE9800"/>
    </radialGradient>
    <linearGradient id="${id}-cloud" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F1F6FC"/><stop offset="100%" stop-color="#B9CBE0"/>
    </linearGradient>
  </defs>`;
  const cloud = (dy = 0) => `<path transform="translate(0 ${dy})" d="${CLOUD_PATH}" fill="url(#${id}-cloud)"/>`;
  let body = "";

  switch (kind) {
    case "sun":
      body = `<circle cx="32" cy="32" r="13" fill="url(#${id}-sun)"/>${sunRays(32, 32, 18.5, 24.5)}`;
      break;
    case "moon":
      body = `${moonShape(4, 4, 2.6)}<circle cx="47" cy="14" r="2" fill="#DCE3F1"/><circle cx="52" cy="23" r="1.3" fill="#DCE3F1"/>`;
      break;
    case "partly":
      body = `<circle cx="24" cy="22" r="11" fill="url(#${id}-sun)"/>${sunRays(24, 22, 15.5, 20)}${cloud(4)}`;
      break;
    case "partly-night":
      body = `${moonShape(6, 2, 1.95)}<circle cx="44" cy="8" r="1.6" fill="#DCE3F1"/>${cloud(4)}`;
      break;
    case "cloud":
      body = cloud(4);
      break;
    case "rain":
      body = `${cloud(-4)}<g stroke="#38BDF8" stroke-width="3.5" stroke-linecap="round"><line x1="24" y1="50" x2="21" y2="58"/><line x1="34" y1="50" x2="31" y2="58"/><line x1="44" y1="50" x2="41" y2="58"/></g>`;
      break;
    case "pouring":
      body = `${cloud(-6)}<g stroke="#38BDF8" stroke-width="3.5" stroke-linecap="round"><line x1="20" y1="48" x2="16" y2="59"/><line x1="30" y1="48" x2="26" y2="59"/><line x1="40" y1="48" x2="36" y2="59"/><line x1="50" y1="48" x2="46" y2="59"/></g>`;
      break;
    case "snow":
      body = `${cloud(-6)}${snowflake(21, 53, 4.5)}${snowflake(36, 56, 4.5)}${snowflake(48, 51, 4.5)}`;
      break;
    case "sleet":
      body = `${cloud(-6)}<line x1="24" y1="49" x2="21" y2="57" stroke="#38BDF8" stroke-width="3.5" stroke-linecap="round"/>${snowflake(38, 55, 4)}${snowflake(49, 50, 3.5)}`;
      break;
    case "fog":
      body = `<g stroke="#9AA8B8" stroke-width="4" stroke-linecap="round"><line x1="12" y1="22" x2="48" y2="22"/><line x1="16" y1="33" x2="54" y2="33"/><line x1="10" y1="44" x2="44" y2="44"/><line x1="20" y1="55" x2="52" y2="55"/></g>`;
      break;
    case "wind":
      body = `<g stroke="#8ED5FF" stroke-width="4" stroke-linecap="round" fill="none"><path d="M8 23H36C41 23 44 20 44 16.5C44 13 41 10 37.5 10C34.5 10 32 12.2 31.5 15"/><path d="M8 34H48C53 34 56 37 56 40.5C56 44 53 47 49.5 47C46.5 47 44 45 43 42.5"/><path d="M12 45H27C31 45 34 47.5 34 51"/></g>`;
      break;
    case "storm":
      body = `${cloud(-8)}<path d="M34 40L23 54H32L28 63L43 47H34L38 40Z" fill="#FFB95F"/>`;
      break;
    case "hail":
      body = `${cloud(-4)}<circle cx="22" cy="52" r="3" fill="#8ED5FF"/><circle cx="34" cy="56" r="3" fill="#8ED5FF"/><circle cx="46" cy="51" r="3" fill="#8ED5FF"/>`;
      break;
    default:
      body = cloud(4);
  }

  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" aria-hidden="true">${defs}${body}</svg>`;
}

/* ------------------------------- UI icons ------------------------------- */

const UI_ICON_PATHS = {
  twilight: `<path d="M2 18h20"/><path d="M7 18a5 5 0 0 1 10 0"/><path d="M12 4v3"/><path d="M5.5 8.5l2 2"/><path d="M18.5 8.5l-2 2"/>`,
  night: `<path d="M20.5 14.6A8.6 8.6 0 0 1 9.4 3.5a8.6 8.6 0 1 0 11.1 11.1Z" fill="currentColor" stroke="none"/>`,
  thermostat: `<path d="M14 14.76V5a2 2 0 0 0-4 0v9.76a4 4 0 1 0 4 0Z"/><circle cx="12" cy="17.5" r="1.8" fill="currentColor" stroke="none"/>`,
  water_drop: `<path d="M12 3s6 6.2 6 10.2a6 6 0 0 1-12 0C6 9.2 12 3 12 3Z" fill="currentColor" stroke="none"/>`,
  air: `<path d="M3 8h10a3 3 0 1 0-3-3"/><path d="M3 12h16a3 3 0 1 1-3 3"/><path d="M3 16h8a2.5 2.5 0 1 1-2.5 2.5"/>`,
  weekend: `<path d="M5 11V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3"/><path d="M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v4H3v-4Z"/>`,
  bed: `<path d="M3 7v11"/><path d="M3 14h18v4"/><path d="M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="1.7" fill="currentColor" stroke="none"/>`,
  eco: `<path d="M5 19c0-8 5-13 14-13 0 9-5 14-13 14-1 0-1 0-1-1Z" fill="currentColor" stroke="none"/><path d="M6 18c3-4 6-7 10-9" stroke="#19222E" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
  mode_heat: `<path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-5 .4 1.5 1.2 2 2 2 0-2.5.5-5 1-7Z" fill="currentColor" stroke="none"/>`,
  sensors: `<circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none"/><path d="M12 5a7 7 0 0 1 7 7"/><path d="M12 19a7 7 0 0 1-7-7"/><path d="M12 8.5a3.5 3.5 0 0 1 3.5 3.5"/>`,
  home: `<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/><path d="M10 19.5v-5h4v5"/>`,
  lightbulb: `<path d="M9 18h6"/><path d="M10 21h4"/><path d="M8.5 14.5A6 6 0 1 1 15.5 14.5c-.8.8-1 1.6-1 2.5h-5c0-.9-.2-1.7-1-2.5Z"/>`,
  door: `<path d="M6 21V4h12v17"/><path d="M4 21h16"/><circle cx="14.5" cy="12.5" r="1" fill="currentColor" stroke="none"/>`,
  window: `<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M12 4v16M4 12h16"/>`,
  power: `<path d="M12 3v9"/><path d="M7 6.5a7 7 0 1 0 10 0"/>`,
  bolt: `<path d="M13 2 5 13h6l-1 9 8-11h-6l1-9Z" fill="currentColor" stroke="none"/>`,
  gauge: `<path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4-6"/><circle cx="12" cy="17" r="1.5" fill="currentColor" stroke="none"/>`,
};

const UI_ICON_ALIASES = {
  thermometer: "thermostat",
  temperature: "thermostat",
  water: "water_drop",
  humidity: "water_drop",
  wind: "air",
  light: "lightbulb",
  fire: "mode_heat",
  climate: "mode_heat",
  sofa: "weekend",
  air_quality: "eco",
};

function uiIcon(name, size = 16) {
  const key = UI_ICON_ALIASES[name] || name;
  const body = UI_ICON_PATHS[key] || UI_ICON_PATHS.sensors;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

/* ---------------------------------- CSS ---------------------------------- */

const CSS = `
:host {
  --bg-surface: #19222E;
  --bg-surface-high: #222D3C;
  --border-subtle: rgba(189, 200, 209, 0.12);
  --border-bright: rgba(142, 213, 255, 0.28);
  --text-primary: #DCE3F1;
  --text-secondary: #9AA8B8;
  --text-muted: #6C7B8C;
  --sky: #8ED5FF;
  --sky-strong: #38BDF8;
  --sun: #FFB95F;
  --sun-strong: #EE9800;
  --emerald: #4EE6AA;
  --font-display: 'Alatsi', 'Instrument Sans', sans-serif;
  --font-sans: 'Instrument Sans', system-ui, -apple-system, sans-serif;
  --font-mono: 'Red Hat Mono', ui-monospace, monospace;
  display: block;
  color: var(--text-primary);
  font-family: var(--font-sans);
  -webkit-font-smoothing: antialiased;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

.ha-card {
  position: relative;
  width: 100%;
  background: radial-gradient(120% 110% at 88% 0%, rgba(56, 189, 248, 0.14) 0%, rgba(255, 185, 95, 0.06) 38%, rgba(17, 24, 34, 0) 70%),
              linear-gradient(165deg, #161F2B 0%, #0E151F 100%);
  border: 1px solid var(--border-subtle);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  color: var(--text-primary);
  box-shadow: 0 24px 48px -12px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.08);
}

.ha-card.wide {
  padding: 24px 26px;
  gap: 20px;
  border-radius: 28px;
}

.ha-card.narrow {
  padding: 18px;
  gap: 14px;
  border-radius: 26px;
}

/* Top bar */
.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.location-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
  letter-spacing: 0.01em;
  min-width: 0;
}

.location-badge > span:last-child {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.live-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--emerald);
  box-shadow: 0 0 10px rgba(78, 230, 170, 0.7);
  animation: wc-pulse 2.6s ease-in-out infinite;
  flex-shrink: 0;
}

@keyframes wc-pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.55; transform: scale(0.85); }
}

.controls-group {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.toggle-pill {
  display: inline-flex;
  background: rgba(8, 15, 24, 0.55);
  border: 1px solid var(--border-subtle);
  border-radius: 999px;
  padding: 3px;
  gap: 2px;
}

.toggle-btn {
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.2s ease;
  line-height: 1.2;
}

.toggle-btn:hover {
  color: var(--text-secondary);
}

.toggle-btn.active {
  background: var(--bg-surface-high);
  color: var(--text-primary);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
}

button:focus-visible,
[role="button"]:focus-visible {
  outline: 2px solid var(--sky-strong);
  outline-offset: 2px;
}

/* Wide layout */
.hero-grid {
  display: grid;
  grid-template-columns: 0.95fr 1.1fr;
  gap: 22px;
  align-items: center;
}

.clock-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.time-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.wide .clock-digits {
  font-family: var(--font-display);
  font-size: 72px;
  line-height: 0.96;
  letter-spacing: -0.02em;
  color: #F4F7FC;
  font-variant-numeric: tabular-nums;
}

.clock-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.clock-seconds {
  font-family: var(--font-mono);
  font-size: 18px;
  font-weight: 500;
  color: var(--sky);
  font-variant-numeric: tabular-nums;
}

.clock-ampm {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  letter-spacing: 0.06em;
}

.wide .date-line {
  font-size: 16px;
  font-weight: 500;
  color: var(--text-secondary);
  margin-top: 2px;
}

.sun-track-wrap {
  margin-top: 10px;
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: 310px;
}

.sun-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 2px;
}

.sun-time {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-secondary);
  white-space: nowrap;
}

.sun-time svg {
  color: var(--sun);
  flex-shrink: 0;
}

.sun-bar {
  position: relative;
  flex: 1;
  height: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
}

.sun-bar-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, rgba(255, 185, 95, 0.35), var(--sun));
  transition: width 0.6s ease;
}

.sun-dot {
  position: absolute;
  top: 50%;
  transform: translate(-50%, -50%);
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--sun);
  border: 2px solid #111822;
  box-shadow: 0 0 12px rgba(255, 185, 95, 0.9);
  transition: left 0.6s ease;
}

.weather-hero {
  background: rgba(25, 34, 46, 0.72);
  border: 1px solid var(--border-subtle);
  border-radius: 22px;
  padding: 14px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  cursor: pointer;
  transition: border-color 0.2s ease, background 0.2s ease;
  min-width: 0;
}

.weather-hero:hover {
  border-color: var(--border-bright);
  background: rgba(28, 39, 53, 0.82);
}

.weather-main {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex-shrink: 0;
}

.weather-icon-box {
  width: 52px;
  height: 52px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.temp-stack {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.wide .current-temp {
  font-family: var(--font-display);
  font-size: 42px;
  line-height: 1;
  color: #F4F7FC;
  font-variant-numeric: tabular-nums;
}

.wide .condition-label {
  font-size: 14px;
  font-weight: 600;
  color: var(--sky);
  margin-top: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 170px;
}

.weather-stats {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: flex-end;
  text-align: right;
  min-width: 0;
}

.stat-chip {
  font-family: var(--font-mono);
  font-size: 11px;
  line-height: 1.4;
  color: var(--text-secondary);
  display: inline-flex;
  align-items: flex-start;
  justify-content: flex-end;
  gap: 4px;
  max-width: 100%;
  text-align: right;
}

.stat-chip svg {
  color: var(--text-muted);
  flex-shrink: 0;
  margin-top: 1px;
}

/* Forecast panels */
.forecast-grid {
  display: grid;
  grid-template-columns: 1.15fr 1fr;
  gap: 16px;
}

.panel {
  background: rgba(21, 28, 38, 0.72);
  border: 1px solid var(--border-subtle);
  border-radius: 20px;
  padding: 14px 16px;
  min-width: 0;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  gap: 8px;
}

.panel-title {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-muted);
}

.panel-sub {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--sky);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.hourly-list {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 6px;
}

.hour-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 10px 4px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid transparent;
  cursor: pointer;
  transition: all 0.18s ease;
  appearance: none;
  font-family: inherit;
  color: inherit;
}

.hour-item:hover {
  background: rgba(255, 255, 255, 0.05);
}

.hour-item.active {
  background: rgba(56, 189, 248, 0.12);
  border-color: var(--border-bright);
}

.hour-time {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-secondary);
  white-space: nowrap;
}

.hour-item.active .hour-time {
  color: var(--sky);
  font-weight: 600;
}

.hour-icon {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.hour-temp {
  font-family: var(--font-mono);
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
}

.hour-precip {
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--sky);
  min-height: 13px;
}

.daily-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.day-row {
  display: grid;
  grid-template-columns: 44px 24px 32px 1fr 32px;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.day-name {
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
}

.day-icon {
  width: 22px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.day-temp-low {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--text-muted);
  text-align: right;
}

.day-temp-high {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 600;
  color: var(--text-primary);
  text-align: right;
}

.range-track {
  position: relative;
  height: 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.07);
  overflow: hidden;
}

.range-fill {
  position: absolute;
  top: 0;
  bottom: 0;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--sky-strong), var(--sun));
}

.empty-msg {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-muted);
  padding: 6px 2px;
}

/* Sensors (shared) */
.sensors-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
}

.sensors-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}

.sensor-tile {
  background: rgba(25, 34, 46, 0.65);
  border: 1px solid var(--border-subtle);
  border-radius: 16px;
  padding: 11px 13px;
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  transition: border-color 0.2s ease, background 0.2s ease;
  min-width: 0;
}

.sensor-tile:hover {
  border-color: var(--border-bright);
  background: rgba(28, 39, 53, 0.8);
}

.sensor-icon {
  width: 34px;
  height: 34px;
  border-radius: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.sensor-icon.sky {
  background: rgba(56, 189, 248, 0.14);
  color: var(--sky);
}

.sensor-icon.sun {
  background: rgba(255, 185, 95, 0.14);
  color: var(--sun);
}

.sensor-icon.emerald {
  background: rgba(78, 230, 170, 0.14);
  color: var(--emerald);
}

.sensor-icon svg {
  display: block;
}

.sensor-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.sensor-label {
  font-size: 11px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sensor-value {
  font-family: var(--font-mono);
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sensor-value small {
  font-weight: 400;
  color: var(--text-secondary);
}

/* Narrow layout */
.narrow .top-bar {
  gap: 8px;
}

.narrow .location-badge {
  gap: 7px;
  font-size: 12px;
}

.narrow .live-dot {
  width: 7px;
  height: 7px;
}

.narrow .toggle-pill {
  padding: 2px;
}

.narrow .toggle-btn {
  font-size: 10px;
  padding: 3px 8px;
}

.hero-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.narrow .clock-block {
  gap: 2px;
}

.time-line {
  display: flex;
  align-items: baseline;
  gap: 5px;
}

.narrow .clock-digits {
  font-family: var(--font-display);
  font-size: 48px;
  line-height: 0.98;
  color: #F4F7FC;
  font-variant-numeric: tabular-nums;
}

.narrow .clock-ampm {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  color: var(--sky);
  letter-spacing: 0.04em;
}

.narrow .date-line {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
  margin-top: 0;
}

.weather-pill {
  display: flex;
  align-items: center;
  gap: 10px;
  background: rgba(25, 34, 46, 0.78);
  border: 1px solid var(--border-subtle);
  border-radius: 18px;
  padding: 10px 12px;
  cursor: pointer;
  transition: border-color 0.2s ease, background 0.2s ease;
  min-width: 0;
}

.weather-pill:hover {
  border-color: var(--border-bright);
  background: rgba(28, 39, 53, 0.85);
}

.weather-pill svg {
  flex-shrink: 0;
}

.temp-col {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  min-width: 0;
}

.narrow .current-temp {
  font-family: var(--font-display);
  font-size: 32px;
  line-height: 1;
  color: #F4F7FC;
  font-variant-numeric: tabular-nums;
}

.narrow .condition-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--sky);
  margin-top: 2px;
  white-space: nowrap;
}

.narrow .sun-time {
  font-size: 10px;
  gap: 3px;
}

.narrow .sun-time svg {
  width: 13px;
  height: 13px;
}

.narrow .sun-bar {
  height: 3px;
}

.narrow .sun-dot {
  width: 8px;
  height: 8px;
  box-shadow: 0 0 8px rgba(255, 185, 95, 0.9);
}

.narrow .forecast-panel {
  background: rgba(21, 28, 38, 0.72);
  border: 1px solid var(--border-subtle);
  border-radius: 18px;
  padding: 12px;
}

.narrow .panel-header {
  margin-bottom: 10px;
}

.narrow .panel-title {
  font-size: 11px;
  letter-spacing: 0.07em;
}

.narrow .hourly-list {
  grid-template-columns: repeat(5, 1fr);
  gap: 5px;
}

.narrow .hour-item {
  gap: 6px;
  padding: 8px 2px;
  border-radius: 12px;
}

.narrow .hour-time {
  font-size: 10px;
}

.narrow .hour-temp {
  font-size: 13px;
}

.narrow .daily-list {
  gap: 7px;
}

.narrow .day-row {
  grid-template-columns: 42px 22px 28px 1fr 28px;
  gap: 6px;
  font-size: 12px;
}

.narrow .day-temp-low,
.narrow .day-temp-high {
  font-size: 11px;
}

.narrow .range-track {
  height: 4px;
}

.narrow .sensors-grid .sensor-tile {
  border-radius: 14px;
  padding: 9px 11px;
  gap: 9px;
}

.narrow .sensor-icon {
  width: 28px;
  height: 28px;
  border-radius: 9px;
}

.narrow .sensor-icon svg {
  width: 16px;
  height: 16px;
}

.narrow .sensor-label {
  font-size: 10px;
}

.narrow .sensor-value {
  font-size: 12px;
}

@media (prefers-reduced-motion: reduce) {
  .live-dot { animation: none; }
  .sun-bar-fill, .sun-dot { transition: none; }
}
`;

/* ---------------------------------- Card --------------------------------- */

class WeatherClockCard extends HTMLElement {
  static getConfigElement() {
    return document.createElement("weather-clock-card-editor");
  }

  static getStubConfig(hass) {
    let entity = "weather.forecast_home";
    if (hass && hass.states) {
      const found = Object.keys(hass.states).find((id) => id.startsWith("weather."));
      if (found) entity = found;
    }
    return { entity };
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });

    this._config = null;
    this._hass = null;
    this._root = null;
    this._lastSig = null;
    this._mode = "wide";

    this._forecast = { hourly: [], daily: [], legacy: [] };
    this._subs = [];
    this._subEntity = null;
    this._fetching = false;

    this._selectedHour = 0;
    this._tab = "hourly";
    this._unitOverride = null;
    this._timeOverride = null;

    this._timer = null;
    this._ro = null;

    this._onClick = this._onClick.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
  }

  /* ------------------------------ lifecycle ------------------------------ */

  setConfig(config) {
    if (!config || !config.entity) {
      throw new Error("Please define a weather entity (entity: weather.your_entity)");
    }
    const sensors = Array.isArray(config.sensors)
      ? config.sensors
          .map((s) => (typeof s === "string" ? { entity: s } : s))
          .filter((s) => s && s.entity)
      : [];

    this._config = { ...DEFAULT_CONFIG, ...config, sensors };
    this._unitOverride = null;
    this._timeOverride = null;
    this._selectedHour = 0;
    this._tab = "hourly";
    this._lastSig = null;

    this._teardownSubs();
    this._subEntity = null;
    this._forecast = { hourly: [], daily: [], legacy: [] };

    if (this.isConnected && this._hass) this._render(true);
  }

  set hass(hass) {
    this._hass = hass;
    if (this._config && this.isConnected) this._render();
  }

  get hass() {
    return this._hass;
  }

  connectedCallback() {
    this._ensureShell();

    if (this._ro) this._ro.disconnect();
    this._ro = new ResizeObserver(() => this._render());
    this._ro.observe(this);

    if (this._timer) clearInterval(this._timer);
    this._timer = setInterval(() => this._tick(), 1000);

    this._lastSig = null;
    if (this._config && this._hass) this._render(true);
  }

  disconnectedCallback() {
    if (this._timer) clearInterval(this._timer);
    this._timer = null;
    if (this._ro) this._ro.disconnect();
    this._ro = null;
    this._teardownSubs();
    this._subEntity = null;
  }

  getCardSize() {
    return this._mode === "narrow" ? 9 : 8;
  }

  _ensureShell() {
    if (this._root) return;
    const style = document.createElement("style");
    style.textContent = CSS;
    this._root = document.createElement("div");
    this._root.className = "card-root";
    this._root.addEventListener("click", this._onClick);
    this._root.addEventListener("keydown", this._onKeyDown);
    this.shadowRoot.append(style, this._root);
  }

  _teardownSubs() {
    for (const unsub of this._subs) {
      try {
        if (typeof unsub === "function") unsub();
      } catch (_err) {
        /* ignore */
      }
    }
    this._subs = [];
    this._fetching = false;
  }

  /* ----------------------------- data + clock ---------------------------- */

  _locale() {
    return (
      (this._hass && this._hass.locale && this._hass.locale.language) ||
      (typeof navigator !== "undefined" && navigator.language) ||
      "en-US"
    );
  }

  _dateString(date, options) {
    try {
      return date.toLocaleDateString(this._locale(), options);
    } catch (_err) {
      return date.toLocaleDateString("en-US", options);
    }
  }

  _is24() {
    if (this._timeOverride !== null) return this._timeOverride;
    const fmt = this._config ? this._config.time_format : "auto";
    if (fmt === "24") return true;
    if (fmt === "12") return false;
    const locFmt = this._hass && this._hass.locale && this._hass.locale.time_format;
    if (locFmt === "24") return true;
    if (locFmt === "12") return false;
    return false;
  }

  _systemUnit() {
    const temp = this._hass && this._hass.config && this._hass.config.unit_system
      ? this._hass.config.unit_system.temperature
      : "°C";
    return /F/i.test(String(temp)) ? "F" : "C";
  }

  _unit() {
    if (this._unitOverride) return this._unitOverride;
    const cfgUnit = this._config ? this._config.units : "auto";
    if (cfgUnit === "C" || cfgUnit === "F") return cfgUnit;
    return this._systemUnit();
  }

  _isTempUnit(unit) {
    return typeof unit === "string" && /(?:°\s*[CF]|^[CF]$)/i.test(unit.trim());
  }

  _fmtTemp(raw, decimals = 0) {
    const value = toNumber(raw);
    if (value === null) return "—";
    const from = this._systemUnit();
    const to = this._unit();
    let v = value;
    if (from !== to) v = to === "F" ? (value * 9) / 5 + 32 : ((value - 32) * 5) / 9;
    return `${v.toFixed(decimals)}°`;
  }

  _formatClock(now, time24) {
    let h = now.getHours();
    const m = String(now.getMinutes()).padStart(2, "0");
    const s = String(now.getSeconds()).padStart(2, "0");
    if (time24) {
      return { digits: `${String(h).padStart(2, "0")}:${m}`, ampm: "24H", seconds: s };
    }
    const suffix = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return { digits: `${h}:${m}`, ampm: suffix, seconds: s };
  }

  _timeOfDay(date, time24) {
    const h = date.getHours();
    const m = String(date.getMinutes()).padStart(2, "0");
    if (time24) return `${String(h).padStart(2, "0")}:${m}`;
    return `${h % 12 || 12}:${m} ${h >= 12 ? "PM" : "AM"}`;
  }

  _hourLabel(date, time24) {
    const h = date.getHours();
    if (time24) return `${String(h).padStart(2, "0")}:00`;
    return `${h % 12 || 12}${h >= 12 ? "p" : "a"}`;
  }

  _fmtSunTime(ms) {
    const d = new Date(ms);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  _isNight(weatherState) {
    const sun = this._hass && this._config ? this._hass.states[this._config.sun_entity] : null;
    if (sun && (sun.state === "above_horizon" || sun.state === "below_horizon")) {
      return sun.state === "below_horizon";
    }
    if (weatherState && weatherState.state === "clear-night") return true;
    const h = new Date().getHours();
    return h < 6 || h >= 20;
  }

  _sunInfo() {
    if (!this._hass || !this._config) return null;
    const sun = this._hass.states[this._config.sun_entity];
    if (!sun) return null;
    const nextRise = Date.parse(sun.attributes && sun.attributes.next_rising);
    const nextSet = Date.parse(sun.attributes && sun.attributes.next_setting);
    if (!Number.isFinite(nextRise) || !Number.isFinite(nextSet)) return null;

    const now = Date.now();
    const DAY = 86400000;
    let rise;
    let set;

    if (sun.state === "above_horizon") {
      set = nextSet;
      rise = nextRise - DAY;
      if (rise > now) rise -= DAY;
    } else {
      const riseDate = new Date(nextRise);
      const nowDate = new Date(now);
      const sameDay =
        riseDate.getFullYear() === nowDate.getFullYear() &&
        riseDate.getMonth() === nowDate.getMonth() &&
        riseDate.getDate() === nowDate.getDate();
      if (sameDay && nextRise > now) {
        rise = nextRise;
        set = nextSet;
      } else {
        rise = nextRise - DAY;
        set = nextSet - DAY;
      }
    }

    if (!Number.isFinite(rise) || !Number.isFinite(set) || set <= rise) return null;
    const pct = clamp((now - rise) / (set - rise), 0, 1);
    return { pct, start: rise, end: set };
  }

  /* ------------------------------- forecast ------------------------------ */

  _setupForecast() {
    if (!this._hass || !this._config) return;
    const entity = this._config.entity;
    const st = this._hass.states[entity];
    const legacy = st && st.attributes && Array.isArray(st.attributes.forecast) ? st.attributes.forecast : [];
    this._forecast.legacy = legacy;

    if (this._subEntity === entity) return;

    this._teardownSubs();
    this._subEntity = entity;
    this._forecast.hourly = [];
    this._forecast.daily = [];

    this._fetchForecastOnce();

    const conn = this._hass.connection;
    if (!conn || typeof conn.subscribeMessage !== "function") return;

    for (const type of ["hourly", "daily"]) {
      try {
        conn
          .subscribeMessage(
            (event) => {
              if (this._subEntity !== entity) return;
              const fc = Array.isArray(event) ? event : (event && (event.forecast || event.forecasts)) || [];
              if (Array.isArray(fc) && fc.length) {
                this._forecast[type] = fc;
                this._render(true);
              }
            },
            { type: "weather/subscribe_forecast", entity_id: entity, forecast_type: type }
          )
          .then((unsub) => {
            if (this._subEntity !== entity) {
              try {
                if (typeof unsub === "function") unsub();
              } catch (_err) {
                /* ignore */
              }
              return;
            }
            if (typeof unsub === "function") this._subs.push(unsub);
          })
          .catch(() => {
            /* older backends: fall back to service call / legacy attribute */
          });
      } catch (_err) {
        /* ignore */
      }
    }
  }

  async _fetchForecastOnce() {
    if (this._fetching || !this._hass || !this._config) return;
    const hass = this._hass;
    const entity = this._config.entity;
    if (typeof hass.callService !== "function") return;
    this._fetching = true;
    try {
      for (const type of ["hourly", "daily"]) {
        try {
          const res = await hass.callService(
            "weather",
            "get_forecasts",
            { entity_id: entity, type },
            undefined,
            false,
            true
          );
          if (this._subEntity !== entity) return;
          const data = (res && res.response && res.response[entity]) || (res && res[entity]);
          const fc = data && data.forecast;
          if (Array.isArray(fc) && fc.length && (!this._forecast[type] || !this._forecast[type].length)) {
            this._forecast[type] = fc;
            this._render(true);
          }
        } catch (_err) {
          /* integration may not support this forecast type */
        }
      }
    } finally {
      this._fetching = false;
    }
  }

  /* ------------------------------- render -------------------------------- */

  _signature(mode) {
    const cfg = this._config;
    const hass = this._hass;
    const ids = new Set([cfg.entity, cfg.sun_entity].filter(Boolean));
    for (const s of cfg.sensors || []) {
      if (s.entity) ids.add(s.entity);
      if (s.secondary_entity) ids.add(s.secondary_entity);
    }
    const states = [];
    for (const id of ids) {
      const st = hass.states[id];
      if (!st) {
        states.push(`${id}:∅`);
        continue;
      }
      const a = st.attributes || {};
      states.push(
        [
          id,
          st.state,
          st.last_updated,
          a.friendly_name,
          a.unit_of_measurement,
          a.temperature,
          a.current_temperature,
          a.hvac_action,
          a.humidity,
          a.wind_speed,
          a.wind_bearing,
          a.wind_speed_unit,
          a.apparent_temperature,
          a.feels_like,
          a.next_rising,
          a.next_setting,
        ]
          .map((v) => (v === undefined || v === null ? "" : v))
          .join("|")
      );
    }
    return [
      mode,
      this._is24(),
      this._unit(),
      this._tab,
      this._selectedHour,
      cfg.name || "",
      cfg.show_seconds !== false,
      JSON.stringify(cfg.sensors || []),
      states.join(";"),
      JSON.stringify(this._forecast.hourly || []),
      JSON.stringify(this._forecast.daily || []),
      JSON.stringify(this._forecast.legacy || []),
    ].join("~");
  }

  _render(force = false) {
    if (!this._config || !this._hass) return;
    this._ensureShell();
    this._setupForecast();

    const measured = this.clientWidth || (this._root && this._root.getBoundingClientRect().width) || 760;
    const mode = measured < BREAKPOINT ? "narrow" : "wide";
    this._mode = mode;

    const sig = this._signature(mode);
    if (!force && sig === this._lastSig) return;
    this._lastSig = sig;

    const view = this._buildView();
    this._root.innerHTML = mode === "wide" ? this._wideHtml(view) : this._narrowHtml(view);
    this._applyClock();
  }

  _tick() {
    if (!this._root || !this._hass || !this._config) return;
    this._applyClock();
  }

  _applyClock() {
    if (!this._root) return;
    const now = new Date();
    const time24 = this._is24();
    const t = this._formatClock(now, time24);

    const digits = this._root.querySelector("#clockDigits");
    if (digits) digits.textContent = t.digits;
    const seconds = this._root.querySelector("#clockSeconds");
    if (seconds) seconds.textContent = t.seconds;
    const ampm = this._root.querySelector("#clockAmPm");
    if (ampm) ampm.textContent = t.ampm;
    const dateEl = this._root.querySelector("#dateLine");
    if (dateEl) {
      const opts =
        this._mode === "narrow"
          ? { weekday: "short", month: "short", day: "numeric" }
          : { weekday: "long", month: "long", day: "numeric" };
      dateEl.textContent = this._dateString(now, opts);
    }
    this._updateSun();
  }

  _updateSun() {
    if (!this._root) return;
    const sun = this._sunInfo();
    if (!sun) return;
    const pct = `${(sun.pct * 100).toFixed(1)}%`;
    const fill = this._root.querySelector(".sun-bar-fill");
    const dot = this._root.querySelector(".sun-dot");
    if (fill) fill.style.width = pct;
    if (dot) dot.style.left = pct;
    const start = this._root.querySelector(".sun-start");
    const end = this._root.querySelector(".sun-end");
    if (start) start.textContent = this._fmtSunTime(sun.start);
    if (end) end.textContent = this._fmtSunTime(sun.end);
  }

  _buildView() {
    const hass = this._hass;
    const cfg = this._config;
    const st = hass.states[cfg.entity];
    const attrs = (st && st.attributes) || {};
    const now = new Date();
    const time24 = this._is24();
    const night = this._isNight(st);

    const location = cfg.name || attrs.friendly_name || cfg.entity || "Home";

    const nowMs = now.getTime();
    let hourlySource = this._forecast.hourly || [];
    if (!hourlySource.length && this._forecast.legacy && this._forecast.legacy.length) {
      const legacyHourly = this._forecast.legacy.filter((item) => {
        const ms = Date.parse(item && item.datetime);
        return Number.isFinite(ms) && ms > nowMs && ms - nowMs <= 48 * 3600 * 1000;
      });
      if (legacyHourly.length > 1) hourlySource = legacyHourly;
    }
    const dailySource = (this._forecast.daily && this._forecast.daily.length
      ? this._forecast.daily
      : this._forecast.legacy) || [];

    const currentTemp = toNumber(attrs.temperature);
    const currentCond = st ? st.state : "unavailable";

    // Hours: first entry = live "Now", followed by upcoming hourly forecast
    const hours = [
      {
        time: now,
        isNow: true,
        temp: currentTemp,
        condition: currentCond,
        label: st ? conditionLabel(currentCond) : "Unavailable",
        precip: toNumber(hourlySource[0] && hourlySource[0].precipitation_probability),
      },
    ];
    const future = hourlySource
      .map((item) => ({ item, ms: Date.parse(item && item.datetime) }))
      .filter(({ ms }) => Number.isFinite(ms) && ms > nowMs)
      .slice(0, 6);
    for (const { item, ms } of future) {
      const date = new Date(ms);
      const condition = item.condition || currentCond;
      hours.push({
        time: date,
        isNow: false,
        temp: toNumber(item.temperature),
        condition,
        label: conditionLabel(condition),
        precip: toNumber(item.precipitation_probability),
      });
    }

    const selIdx = clamp(Number(this._selectedHour) || 0, 0, hours.length - 1);
    const hero = hours[selIdx] || hours[0];

    // Days
    const days = dailySource.slice(0, 5).map((item, idx) => {
      const ms = Date.parse(item && item.datetime);
      const date = Number.isFinite(ms) ? new Date(ms) : null;
      const high = toNumber(item && item.temperature);
      const low = toNumber(item && item.templow);
      return {
        day: idx === 0 ? "Today" : date ? this._dateString(date, { weekday: "short" }) : `Day ${idx + 1}`,
        condition: (item && item.condition) || "",
        high: high !== null ? high : low,
        low: low !== null ? low : high,
        precip: toNumber(item && item.precipitation_probability),
      };
    });

    const lows = days.map((d) => d.low).filter((v) => v !== null);
    const highs = days.map((d) => d.high).filter((v) => v !== null);
    const minAll = lows.length ? Math.min(...lows) : 0;
    let maxAll = highs.length ? Math.max(...highs) : minAll + 1;
    if (maxAll <= minAll) maxAll = minAll + 1;
    const span = maxAll - minAll;
    for (const d of days) {
      if (d.low === null || d.high === null) {
        d.left = 0;
        d.width = 0;
        continue;
      }
      d.left = clamp(((d.low - minAll) / span) * 100, 0, 100);
      d.width = clamp(((d.high - d.low) / span) * 100, 6, 100 - d.left);
    }

    // Weather stats (wide panel)
    const stats = [];
    const feels = toNumber(attrs.apparent_temperature) ?? toNumber(attrs.feels_like);
    const todayHigh = days[0] ? days[0].high : null;
    const todayLow = days[0] ? days[0].low : null;
    let line1 = "";
    if (feels !== null) line1 += `Feels ${this._fmtTemp(feels)}`;
    if (todayHigh !== null || todayLow !== null) {
      const hl = [];
      if (todayHigh !== null) hl.push(`H ${this._fmtTemp(todayHigh)}`);
      if (todayLow !== null) hl.push(`L ${this._fmtTemp(todayLow)}`);
      line1 += `${line1 ? " · " : ""}${hl.join(" ")}`;
    }
    if (line1) stats.push({ icon: "thermostat", text: line1 });

    const humidity = toNumber(attrs.humidity);
    const rain =
      toNumber(days[0] && days[0].precip) ?? toNumber(hours[1] && hours[1].precip);
    let line2 = "";
    if (humidity !== null) line2 += `${Math.round(humidity)}%`;
    if (rain !== null) line2 += `${line2 ? " · " : ""}${Math.round(rain)}% rain`;
    if (line2) stats.push({ icon: "water_drop", text: line2 });

    const windSpeed = toNumber(attrs.wind_speed);
    if (windSpeed !== null) {
      const windUnit = attrs.wind_speed_unit || "";
      const dir = compassDirection(attrs.wind_bearing);
      let text = `${Math.round(windSpeed)}${windUnit ? ` ${windUnit}` : ""}`;
      if (dir) text += ` ${dir}`;
      stats.push({ icon: "air", text });
    }

    // Sensor tiles
    const sensors = (cfg.sensors || []).map((s) => this._sensorInfo(s)).filter(Boolean);

    const sun = this._sunInfo();

    // Hourly hint
    const selItem = hero;
    const hintTime = this._timeOfDay(selItem.time, time24);
    const hourlyHint = selIdx === 0 ? `Now · ${hintTime}` : `Preview · ${hintTime}`;

    // Daily hint
    const dailyHint = days.length > 1 ? `${conditionLabel(days[1].condition)} ${days[1].day}` : "";

    return {
      hass,
      cfg,
      st,
      attrs,
      now,
      time24,
      night,
      location,
      currentTemp,
      hours,
      selIdx,
      hero,
      heroTemp: this._fmtTemp(hero.temp, 0),
      heroLabel: hero.label,
      heroKind: conditionKind(hero.condition, night),
      days,
      stats,
      sensors,
      sun,
      hourlyHint,
      dailyHint,
    };
  }

  _sensorInfo(cfg) {
    const hass = this._hass;
    const entity = cfg.entity;
    const st = hass.states[entity];
    if (!st) return null;

    const attrs = st.attributes || {};
    const domain = entity.split(".")[0];
    const name = cfg.name || attrs.friendly_name || entity;
    const icon = cfg.icon || "sensors";
    const color = ["sky", "sun", "emerald"].includes(cfg.color) ? cfg.color : "sky";
    const unit = cfg.unit !== undefined ? cfg.unit : attrs.unit_of_measurement || "";
    const raw = toNumber(st.state);
    const decimals = toNumber(cfg.decimals);

    let primary = "—";
    let secondary = "";

    if (domain === "climate") {
      const val = toNumber(attrs.current_temperature) ?? toNumber(attrs.temperature);
      primary = val !== null ? this._fmtTemp(val, decimals !== null ? decimals : 1) : st.state;
      const action = attrs.hvac_action || st.state;
      const ACTION_LABELS = { heating: "Heat", cooling: "Cool", drying: "Dry", fan: "Fan", idle: "Idle", off: "Off" };
      secondary = cfg.secondary || attrs.preset_mode || ACTION_LABELS[action] || action;
    } else if (raw !== null && this._isTempUnit(unit)) {
      primary = this._fmtTemp(raw, decimals !== null ? decimals : 1);
    } else if (raw !== null) {
      const dec = decimals !== null ? decimals : Number.isInteger(raw) ? 0 : 1;
      const suffix = unit ? (unit === "%" || unit.startsWith("°") ? unit : ` ${unit}`) : "";
      primary = `${raw.toFixed(dec)}${suffix}`;
    } else {
      primary = st.state;
    }

    if (!secondary) {
      if (cfg.secondary_entity) {
        const st2 = hass.states[cfg.secondary_entity];
        if (st2) {
          const a2 = st2.attributes || {};
          const u2 = a2.unit_of_measurement || "";
          const n2 = toNumber(st2.state);
          if (n2 !== null && u2 === "%") secondary = `${Math.round(n2)}%`;
          else if (n2 !== null && this._isTempUnit(u2)) secondary = this._fmtTemp(n2, 0);
          else if (n2 !== null) secondary = `${n2}${u2 ? ` ${u2}` : ""}`;
          else secondary = `${st2.state}${u2 ? ` ${u2}` : ""}`;
        }
      } else if (cfg.secondary_attribute) {
        const v = attrs[cfg.secondary_attribute];
        if (v !== undefined && v !== null && v !== "") secondary = String(v);
      } else if (cfg.secondary !== undefined && cfg.secondary !== null) {
        secondary = String(cfg.secondary);
      }
    }

    return { entity, name, icon, color, primary, secondary };
  }

  /* ------------------------------ HTML views ----------------------------- */

  _sunHtml(sun, cls) {
    if (!sun) return "";
    const pct = `${(sun.pct * 100).toFixed(1)}%`;
    return `<div class="${cls}" title="Daylight progress">
      <span class="sun-time">${uiIcon("twilight", 14)}<span class="sun-start">${this._fmtSunTime(sun.start)}</span></span>
      <div class="sun-bar">
        <div class="sun-bar-fill" style="width:${pct}"></div>
        <div class="sun-dot" style="left:${pct}"></div>
      </div>
      <span class="sun-time">${uiIcon("night", 14)}<span class="sun-end">${this._fmtSunTime(sun.end)}</span></span>
    </div>`;
  }

  _togglesHtml() {
    const time24 = this._is24();
    const unit = this._unit();
    return `<div class="controls-group">
      <div class="toggle-pill" role="group" aria-label="Time format">
        <button class="toggle-btn ${time24 ? "" : "active"}" data-time="12" type="button">12H</button>
        <button class="toggle-btn ${time24 ? "active" : ""}" data-time="24" type="button">24H</button>
      </div>
      <div class="toggle-pill" role="group" aria-label="Temperature unit">
        <button class="toggle-btn ${unit === "C" ? "active" : ""}" data-unit="C" type="button">°C</button>
        <button class="toggle-btn ${unit === "F" ? "active" : ""}" data-unit="F" type="button">°F</button>
      </div>
    </div>`;
  }

  _hourItemHtml(hour, idx, time24, withPrecip) {
    const active = idx === this._selIdx ? "active" : "";
    const precip = hour.precip !== null && hour.precip > 0 ? `${Math.round(hour.precip)}%` : "·";
    return `<button class="hour-item ${active}" type="button" data-hour="${idx}" aria-label="${esc(hour.label)} ${esc(this._fmtTemp(hour.temp, 0))}">
      <span class="hour-time">${hour.isNow ? "Now" : this._hourLabel(hour.time, time24)}</span>
      <span class="hour-icon">${weatherIcon(conditionKind(hour.condition, this._nightForHour(hour)), 22)}</span>
      <span class="hour-temp">${esc(this._fmtTemp(hour.temp, 0))}</span>
      ${withPrecip ? `<span class="hour-precip">${precip}</span>` : ""}
    </button>`;
  }

  _nightForHour(hour) {
    if (hour.isNow) return this._night;
    return hour.time.getHours() < 6 || hour.time.getHours() >= 20;
  }

  _dailyRowsHtml(days) {
    if (!days.length) return `<div class="empty-msg">No daily forecast available</div>`;
    return days
      .map((d) => {
        const low = d.low !== null ? this._fmtTemp(d.low, 0) : "—";
        const high = d.high !== null ? this._fmtTemp(d.high, 0) : "—";
        const icon = weatherIcon(conditionKind(d.condition, false), 22);
        return `<div class="day-row">
          <span class="day-name">${esc(d.day)}</span>
          <span class="day-icon">${icon}</span>
          <span class="day-temp-low">${esc(low)}</span>
          <div class="range-track"><div class="range-fill" style="left:${d.left.toFixed(1)}%; width:${d.width.toFixed(1)}%"></div></div>
          <span class="day-temp-high">${esc(high)}</span>
        </div>`;
      })
      .join("");
  }

  _sensorTileHtml(s) {
    return `<div class="sensor-tile" role="button" tabindex="0" data-entity="${esc(s.entity)}" aria-label="${esc(s.name)} ${esc(s.primary)}${s.secondary ? ` ${esc(s.secondary)}` : ""}">
      <div class="sensor-icon ${s.color}">${uiIcon(s.icon, 19)}</div>
      <div class="sensor-info">
        <span class="sensor-label">${esc(s.name)}</span>
        <span class="sensor-value">${esc(s.primary)}${s.secondary ? ` <small>· ${esc(s.secondary)}</small>` : ""}</span>
      </div>
    </div>`;
  }

  _wideHtml(view) {
    this._selIdx = view.selIdx;
    this._night = view.night;

    const statsHtml = view.stats
      .map((s) => `<span class="stat-chip">${uiIcon(s.icon, 14)}<span>${esc(s.text)}</span></span>`)
      .join("");

    const hoursWide = view.hours.slice(0, 6);
    const hourlyHtml = hoursWide.map((h, i) => this._hourItemHtml(h, i, view.time24, true)).join("");
    const hourlyFoot = hoursWide.length <= 1 ? `<div class="empty-msg" style="margin-top:8px">No hourly forecast available</div>` : "";

    const sensorsHtml = view.sensors.length
      ? `<div class="sensors-row" style="grid-template-columns: repeat(${Math.min(4, view.sensors.length)}, 1fr)">
          ${view.sensors.map((s) => this._sensorTileHtml(s)).join("")}
        </div>`
      : "";

    const showSeconds = view.cfg.show_seconds !== false;

    return `<div class="ha-card wide">
      <div class="top-bar">
        <div class="location-badge">
          <span class="live-dot"></span>
          <span>${esc(view.location)}</span>
        </div>
        ${this._togglesHtml()}
      </div>

      <div class="hero-grid">
        <div class="clock-block">
          <div class="time-row">
            <span class="clock-digits" id="clockDigits"></span>
            <div class="clock-meta">
              ${showSeconds ? `<span class="clock-seconds" id="clockSeconds"></span>` : ""}
              <span class="clock-ampm" id="clockAmPm"></span>
            </div>
          </div>
          <div class="date-line" id="dateLine"></div>
          ${this._sunHtml(view.sun, "sun-track-wrap")}
        </div>

        <div class="weather-hero" role="button" tabindex="0" data-entity="${esc(view.cfg.entity)}" aria-label="Weather details">
          <div class="weather-main">
            <div class="weather-icon-box">${weatherIcon(view.heroKind, 52)}</div>
            <div class="temp-stack">
              <div class="current-temp">${esc(view.heroTemp)}</div>
              <div class="condition-label">${esc(view.heroLabel)}</div>
            </div>
          </div>
          <div class="weather-stats">${statsHtml}</div>
        </div>
      </div>

      <div class="forecast-grid">
        <div class="panel">
          <div class="panel-header">
            <span class="panel-title">Hourly Forecast</span>
            <span class="panel-sub">${esc(view.hourlyHint)}</span>
          </div>
          <div class="hourly-list">${hourlyHtml}</div>
          ${hourlyFoot}
        </div>

        <div class="panel">
          <div class="panel-header">
            <span class="panel-title">5-Day Outlook</span>
            ${view.dailyHint ? `<span class="panel-sub">${esc(view.dailyHint)}</span>` : ""}
          </div>
          <div class="daily-list">${this._dailyRowsHtml(view.days)}</div>
        </div>
      </div>

      ${sensorsHtml}
    </div>`;
  }

  _narrowHtml(view) {
    this._selIdx = view.selIdx;
    this._night = view.night;

    const tab = this._tab === "daily" ? "daily" : "hourly";
    const hoursNarrow = view.hours.slice(0, 5);
    let forecastBody;
    if (tab === "hourly") {
      const items = hoursNarrow.map((h, i) => this._hourItemHtml(h, i, view.time24, false)).join("");
      forecastBody = `<div class="hourly-list">${items}</div>${
        hoursNarrow.length <= 1 ? `<div class="empty-msg">No hourly forecast available</div>` : ""
      }`;
    } else {
      forecastBody = `<div class="daily-list">${this._dailyRowsHtml(view.days)}</div>`;
    }

    const sensorsHtml = view.sensors.length
      ? `<div class="sensors-grid" style="grid-template-columns: repeat(${Math.min(2, view.sensors.length)}, 1fr)">
          ${view.sensors.map((s) => this._sensorTileHtml(s)).join("")}
        </div>`
      : "";

    return `<div class="ha-card narrow">
      <div class="top-bar">
        <div class="location-badge">
          <span class="live-dot"></span>
          <span>${esc(view.location)}</span>
        </div>
        ${this._togglesHtml()}
      </div>

      <div class="hero-row">
        <div class="clock-block">
          <div class="time-line">
            <span class="clock-digits" id="clockDigits"></span>
            <span class="clock-ampm" id="clockAmPm"></span>
          </div>
          <div class="date-line" id="dateLine"></div>
        </div>

        <div class="weather-pill" role="button" tabindex="0" data-entity="${esc(view.cfg.entity)}" aria-label="Weather details">
          ${weatherIcon(view.heroKind, 36)}
          <div class="temp-col">
            <span class="current-temp">${esc(view.heroTemp)}</span>
            <span class="condition-label">${esc(view.heroLabel)}</span>
          </div>
        </div>
      </div>

      ${this._sunHtml(view.sun, "sun-row")}

      <div class="forecast-panel">
        <div class="panel-header">
          <span class="panel-title">Forecast</span>
          <div class="toggle-pill" role="group" aria-label="Forecast type">
            <button class="toggle-btn ${tab === "hourly" ? "active" : ""}" data-tab="hourly" type="button">Hourly</button>
            <button class="toggle-btn ${tab === "daily" ? "active" : ""}" data-tab="daily" type="button">5-Day</button>
          </div>
        </div>
        ${forecastBody}
      </div>

      ${sensorsHtml}
    </div>`;
  }

  /* ------------------------------- events -------------------------------- */

  _onClick(ev) {
    const el = ev.target instanceof Element ? ev.target : null;
    if (!el) return;

    const timeBtn = el.closest("[data-time]");
    if (timeBtn) {
      this._timeOverride = timeBtn.dataset.time === "24";
      this._render(true);
      return;
    }

    const unitBtn = el.closest("[data-unit]");
    if (unitBtn) {
      this._unitOverride = unitBtn.dataset.unit;
      this._render(true);
      return;
    }

    const tabBtn = el.closest("[data-tab]");
    if (tabBtn) {
      this._tab = tabBtn.dataset.tab === "daily" ? "daily" : "hourly";
      this._render(true);
      return;
    }

    const hourBtn = el.closest("[data-hour]");
    if (hourBtn) {
      const idx = Number(hourBtn.dataset.hour);
      if (Number.isFinite(idx)) {
        this._selectedHour = Math.max(0, idx);
        this._render(true);
      }
      return;
    }

    const entityEl = el.closest("[data-entity]");
    if (entityEl) {
      this.dispatchEvent(
        new CustomEvent("hass-more-info", {
          detail: { entityId: entityEl.dataset.entity },
          bubbles: true,
          composed: true,
        })
      );
    }
  }

  _onKeyDown(ev) {
    if (ev.key !== "Enter" && ev.key !== " ") return;
    const el = ev.target instanceof Element ? ev.target : null;
    if (!el) return;
    const entityEl = el.closest("[data-entity]");
    if (entityEl && el === entityEl) {
      ev.preventDefault();
      entityEl.click();
    }
  }
}

/* --------------------------------- Editor -------------------------------- */

const EDITOR_LABELS = {
  entity: "Weather entity",
  name: "Location name (optional)",
  sun_entity: "Sun entity",
  time_format: "Time format",
  units: "Temperature unit",
  show_seconds: "Show seconds",
};

class WeatherClockCardEditor extends HTMLElement {
  constructor() {
    super();
    this._config = {};
    this._hass = null;
    this._form = null;
  }

  setConfig(config) {
    this._config = config || {};
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._form) this._form.hass = hass;
  }

  get hass() {
    return this._hass;
  }

  _render() {
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (schema) => EDITOR_LABELS[schema.name] || schema.name;
      this._form.addEventListener("value-changed", (ev) => {
        ev.stopPropagation();
        this.dispatchEvent(
          new CustomEvent("config-changed", {
            detail: { config: ev.detail.value },
            bubbles: true,
            composed: true,
          })
        );
      });
      this.appendChild(this._form);
    }

    this._form.hass = this._hass;
    this._form.data = { ...this._config };
    this._form.schema = [
      {
        name: "entity",
        required: true,
        selector: { entity: { domain: "weather" } },
      },
      {
        name: "name",
        selector: { text: {} },
      },
      {
        name: "sun_entity",
        selector: { entity: { domain: "sun" } },
      },
      {
        name: "time_format",
        selector: {
          select: {
            mode: "dropdown",
            options: [
              { value: "auto", label: "Follow Home Assistant" },
              { value: "12", label: "12-hour" },
              { value: "24", label: "24-hour" },
            ],
          },
        },
      },
      {
        name: "units",
        selector: {
          select: {
            mode: "dropdown",
            options: [
              { value: "auto", label: "Follow Home Assistant" },
              { value: "C", label: "Celsius" },
              { value: "F", label: "Fahrenheit" },
            ],
          },
        },
      },
      {
        name: "show_seconds",
        selector: { boolean: {} },
      },
    ];
  }
}

if (!customElements.get("weather-clock-card-editor")) {
  customElements.define("weather-clock-card-editor", WeatherClockCardEditor);
}

if (!customElements.get(CARD_TAG)) {
  customElements.define(CARD_TAG, WeatherClockCard);
}

const FONT_LINKS = [
  "https://fonts.googleapis.com/css2?family=Alatsi&family=Instrument+Sans:wght@400;500;600;700&family=Red+Hat+Mono:wght@400;500;600&display=swap",
];

function ensureFonts() {
  if (typeof document === "undefined" || !document.head) return;
  for (const href of FONT_LINKS) {
    if (document.head.querySelector(`link[data-wc-font="${href}"]`)) continue;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.dataset.wcFont = href;
    document.head.appendChild(link);
  }
}

ensureFonts();

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === CARD_TAG)) {
  window.customCards.push({
    type: CARD_TAG,
    name: "Weather Clock",
    description: "A beautiful clock, live weather, forecast and indoor sensors card.",
    preview: true,
  });
}

console.info(
  `%c WEATHER-CLOCK-CARD %c v${CARD_VERSION} `,
  "color: #0E151F; background: #8ED5FF; font-weight: 700; padding: 2px 4px; border-radius: 4px 0 0 4px;",
  "color: #8ED5FF; background: #161F2B; font-weight: 600; padding: 2px 4px; border-radius: 0 4px 4px 0;"
);
