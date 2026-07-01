import AsyncStorage from '@react-native-async-storage/async-storage';

const QUEUE_KEY = 'csts.sync.mutationQueue';
const MAX_QUEUE = 50;

/**
 * @typedef {{ id: string, type: string, payload: object, createdAt: number, dedupeKey?: string }} QueuedOp
 */

export async function readQueue() {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  if (!raw) return [];
  try {
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/**
 * @param {Omit<QueuedOp, 'id' | 'createdAt'>} op
 */
export async function enqueueMutation(op) {
  const list = await readQueue();

  // Best-effort dedupe: prevent identical ops from being queued repeatedly (e.g. user taps save 3x).
  if (op?.dedupeKey) {
    const exists = list.some((q) => q.dedupeKey && q.dedupeKey === op.dedupeKey);
    if (exists) {
      const existing = list.find((q) => q.dedupeKey === op.dedupeKey);
      return existing;
    }
  }

  if (list.length >= MAX_QUEUE) {
    list.shift();
  }
  const id = `q_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const item = { ...op, id, createdAt: Date.now() };
  list.push(item);
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(list));
  return item;
}

export async function clearQueue() {
  await AsyncStorage.removeItem(QUEUE_KEY);
}

export async function removeFromQueue(id) {
  const list = await readQueue();
  const next = list.filter((q) => q.id !== id);
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(next));
}
