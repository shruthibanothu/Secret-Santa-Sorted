import { INITIAL_STATE, STORAGE_KEY } from '../data/seed';
import { getInitials, runSecretDraw } from '../lib/draw';
import type {
  AddParticipantResponse,
  ApiResult,
  EventDetails,
  ExchangeState,
  ExclusionRule,
  MyAssignmentResponse,
  Participant,
  WishlistData,
} from '../types';

export function sanitizeHttpUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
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

function sanitizeWishlist(wishlist: WishlistData): WishlistData {
  return {
    ...wishlist,
    preferences: wishlist.preferences,
    items: wishlist.items.map((item) => ({
      ...item,
      url: sanitizeHttpUrl(item.url),
    })),
    avoid: [...wishlist.avoid],
  };
}

function cloneState(state: ExchangeState): ExchangeState {
  return {
    event: { ...state.event },
    participants: state.participants.map((p) => ({
      ...p,
      wishlist: sanitizeWishlist(p.wishlist),
    })),
    exclusions: state.exclusions.map((r) => ({ ...r })),
    assignments: { ...state.assignments },
    drawCompletedAt: state.drawCompletedAt,
    purchasedIdeaIds: Object.fromEntries(
      Object.entries(state.purchasedIdeaIds).map(([k, v]) => [k, [...v]])
    ),
    activeUserId: state.activeUserId,
  };
}

export function readLocalState(): ExchangeState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneState(INITIAL_STATE);
    const parsed = JSON.parse(raw) as ExchangeState;
    if (!parsed?.event || !Array.isArray(parsed.participants) || parsed.participants.length === 0) {
      return cloneState(INITIAL_STATE);
    }
    return cloneState(parsed);
  } catch {
    return cloneState(INITIAL_STATE);
  }
}

