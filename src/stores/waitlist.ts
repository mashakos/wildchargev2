// Restock / waitlist sign-ups, stored locally only (no remote submission in the prototype).
import { computed } from 'nanostores';
import { persistentJSON } from '@nanostores/persistent';

export interface WaitlistEntry {
  variantId: string;
  productHandle: string;
  email: string;
  createdAt: string;
  status: 'stored-locally' | 'submitted';
}

export const $waitlist = persistentJSON<WaitlistEntry[]>('sap:waitlist:v1', []);

export const $waitlistVariantIds = computed($waitlist, (entries) => new Set(entries.map((e) => e.variantId)));

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(email: string) {
  return EMAIL.test(email.trim());
}

export function joinWaitlist(entry: Pick<WaitlistEntry, 'variantId' | 'productHandle' | 'email'>): WaitlistEntry {
  const email = entry.email.trim().toLowerCase();
  if (!isValidEmail(email)) throw new Error('Please enter a valid email address.');
  const record: WaitlistEntry = { ...entry, email, createdAt: new Date().toISOString(), status: 'stored-locally' };
  const others = $waitlist.get().filter((e) => !(e.variantId === entry.variantId && e.email === email));
  $waitlist.set([...others, record]);

  // TODO(klaviyo): re-enable remote back-in-stock subscription once a Klaviyo account is connected:
  // await subscribeBackInStock({ email, variantId: entry.variantId }); // src/lib/integrations/klaviyo.ts
  return record;
}
