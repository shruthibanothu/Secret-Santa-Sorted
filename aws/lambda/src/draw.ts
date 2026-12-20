import crypto from 'node:crypto';

export interface DrawExclusion {
  personAId: string;
  personBId: string;
}

export type DrawResult =
  | {
      ok: true;
      assignments: Record<string, string>;
    }
  | {
      ok: false;
      error: string;
    };

function cryptoShuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Cryptographically shuffled backtracking derangement solver:
 * - Prevents self-assignment
 * - Prevents duplicate recipients (bijection: everyone gives once & receives once)
 * - Respects symmetric exclusion pairs
 */
export function computeSecretDraw(
  participantIds: string[],
  exclusions: DrawExclusion[]
): DrawResult {
  if (participantIds.length < 3) {
    return {
      ok: false,
      error: 'At least 3 participants are required to run a Secret Santa draw.',
    };
  }

  const forbidden = new Map<string, Set<string>>();
  for (const id of participantIds) {
    forbidden.set(id, new Set([id]));
  }
  for (const rule of exclusions) {
    forbidden.get(rule.personAId)?.add(rule.personBId);
    forbidden.get(rule.personBId)?.add(rule.personAId);
  }

  const candidates = new Map<string, string[]>();
  for (const id of participantIds) {
    const blocked = forbidden.get(id)!;
    const allowed = participantIds.filter((target) => !blocked.has(target));
    if (allowed.length === 0) {
      return {
        ok: false,
        error: 'One or more participants have no eligible match under the current exclusion rules.',
      };
    }
    candidates.set(id, allowed);
  }

  const orderedGivers = cryptoShuffle(participantIds).sort(
    (a, b) => (candidates.get(a)?.length ?? 0) - (candidates.get(b)?.length ?? 0)
  );

  const used = new Set<string>();
  const result: Record<string, string> = {};

  const backtrack = (idx: number): boolean => {
    if (idx === orderedGivers.length) return true;
    const giver = orderedGivers[idx];
    const options = cryptoShuffle(candidates.get(giver)!.filter((id) => !used.has(id)));
    for (const recipient of options) {
      result[giver] = recipient;
      used.add(recipient);
      if (backtrack(idx + 1)) return true;
      used.delete(recipient);
      delete result[giver];
    }
    return false;
  };

  if (!backtrack(0)) {
    return {
      ok: false,
      error: 'No valid Secret Santa draw exists with the current exclusion rules.',
    };
  }

  // Final defense-in-depth invariant check
  const recipients = new Set<string>();
  for (const giver of participantIds) {
    const rec = result[giver];
    if (!rec || rec === giver || recipients.has(rec)) {
      return { ok: false, error: 'Draw verification failed unexpectedly.' };
    }
    if (forbidden.get(giver)?.has(rec)) {
      return { ok: false, error: 'Draw verification detected an exclusion conflict.' };
    }
    recipients.add(rec);
  }

  return { ok: true, assignments: result };
}