export function writeLocalState(state: ExchangeState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export const localAdapter = {
  loadExchange(): ApiResult<ExchangeState> {
    return { ok: true, data: readLocalState() };
  },

  resetSampleData(): ApiResult<ExchangeState> {
    const fresh = cloneState(INITIAL_STATE);
    writeLocalState(fresh);
    return { ok: true, data: fresh };
  },

  updateEvent(event: EventDetails): ApiResult<EventDetails> {
    const state = readLocalState();
    const min = Math.max(0, Number(event.budgetMin) || 0);
    const max = Math.max(min, Number(event.budgetMax) || min);
    const sanitized: EventDetails = {
      ...event,
      name: event.name.trim() || 'Secret Santa Exchange',
      code: event.code.trim().toUpperCase() || state.event.code,
      budgetMin: min,
      budgetMax: max,
    };
    state.event = sanitized;
    writeLocalState(state);
    return { ok: true, data: sanitized };
  },

  addParticipant(name: string, email: string): ApiResult<AddParticipantResponse> {
    const trimmedName = name.trim();
    if (!trimmedName) {
      return { ok: false, error: 'Participant name is required.' };
    }
    const state = readLocalState();
    const participant: Participant = {
      id: `p-${Date.now()}`,
      name: trimmedName,
      email: email.trim(),
      initials: getInitials(trimmedName),
      isHost: false,
      rsvpStatus: 'confirmed',
      wishlist: {
        preferences: '',
        items: [],
        avoid: [],
        updatedAt: '',
      },
    };
    state.participants.push(participant);
    writeLocalState(state);
    return { ok: true, data: { participant } };
  },

  removeParticipant(participantId: string): ApiResult<ExchangeState> {
    const state = readLocalState();
    const target = state.participants.find((p) => p.id === participantId);
    if (!target) {
      return { ok: false, error: 'Participant not found.' };
    }
    if (target.isHost) {
      return { ok: false, error: 'The exchange host cannot be removed.' };
    }
    state.participants = state.participants.filter((p) => p.id !== participantId);
    state.exclusions = state.exclusions.filter(
      (r) => r.personAId !== participantId && r.personBId !== participantId
    );
    const removedFromDraw =
      participantId in state.assignments ||
      Object.values(state.assignments).includes(participantId);
    if (removedFromDraw) {
      state.assignments = {};
      state.drawCompletedAt = null;
      state.purchasedIdeaIds = {};
    }
    if (state.activeUserId === participantId) {
      state.activeUserId = state.participants[0]?.id ?? 'clara';
    }
    writeLocalState(state);
    return { ok: true, data: state };
  },

  saveWishlist(userId: string, wishlist: WishlistData): ApiResult<WishlistData> {
    const state = readLocalState();
    const idx = state.participants.findIndex((p) => p.id === userId);
    if (idx === -1) {
      return { ok: false, error: 'Participant not found.' };
    }
    const clean = sanitizeWishlist({
      ...wishlist,
      updatedAt: wishlist.updatedAt || new Date().toISOString().slice(0, 10),
    });
    state.participants[idx] = { ...state.participants[idx], wishlist: clean };
    writeLocalState(state);
    return { ok: true, data: clean };
  },

  addExclusion(
    personAId: string,
    personBId: string,
    reason: string
  ): ApiResult<ExclusionRule> {
    if (!personAId || !personBId || personAId === personBId) {
      return { ok: false, error: 'Choose two different participants.' };
    }
    const state = readLocalState();
    const duplicate = state.exclusions.some(
      (r) =>
        (r.personAId === personAId && r.personBId === personBId) ||
        (r.personAId === personBId && r.personBId === personAId)
    );
    if (duplicate) {
      return { ok: false, error: 'That exclusion pair already exists.' };
    }
    const rule: ExclusionRule = {
      id: `ex-${Date.now()}`,
      personAId,
      personBId,
      reason: reason.trim() || undefined,
    };
    state.exclusions.push(rule);
    writeLocalState(state);
    return { ok: true, data: rule };
  },

  removeExclusion(ruleId: string): ApiResult<{ removedId: string }> {
    const state = readLocalState();
    state.exclusions = state.exclusions.filter((r) => r.id !== ruleId);
    writeLocalState(state);
    return { ok: true, data: { removedId: ruleId } };
  },

  runDraw(): ApiResult<{ assignments: Record<string, string>; drawCompletedAt: string }> {
    const state = readLocalState();
    const result = runSecretDraw(state.participants, state.exclusions, state.assignments);
    if (!result.ok) {
      return { ok: false, error: result.error || 'Could not generate a valid draw.' };
    }
    const drawCompletedAt = new Date().toISOString().slice(0, 10);
    state.assignments = result.assignments;
    state.drawCompletedAt = drawCompletedAt;
    state.purchasedIdeaIds = {};
    writeLocalState(state);
    return {
      ok: true,
      data: {
        assignments: result.assignments,
        drawCompletedAt,
      },
    };
  },

  clearDraw(): ApiResult<{ cleared: true }> {
    const state = readLocalState();
    state.assignments = {};
    state.drawCompletedAt = null;
    state.purchasedIdeaIds = {};
    writeLocalState(state);
    return { ok: true, data: { cleared: true } };
  },

  getMyAssignment(userId: string): ApiResult<MyAssignmentResponse> {
    const state = readLocalState();
    const recipientId = state.assignments[userId] ?? null;
    const recipient = recipientId
      ? state.participants.find((p) => p.id === recipientId) ?? null
      : null;
    return {
      ok: true,
      data: {
        recipient,
        purchasedIdeaIds: state.purchasedIdeaIds[userId] ?? [],
        drawCompletedAt: state.drawCompletedAt,
      },
    };
  },

  togglePurchased(userId: string, ideaId: string): ApiResult<string[]> {
    const state = readLocalState();
    const current = state.purchasedIdeaIds[userId] ?? [];
    const next = current.includes(ideaId)
      ? current.filter((id) => id !== ideaId)
      : [...current, ideaId];
    state.purchasedIdeaIds[userId] = next;
    writeLocalState(state);
    return { ok: true, data: next };
  },

  setActiveUser(userId: string): ApiResult<string> {
    const state = readLocalState();
    if (!state.participants.some((p) => p.id === userId)) {
      return { ok: false, error: 'Participant not found.' };
    }
    state.activeUserId = userId;
    writeLocalState(state);
    return { ok: true, data: userId };
  },
};
