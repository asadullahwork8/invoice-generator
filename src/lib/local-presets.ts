import { CurrencyCode, PartyInfo } from "@/types/invoice";

const PROFILE_KEY = "invoicedesk_business_profile_v1";
const CLIENTS_KEY = "invoicedesk_saved_clients_v1";

export interface SavedBusinessProfile {
  sender: PartyInfo;
  paymentDetails: string;
  currency: CurrencyCode;
  accentColor: string;
  signatureName: string;
  signatureTitle: string;
  qrValue: string;
}

export interface SavedClientEntry {
  id: string;
  label: string;
  client: PartyInfo;
  savedAt: string;
}

export function loadSavedBusinessProfile(): SavedBusinessProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedBusinessProfile;
  } catch {
    return null;
  }
}

export function saveBusinessProfile(profile: SavedBusinessProfile): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}

export function loadSavedClients(): SavedClientEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CLIENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedClientEntry[]) : [];
  } catch {
    return [];
  }
}

export function upsertSavedClient(client: PartyInfo): SavedClientEntry[] {
  const label = (client.company || client.name || "").trim();
  if (!label || typeof window === "undefined") return loadSavedClients();

  const existing = loadSavedClients();
  const normalized = label.toLowerCase();
  const idx = existing.findIndex((c) => c.label.toLowerCase() === normalized);

  const entry: SavedClientEntry = {
    id: idx >= 0 ? existing[idx].id : `cli-${Date.now()}`,
    label,
    client: { ...client },
    savedAt: new Date().toISOString(),
  };

  const next =
    idx >= 0
      ? existing.map((c, i) => (i === idx ? entry : c))
      : [entry, ...existing].slice(0, 30);

  try {
    window.localStorage.setItem(CLIENTS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function deleteSavedClient(id: string): SavedClientEntry[] {
  if (typeof window === "undefined") return [];
  const next = loadSavedClients().filter((c) => c.id !== id);
  try {
    window.localStorage.setItem(CLIENTS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
