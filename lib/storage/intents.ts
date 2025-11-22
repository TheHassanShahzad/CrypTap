// Local storage management for payment intents

import { PaymentIntent } from '@/types';

const INTENTS_KEY = 'invoice_payment_intents';
const MAX_STORED_INTENTS = 500; // Keep full history (500 intents)

export function saveIntent(intent: PaymentIntent): void {
  try {
    const intents = loadAllIntents();

    // Add or update intent
    const existingIndex = intents.findIndex((i) => i.intentId === intent.intentId);
    if (existingIndex >= 0) {
      intents[existingIndex] = intent;
    } else {
      intents.unshift(intent); // Add to beginning
    }

    // Limit number of stored intents
    const trimmedIntents = intents.slice(0, MAX_STORED_INTENTS);

    localStorage.setItem(INTENTS_KEY, JSON.stringify(trimmedIntents));
  } catch (error) {
    console.error('Failed to save intent:', error);
  }
}

export function loadIntent(intentId: string): PaymentIntent | null {
  const intents = loadAllIntents();
  return intents.find((i) => i.intentId === intentId) || null;
}

export function loadAllIntents(): PaymentIntent[] {
  try {
    const stored = localStorage.getItem(INTENTS_KEY);
    if (!stored) return [];

    return JSON.parse(stored);
  } catch (error) {
    console.error('Failed to load intents:', error);
    return [];
  }
}

export function updateIntentStatus(
  intentId: string,
  status: PaymentIntent['status'],
  notified: boolean = false
): void {
  const intent = loadIntent(intentId);
  if (intent) {
    intent.status = status;
    intent.notified = notified;
    saveIntent(intent);
  }
}

export function clearAllIntents(): void {
  localStorage.removeItem(INTENTS_KEY);
}

export function cleanupExpiredIntents(): void {
  const intents = loadAllIntents();
  const now = Math.floor(Date.now() / 1000);

  const activeIntents = intents.filter((intent) => {
    if (now > intent.expiresAt && intent.status === 'pending') {
      return false; // Remove expired pending intents
    }
    return true;
  });

  localStorage.setItem(INTENTS_KEY, JSON.stringify(activeIntents));
}

export function getPendingIntents(): PaymentIntent[] {
  const intents = loadAllIntents();
  return intents.filter((i) => i.status === 'pending' && !i.notified);
}

export function getRecentIntents(limit: number = 20): PaymentIntent[] {
  const intents = loadAllIntents();
  return intents
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, limit);
}
