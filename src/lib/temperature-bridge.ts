/**
 * OSIRIS — the link between the Temperature toggle and the temperature layer.
 *
 * The toggle lives in the layer panel; the layer draws on the map, from a
 * component mounted beside the map controls. Neither holds the other, so the
 * panel publishes the toggle's state here and the layer's power button asks,
 * through here, for it to be switched off.
 */

type Listener = (on: boolean) => void;

const listeners = new Set<Listener>();
const offRequests = new Set<() => void>();
let current = false;

export const getTemperatureLayer = (): boolean => current;

/** The layer panel says whether the Temperature toggle is on. */
export function publishTemperatureLayer(on: boolean): void {
  if (on === current) return;
  current = on;
  listeners.forEach(fn => fn(on));
}

/** The layer hears the toggle change. Returns the way to stop listening. */
export function subscribeTemperatureLayer(fn: Listener): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/** The layer's power button: ask the panel to switch the toggle off. */
export function requestTemperatureOff(): void {
  offRequests.forEach(fn => fn());
}

/** The panel hears that request. Returns the way to stop listening. */
export function onTemperatureOffRequest(fn: () => void): () => void {
  offRequests.add(fn);
  return () => { offRequests.delete(fn); };
}
