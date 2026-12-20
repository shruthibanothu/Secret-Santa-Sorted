import { localAdapter, sanitizeHttpUrl } from './localAdapter';
import type {
  AddParticipantResponse,
  ApiResult,
  BackendMode,
  EventDetails,
  ExchangeState,
  ExclusionRule,
  MyAssignmentResponse,
  Participant,
  WishlistData,
} from '../types';

const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
const DEFAULT_EXCHANGE_CODE = (
  import.meta.env.VITE_DEFAULT_EXCHANGE_CODE ?? 'MAPLE-2026-84'
)
  .trim()
  .toUpperCase();

/**
 * Participant bearer token is intentionally kept in memory only (never localStorage/sessionStorage).
 * In AWS mode, obtain this via exchangeAccessToken() using a participant invite link token
 * (e.g. from URL hash `#token=...`) and clear the hash immediately.
 */
let inMemoryAccessToken: string | null = null;

export function getBackendMode(): BackendMode {
  return RAW_API_BASE.length > 0 ? 'aws' : 'demo';
}

export function getDefaultExchangeCode(): string {
  return DEFAULT_EXCHANGE_CODE;
}

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token ? token.trim() : null;
}

export function hasAccessToken(): boolean {
  return Boolean(inMemoryAccessToken);
}

/**
 * Reads an optional `#token=...` parameter from the URL fragment on boot,
 * loads it into memory, and strips it from the address bar so it isn't leaked via history/referer.
 */
export function consumeTokenFromUrlHash(): string | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash;
  if (!hash || !hash.includes('token=')) return null;
  const params = new URLSearchParams(hash.slice(1));
  const token = params.get('token');
  if (token) {
    setAccessToken(token);
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
  }
  return token;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (inMemoryAccessToken) {
    headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }

  try {
    const response = await fetch(`${RAW_API_BASE}${path}`, {
      ...options,
      headers,
      credentials: 'omit',
    });

    const isJson = (response.headers.get('content-type') ?? '').includes('application/json');
    const payload = isJson ? await response.json() : null;

    if (!response.ok) {
      const errorMessage =
        (payload && typeof payload.error === 'string' && payload.error) ||
        `Request failed (${response.status}).`;
      return { ok: false, error: errorMessage, status: response.status };
    }

    return { ok: true, data: payload as T };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to reach the Secret Santa API.';
    return { ok: false, error: message };
  }
}

function sanitizeParticipantUrls(participant: Participant): Participant {
  return {
    ...participant,
    wishlist: {
      ...participant.wishlist,
      items: participant.wishlist.items.map((item) => ({
        ...item,
        url: sanitizeHttpUrl(item.url),
      })),
    },
  };
}

export interface AwsExchangePayload {
  event: EventDetails;
  participants: Participant[];
  exclusions: ExclusionRule[];
  drawCompletedAt: string | null;
  currentUserId: string;
}

