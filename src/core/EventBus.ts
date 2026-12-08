/**
 * Minimal typed publish/subscribe bus.
 * Simulation systems emit events; UI and rendering subscribe.
 * Keeps gameplay logic decoupled from presentation.
 */
export type EventMap = Record<string, unknown>;
export type Listener<T> = (payload: T) => void;

export class EventBus<E extends EventMap> {
  private readonly listeners = new Map<keyof E, Set<Listener<never>>>();

  on<K extends keyof E>(type: K, listener: Listener<E[K]>): () => void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(listener as Listener<never>);
    return () => this.off(type, listener);
  }

  once<K extends keyof E>(type: K, listener: Listener<E[K]>): () => void {
    const off = this.on(type, (payload) => {
      off();
      listener(payload);
    });
    return off;
  }

  off<K extends keyof E>(type: K, listener: Listener<E[K]>): void {
    this.listeners.get(type)?.delete(listener as Listener<never>);
  }

  emit<K extends keyof E>(type: K, payload: E[K]): void {
    const set = this.listeners.get(type);
    if (!set) return;
    // Copy so listeners may unsubscribe while being notified.
    for (const listener of [...set]) (listener as Listener<E[K]>)(payload);
  }

  clear(): void {
    this.listeners.clear();
  }
}
