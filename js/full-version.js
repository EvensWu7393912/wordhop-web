/**
 * Whether this player owns the full version (custom word lists, later iCloud sync). Only the iOS app can grant it,
 * from a verified StoreKit transaction (docs/1.1-完整版设计.md); the web, WeChat and desktop editions never do,
 * so their players never see the full-version features.
 */
let owned = false;
const listeners = new Set();

export function hasFullVersion() {
  return owned;
}

export function setFullVersion(value) {
  if (owned === Boolean(value)) return;
  owned = Boolean(value);
  listeners.forEach((listener) => listener(owned));
}

export function onFullVersionChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
