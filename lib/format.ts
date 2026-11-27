// Dates are formatted on the server in one fixed locale and zone, so the
// HTML never disagrees with the browser during hydration.
const zone = () => process.env.TZ || "Europe/London";

// dd/mm/yyyy hh:mm, the way enterprise systems show it.
export function formatDateTime(d: Date) {
  return d.toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short", timeZone: zone() }).replace(",", "");
}

export function formatRelative(d: Date, now = new Date()) {
  const s = Math.round((now.getTime() - d.getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  const days = Math.round(h / 24);
  if (days < 7) return days === 1 ? "yesterday" : `${days} days ago`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: zone() });
}

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
