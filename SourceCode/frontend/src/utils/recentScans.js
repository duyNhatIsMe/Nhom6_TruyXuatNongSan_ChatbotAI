const STORAGE_KEY = 'd4t_recent_scans';
const MAX_ITEMS = 6;

export function getRecentScans() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRecentScan(entry) {
  if (!entry?.trace_code || !entry?.qr) return;
  try {
    const current = getRecentScans().filter(
      (item) => String(item.trace_code).toUpperCase() !== String(entry.trace_code).toUpperCase()
    );
    const next = [
      {
        trace_code: entry.trace_code,
        qr: entry.qr,
        product_name: entry.product_name || '',
        product_image: entry.product_image || '',
        farm_name: entry.farm_name || '',
        scanned_at: entry.scanned_at || new Date().toISOString(),
      },
      ...current,
    ].slice(0, MAX_ITEMS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearRecentScans() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
