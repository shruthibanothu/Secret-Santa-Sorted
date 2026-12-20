export interface GiftIdea {
  id: string;
  title: string;
  note: string;
  price: number | null;
  url?: string;
}

export interface WishlistData {
  preferences: string;
  items: GiftIdea[];
  avoid: string[];
  updatedAt: string;
}

export interface EventDetails {
  name: string;
  code: string;
  exchangeDate: string;
  budgetMin: number;
  budgetMax: number;
  location: string;
  notes: string;
}

const CODE_REGEX = /^[A-Z0-9-]{3,32}$/;
const ID_REGEX = /^[A-Za-z0-9_-]{1,64}$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseJsonBody(raw: string | undefined): Record<string, unknown> | null {
  if (!raw) return null;
  if (raw.length > 64 * 1024) return null; // 64 KB limit
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function normalizeExchangeCode(raw: string | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const code = raw.trim().toUpperCase();
  return CODE_REGEX.test(code) ? code : null;
}

export function validateId(raw: string | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const id = raw.trim();
  return ID_REGEX.test(id) ? id : null;
}

export function sanitizeString(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

export function sanitizeHttpUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function validateEventDetails(
  body: Record<string, unknown>,
  code: string
): { ok: true; data: EventDetails } | { ok: false; error: string } {
  const name = sanitizeString(body.name, 120);
  if (!name) return { ok: false, error: 'Event name is required.' };

  const exchangeDate = sanitizeString(body.exchangeDate, 10);
  if (!ISO_DATE_REGEX.test(exchangeDate)) {
    return { ok: false, error: 'Exchange date must be in YYYY-MM-DD format.' };
  }

  const budgetMin = Number(body.budgetMin);
  const budgetMax = Number(body.budgetMax);
  if (
    !Number.isFinite(budgetMin) ||
    !Number.isFinite(budgetMax) ||
    budgetMin < 0 ||
    budgetMax < budgetMin ||
    budgetMax > 100000
  ) {
    return { ok: false, error: 'Budget range must be valid non-negative numbers with max >= min.' };
  }

  return {
    ok: true,
    data: {
      name,
      code,
      exchangeDate,
      budgetMin: Math.round(budgetMin),
      budgetMax: Math.round(budgetMax),
      location: sanitizeString(body.location, 240),
      notes: sanitizeString(body.notes, 1000),
    },
  };
}

export function validateParticipantInput(
  body: Record<string, unknown>
): { ok: true; name: string; email: string } | { ok: false; error: string } {
  const name = sanitizeString(body.name, 100);
  if (!name) return { ok: false, error: 'Participant name is required.' };

  const email = sanitizeString(body.email, 160).toLowerCase();
  if (!email || !EMAIL_REGEX.test(email)) {
    return { ok: false, error: 'A valid email address is required.' };
  }

  return { ok: true, name, email };
}

export function validateWishlist(
  body: Record<string, unknown>
): { ok: true; data: WishlistData } | { ok: false; error: string } {
  const preferences = sanitizeString(body.preferences, 1200);

  if (!Array.isArray(body.items) || body.items.length > 25) {
    return { ok: false, error: 'Gift ideas must be an array of at most 25 items.' };
  }

  const items: GiftIdea[] = [];
  for (const rawItem of body.items) {
    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) {
      return { ok: false, error: 'Invalid gift idea entry.' };
    }
    const item = rawItem as Record<string, unknown>;
    const id = validateId(typeof item.id === 'string' ? item.id : undefined);
    const title = sanitizeString(item.title, 160);
    if (!id || !title) {
      return { ok: false, error: 'Each gift idea requires a valid id and title.' };
    }

    let price: number | null = null;
    if (item.price !== null && item.price !== undefined && item.price !== '') {
      const n = Number(item.price);
      if (!Number.isFinite(n) || n < 0 || n > 100000) {
        return { ok: false, error: `Invalid price for "${title}".` };
      }
      price = Math.round(n);
    }

    items.push({
      id,
      title,
      note: sanitizeString(item.note, 280),
      price,
      url: sanitizeHttpUrl(item.url),
    });
  }

  const avoid: string[] = [];
  if (Array.isArray(body.avoid)) {
    for (const rawEntry of body.avoid.slice(0, 30)) {
      const clean = sanitizeString(rawEntry, 80);
      if (clean) avoid.push(clean);
    }
  }

  return {
    ok: true,
    data: {
      preferences,
      items,
      avoid,
      updatedAt: new Date().toISOString().slice(0, 10),
    },
  };
}

export function validatePurchasedIds(
  body: Record<string, unknown>
): { ok: true; ids: string[] } | { ok: false; error: string } {
  if (!Array.isArray(body.purchasedIdeaIds) || body.purchasedIdeaIds.length > 50) {
    return { ok: false, error: 'purchasedIdeaIds must be an array of at most 50 IDs.' };
  }
  const unique = new Set<string>();
  for (const raw of body.purchasedIdeaIds) {
    const id = validateId(typeof raw === 'string' ? raw : undefined);
    if (!id) return { ok: false, error: 'Invalid gift idea ID.' };
    unique.add(id);
  }
  return { ok: true, ids: Array.from(unique) };
}
