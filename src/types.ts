export type AppView = 'dashboard' | 'wishlist' | 'reveal' | 'admin';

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

export interface Participant {
  id: string;
  name: string;
  email: string;
  initials: string;
  isHost: boolean;
  rsvpStatus: 'confirmed' | 'pending';
  wishlist: WishlistData;
}

export interface ExclusionRule {
  id: string;
  personAId: string;
  personBId: string;
  reason?: string;
}

export interface EventDetails {
  name: string;
  code: string;
  exchangeDate: string; // ISO YYYY-MM-DD
  budgetMin: number;
  budgetMax: number;
  location: string;
  notes: string;
}

export interface ExchangeState {
  event: EventDetails;
  participants: Participant[];
  exclusions: ExclusionRule[];
  assignments: Record<string, string>; // giverId -> recipientId
  drawCompletedAt: string | null;
  purchasedIdeaIds: Record<string, string[]>; // giverId -> recipient idea IDs marked bought
  activeUserId: string;
}

export type BackendMode = 'aws' | 'demo';

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; status?: number };

export interface MyAssignmentResponse {
  recipient: Participant | null;
  purchasedIdeaIds: string[];
  drawCompletedAt: string | null;
}

export interface AddParticipantResponse {
  participant: Participant;
  /** Returned once on creation so the host can share a private invite link/token */
  accessToken?: string;
}

