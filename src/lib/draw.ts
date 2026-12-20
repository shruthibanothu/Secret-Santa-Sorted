import type { ExclusionRule, Participant } from '../types';

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function formatBudget(min: number, max: number): string {
  return `$${min} – $${max}`;
}

export function formatDisplayDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function generateGroupCode(eventName: string): string {
  const prefix =
    eventName
      .replace(/[^a-zA-Z0-9\s]/g, '')
      .trim()
      .split(/\s+/)[0]
      ?.slice(0, 5)
      .toUpperCase() || 'SANTA';
  const year = new Date().getFullYear();
  const suffix = Math.floor(10 + Math.random() * 89);
  return `${prefix}-${year}-${suffix}`;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export interface DrawResult {
  ok: boolean;
  assignments: Record<string, string>;
  error?: string;
}

/**
 * Generates a valid Secret Santa derangement where:
 * - No participant draws themselves
 * - No participant draws someone paired with them in an exclusion rule
 * - Every participant gives once and receives once
 */
export function runSecretDraw(
  participants: Participant[],
  exclusions: ExclusionRule[],
  previousAssignments?: Record<string, string>
): DrawResult {
  if (participants.length < 3) {
    return {
      ok: false,
      assignments: {},
      error: 'Add at least 3 participants before running the Secret Santa draw.',
    };
  }

  const forbidden = new Map<string, Set<string>>();
  for (const p of participants) {
    forbidden.set(p.id, new Set([p.id]));
  }
  for (const rule of exclusions) {
    forbidden.get(rule.personAId)?.add(rule.personBId);
    forbidden.get(rule.personBId)?.add(rule.personAId);
  }

  const ids = participants.map((p) => p.id);
  const candidates = new Map<string, string[]>();
  for (const id of ids) {
    const blocked = forbidden.get(id)!;
    const allowed = ids.filter((target) => !blocked.has(target));
    if (allowed.length === 0) {
      const person = participants.find((p) => p.id === id);
      return {
        ok: false,
        assignments: {},
        error: `${person?.name ?? 'A participant'} has no eligible matches due to the current exclusion rules.`,
      };
    }
    candidates.set(id, allowed);
  }

  // Sort givers by most constrained first for fast backtracking
  const orderedGivers = shuffle(ids).sort(
    (a, b) => (candidates.get(a)?.length ?? 0) - (candidates.get(b)?.length ?? 0)
  );

  const solve = (preferDifferentFromPrevious: boolean): Record<string, string> | null => {
    const used = new Set<string>();
    const result: Record<string, string> = {};

    const backtrack = (index: number): boolean => {
      if (index === orderedGivers.length) return true;
      const giver = orderedGivers[index];
      let options = shuffle(candidates.get(giver)!.filter((id) => !used.has(id)));
      if (preferDifferentFromPrevious && previousAssignments?.[giver]) {
        const prev = previousAssignments[giver];
        options = options.sort((a, b) => (a === prev ? 1 : b === prev ? -1 : 0));
      }

      for (const recipient of options) {
        result[giver] = recipient;
        used.add(recipient);
        if (backtrack(index + 1)) return true;
        used.delete(recipient);
        delete result[giver];
      }
      return false;
    };

    return backtrack(0) ? result : null;
  };

  const solution =
    (previousAssignments && Object.keys(previousAssignments).length > 0
      ? solve(true)
      : null) ?? solve(false);

  if (!solution) {
    return {
      ok: false,
      assignments: {},
      error:
        'No valid draw is possible with the current exclusion rules. Remove an exclusion pair and try again.',
    };
  }

  return { ok: true, assignments: solution };
}
