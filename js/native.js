/**
 * The iOS app's native side (ios/WordHop/WordHopApp.swift). Before the page runs it sets
 * `window.__wordHopNative = { store, fullVersion }`; calls go through the `native` message handler and resolve
 * with its reply; the app pushes changes back through `__wordHopNative.emit(event, value)`.
 * Every other edition has no native side: `hasStore()` is false and the full-version features stay hidden.
 */
const boot = globalThis.window?.__wordHopNative;
const handler = () => globalThis.window?.webkit?.messageHandlers?.native;
const listeners = new Map();

if (boot) boot.emit = (event, value) => listeners.get(event)?.forEach((listener) => listener(value));

export function hasStore() {
  return Boolean(boot?.store && handler());
}

/** Ownership as the app read it from StoreKit before the page loaded. */
export function bootFullVersion() {
  return hasStore() && boot.fullVersion === true;
}

export async function call(type, payload = {}) {
  if (!hasStore()) throw new Error('No native app');
  return handler().postMessage({ ...payload, type });
}

export function onNative(event, listener) {
  if (!listeners.has(event)) listeners.set(event, new Set());
  listeners.get(event).add(listener);
  return () => listeners.get(event).delete(listener);
}
