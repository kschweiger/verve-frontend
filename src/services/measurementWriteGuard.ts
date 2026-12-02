import { reactive } from 'vue';

// State outlives the view so an in-flight write remains exclusive across remounts.
const pendingAccounts = reactive(new Set<string>());
const listeners = new Set<(account: string) => void>();

export function measurementWritePending(account: string | null): boolean {
  return account !== null && pendingAccounts.has(account);
}

export function beginMeasurementWrite(account: string): boolean {
  if (pendingAccounts.has(account)) return false;
  pendingAccounts.add(account);
  return true;
}

export function endMeasurementWrite(account: string): void {
  pendingAccounts.delete(account);
}

export function onMeasurementWrite(listener: (account: string) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function recordMeasurementWrite(account: string): void {
  listeners.forEach((listener) => listener(account));
}