export const exchangeApi = {
  mode: getBackendMode,

  /**
   * Loads the exchange state.
   * - In demo mode: reads localStorage (seeded with Maple Street Friends 2026).
   * - In AWS mode: fetches non-secret exchange metadata, participants, and exclusions,
   *   and never exposes other participants' assignments to the client.
   */
  async loadExchange(code = DEFAULT_EXCHANGE_CODE): Promise<ApiResult<ExchangeState>> {
    if (getBackendMode() === 'demo') {
      return localAdapter.loadExchange();
    }

    const res = await apiRequest<AwsExchangePayload>(
      `/exchanges/${encodeURIComponent(code)}`
    );
    if (!res.ok) return res;

    return {
      ok: true,
      data: {
        event: res.data.event,
        participants: res.data.participants.map(sanitizeParticipantUrls),
        exclusions: res.data.exclusions,
        // Never hydrate all secret assignments in AWS mode; fetch only via getMyAssignment()
        assignments: {},
        drawCompletedAt: res.data.drawCompletedAt,
        purchasedIdeaIds: {},
        activeUserId: res.data.currentUserId,
      },
    };
  },

  /**
   * Exchanges a participant's private invite token for a short-lived signed session token.
   */
  async exchangeInviteToken(
    code: string,
    participantToken: string
  ): Promise<ApiResult<{ sessionToken: string; userId: string; isHost: boolean }>> {
    if (getBackendMode() === 'demo') {
      return { ok: false, error: 'Invite token sign-in is only used in AWS mode.' };
    }
    const res = await apiRequest<{
      sessionToken: string;
      userId: string;
      isHost: boolean;
    }>(`/exchanges/${encodeURIComponent(code)}/auth/token`, {
      method: 'POST',
      body: JSON.stringify({ accessToken: participantToken }),
    });
    if (res.ok) {
      setAccessToken(res.data.sessionToken);
    }
    return res;
  },

  async updateEvent(code: string, event: EventDetails): Promise<ApiResult<EventDetails>> {
    if (getBackendMode() === 'demo') {
      return localAdapter.updateEvent(event);
    }
    return apiRequest<EventDetails>(`/exchanges/${encodeURIComponent(code)}`, {
      method: 'PUT',
      body: JSON.stringify(event),
    });
  },

  async addParticipant(
    code: string,
    name: string,
    email: string
  ): Promise<ApiResult<AddParticipantResponse>> {
    if (getBackendMode() === 'demo') {
      return localAdapter.addParticipant(name, email);
    }
    return apiRequest<AddParticipantResponse>(
      `/exchanges/${encodeURIComponent(code)}/participants`,
      {
        method: 'POST',
        body: JSON.stringify({ name, email }),
      }
    );
  },

  async removeParticipant(
    code: string,
    participantId: string
  ): Promise<ApiResult<{ removedId: string; drawCleared?: boolean }>> {
    if (getBackendMode() === 'demo') {
      const res = localAdapter.removeParticipant(participantId);
      if (!res.ok) return res;
      return {
        ok: true,
        data: {
          removedId: participantId,
          drawCleared: Object.keys(res.data.assignments).length === 0,
        },
      };
    }
    return apiRequest<{ removedId: string; drawCleared?: boolean }>(
      `/exchanges/${encodeURIComponent(code)}/participants/${encodeURIComponent(participantId)}`,
      { method: 'DELETE' }
    );
  },

  async saveWishlist(
    code: string,
    userId: string,
    wishlist: WishlistData
  ): Promise<ApiResult<WishlistData>> {
    const cleanWishlist: WishlistData = {
      ...wishlist,
      items: wishlist.items.map((item) => ({
        ...item,
        url: sanitizeHttpUrl(item.url),
      })),
    };

    if (getBackendMode() === 'demo') {
      return localAdapter.saveWishlist(userId, cleanWishlist);
    }

    const res = await apiRequest<WishlistData>(
      `/exchanges/${encodeURIComponent(code)}/participants/${encodeURIComponent(userId)}/wishlist`,
      {
        method: 'PUT',
        body: JSON.stringify(cleanWishlist),
      }
    );
    return res;
  },

  async addExclusion(
    code: string,
    personAId: string,
    personBId: string,
    reason: string
  ): Promise<ApiResult<ExclusionRule>> {
    if (getBackendMode() === 'demo') {
      return localAdapter.addExclusion(personAId, personBId, reason);
    }
    return apiRequest<ExclusionRule>(
      `/exchanges/${encodeURIComponent(code)}/exclusions`,
      {
        method: 'POST',
        body: JSON.stringify({ personAId, personBId, reason }),
      }
    );
  },

  async removeExclusion(
    code: string,
    ruleId: string
  ): Promise<ApiResult<{ removedId: string }>> {
    if (getBackendMode() === 'demo') {
      return localAdapter.removeExclusion(ruleId);
    }
    return apiRequest<{ removedId: string }>(
      `/exchanges/${encodeURIComponent(code)}/exclusions/${encodeURIComponent(ruleId)}`,
      { method: 'DELETE' }
    );
  },

  async runDraw(
    code: string
  ): Promise<ApiResult<{ drawCompletedAt: string; assignments?: Record<string, string> }>> {
    if (getBackendMode() === 'demo') {
      return localAdapter.runDraw();
    }
    // AWS Lambda executes the draw server-side and stores pairings in DynamoDB.
    // The response does NOT expose all secret pairings.
    return apiRequest<{ drawCompletedAt: string }>(
      `/exchanges/${encodeURIComponent(code)}/draw`,
      { method: 'POST' }
    );
  },

  async clearDraw(code: string): Promise<ApiResult<{ cleared: true }>> {
    if (getBackendMode() === 'demo') {
      return localAdapter.clearDraw();
    }
    return apiRequest<{ cleared: true }>(
      `/exchanges/${encodeURIComponent(code)}/draw`,
      { method: 'DELETE' }
    );
  },

  /**
   * Fetches ONLY the authenticated caller's Secret Santa recipient and wishlist.
   */
  async getMyAssignment(
    code: string,
    userId: string
  ): Promise<ApiResult<MyAssignmentResponse>> {
    if (getBackendMode() === 'demo') {
      return localAdapter.getMyAssignment(userId);
    }
    const res = await apiRequest<MyAssignmentResponse>(
      `/exchanges/${encodeURIComponent(code)}/my-assignment`
    );
    if (!res.ok) return res;
    return {
      ok: true,
      data: {
        ...res.data,
        recipient: res.data.recipient ? sanitizeParticipantUrls(res.data.recipient) : null,
      },
    };
  },

  async togglePurchased(
    code: string,
    userId: string,
    ideaId: string,
    currentPurchasedIds: string[]
  ): Promise<ApiResult<string[]>> {
    if (getBackendMode() === 'demo') {
      return localAdapter.togglePurchased(userId, ideaId);
    }
    const nextIds = currentPurchasedIds.includes(ideaId)
      ? currentPurchasedIds.filter((id) => id !== ideaId)
      : [...currentPurchasedIds, ideaId];

    return apiRequest<string[]>(
      `/exchanges/${encodeURIComponent(code)}/my-assignment/purchased`,
      {
        method: 'PUT',
        body: JSON.stringify({ purchasedIdeaIds: nextIds }),
      }
    );
  },

  setActiveDemoUser(userId: string): void {
    if (getBackendMode() === 'demo') {
      localAdapter.setActiveUser(userId);
    }
  },

  resetSampleData(): ApiResult<ExchangeState> {
    return localAdapter.resetSampleData();
  },
};
