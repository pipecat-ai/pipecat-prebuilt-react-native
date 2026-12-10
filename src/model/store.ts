import { useSyncExternalStore } from 'react';

/** State that components read a piece of, re-rendering only when that piece changes. */
export class Store<T> {
  private state: T;
  private readonly listeners = new Set<() => void>();

  constructor(initial: T) {
    this.state = initial;
  }

  get = (): T => this.state;

  set = (update: Partial<T> | ((state: T) => Partial<T>)): void => {
    const changes = typeof update === 'function' ? update(this.state) : update;
    this.state = { ...this.state, ...changes };
    this.listeners.forEach((listener) => listener());
  };

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
}

/** The piece of `store` that `select` picks, which must keep its identity while unchanged. */
export function useStore<T, S>(store: Store<T>, select: (state: T) => S): S {
  return useSyncExternalStore(store.subscribe, () => select(store.get()));
}
