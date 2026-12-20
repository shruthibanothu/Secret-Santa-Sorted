import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Plus,
  RefreshCw,
  Shuffle,
  Trash2,
} from 'lucide-react';
import type { EventDetails, ExclusionRule, Participant } from '../types';
import { formatBudget, formatDisplayDate, generateGroupCode } from '../lib/draw';

interface AdminViewProps {
  event: EventDetails;
  participants: Participant[];
  exclusions: ExclusionRule[];
  assignments: Record<string, string>;
  drawCompletedAt: string | null;
  onUpdateEvent: (event: EventDetails) => void;
  onAddParticipant: (name: string, email: string) => void;
  onRemoveParticipant: (id: string) => void;
  onAddExclusion: (personAId: string, personBId: string, reason: string) => void;
  onRemoveExclusion: (id: string) => void;
  onRunDraw: () => { ok: boolean; error?: string };
  onClearDraw: () => void;
  onResetSampleData: () => void;
}

export function AdminView({
  event,
  participants,
  exclusions,
  assignments,
  drawCompletedAt,
  onUpdateEvent,
  onAddParticipant,
  onRemoveParticipant,
  onAddExclusion,
  onRemoveExclusion,
  onRunDraw,
  onClearDraw,
  onResetSampleData,
}: AdminViewProps) {
  const [eventDraft, setEventDraft] = useState(event);
  const [eventSaved, setEventSaved] = useState(false);

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');

  const [personA, setPersonA] = useState(participants[0]?.id ?? '');
  const [personB, setPersonB] = useState(participants[1]?.id ?? '');
  const [ruleReason, setRuleReason] = useState('');
  const [ruleError, setRuleError] = useState<string | null>(null);

  const [drawMessage, setDrawMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(
    null
  );
  const [confirmClear, setConfirmClear] = useState(false);
  const [showPairings, setShowPairings] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const hasDraw = Object.keys(assignments).length > 0;

  useEffect(() => {
    setEventDraft(event);
  }, [event]);

  useEffect(() => {
    if (participants.length === 0) return;
    if (!participants.some((p) => p.id === personA)) {
      setPersonA(participants[0].id);
    }
    if (!participants.some((p) => p.id === personB)) {
      setPersonB(participants[1]?.id ?? participants[0].id);
    }
  }, [participants, personA, personB]);

  const handleSaveEvent = (e: FormEvent) => {
    e.preventDefault();
    const min = Math.max(0, Number(eventDraft.budgetMin) || 0);
    const max = Math.max(min, Number(eventDraft.budgetMax) || min);
    onUpdateEvent({
      ...eventDraft,
      name: eventDraft.name.trim() || 'Secret Santa Exchange',
      budgetMin: min,
      budgetMax: max,
    });
    setEventSaved(true);
    setTimeout(() => setEventSaved(false), 2000);
  };

  const handleRegenerateCode = () => {
    const code = generateGroupCode(eventDraft.name);
    const updated = { ...eventDraft, code };
    setEventDraft(updated);
    onUpdateEvent(updated);
  };

  const handleAddMember = (e: FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    const email =
      newEmail.trim() ||
      `${name.toLowerCase().replace(/[^a-z0-9]+/g, '.')}@example.com`;
    onAddParticipant(name, email);
    setNewName('');
    setNewEmail('');
    setDrawMessage(null);
  };

  const handleAddRule = (e: FormEvent) => {
    e.preventDefault();
    setRuleError(null);
    if (!personA || !personB || personA === personB) {
      setRuleError('Choose two different participants.');
      return;
    }
    const exists = exclusions.some(
      (r) =>
        (r.personAId === personA && r.personBId === personB) ||
        (r.personAId === personB && r.personBId === personA)
    );
    if (exists) {
      setRuleError('That exclusion pair already exists.');
      return;
    }
    onAddExclusion(personA, personB, ruleReason.trim());
    setRuleReason('');
  };

  const handleRunDrawClick = () => {
    const result = onRunDraw();
    if (result.ok) {
      setDrawMessage({
        type: 'ok',
        text: `Secret assignments generated for ${participants.length} participants. Each person can now unseal their match on Secret Reveal.`,
      });
      setShowPairings(false);
    } else {
      setDrawMessage({
        type: 'error',
        text: result.error || 'Could not generate a valid draw.',
      });
    }
  };

  const getParticipantName = (id: string) =>
    participants.find((p) => p.id === id)?.name ?? 'Unknown';

  return (
    <main className="flex-1 max-w-[1100px] w-full mx-auto px-6 py-10 flex flex-col gap-8 animate-panel">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <p className="text-[12px] text-light-on-surface-variant">Host Console</p>
          <h1 className="font-headline font-bold text-[32px] leading-[38px] md:text-[40px] md:leading-[46px] tracking-[-0.5px] text-light-on-surface">
            Manage Exchange
          </h1>
          <p className="font-body text-[15px] text-light-on-surface-variant">
            Configure group details, invite participants, set exclusion pairs, and run the Secret
            Santa draw.
          </p>
        </div>

        <div className="shrink-0">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low text-[13px] text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container transition-colors cursor-pointer"
            >
              Restore Sample Group
            </button>
          ) : (
            <div className="inline-flex items-center gap-2 p-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest">
              <span className="text-[12px] text-light-on-surface pl-2">Reset demo data?</span>
              <button
                type="button"
                onClick={() => {
                  onResetSampleData();
                  setConfirmReset(false);
                  setDrawMessage(null);
                  setShowPairings(false);
                }}
                className="px-3 py-1 rounded bg-light-tertiary text-light-on-tertiary text-[12px] cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2 py-1 text-[12px] text-light-on-surface-variant cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Draw Engine Card */}
      <section className="bg-light-primary text-light-on-primary rounded-xl p-6 sm:p-8 flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex flex-col gap-1.5">
            <h2 className="font-headline font-semibold text-[24px] leading-[30px] text-light-on-primary">
              Secret Santa Draw
            </h2>
            <p className="text-[14px] text-light-on-primary-container max-w-xl">
              {hasDraw && drawCompletedAt
                ? `Draw completed on ${formatDisplayDate(drawCompletedAt)} for ${
                    Object.keys(assignments).length
                  } participants, respecting ${exclusions.length} exclusion ${
                    exclusions.length === 1 ? 'rule' : 'rules'
                  }.`
                : `Ready to match ${participants.length} participants while respecting ${exclusions.length} exclusion ${
                    exclusions.length === 1 ? 'rule' : 'rules'
                  }.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleRunDrawClick}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-light-surface-container-lowest text-light-primary font-body text-[14px] hover:bg-light-surface-container-low transition-colors cursor-pointer whitespace-nowrap"
            >
              <Shuffle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{hasDraw ? 'Re-draw Names' : 'Run Secret Draw'}</span>
            </button>

            {hasDraw && !confirmClear && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="px-4 py-3 rounded-md bg-light-primary-container text-light-on-primary-container text-[13px] hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
              >
                Clear Draw
              </button>
            )}

            {confirmClear && (
              <div className="inline-flex items-center gap-2 px-3 py-2 rounded-md bg-light-primary-container">
                <span className="text-[12px] text-light-on-primary-container">Clear all?</span>
                <button
                  type="button"
                  onClick={() => {
                    onClearDraw();
                    setConfirmClear(false);
                    setShowPairings(false);
                    setDrawMessage({
                      type: 'ok',
                      text: 'Draw cleared. Run a new draw whenever your group is ready.',
                    });
                  }}
                  className="px-2.5 py-1 rounded bg-light-tertiary text-light-on-tertiary text-[12px] cursor-pointer"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2 py-1 text-[12px] text-light-on-primary-container cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        {drawMessage && (
          <div
            role="status"
            className={`rounded-lg px-4 py-3 text-[13px] flex items-start gap-2 ${
              drawMessage.type === 'ok'
                ? 'bg-light-primary-container text-light-on-primary-container'
                : 'bg-light-tertiary-container text-light-on-tertiary-container'
            }`}
          >
            {drawMessage.type === 'ok' ? (
              <Check className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>{drawMessage.text}</span>
          </div>
        )}

        {hasDraw && (
          <div className="pt-4 border-t border-light-on-primary/15 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <p className="text-[12px] text-light-on-primary-container">
                Pairings are hidden by default so you don’t spoil your own match.
              </p>
              <button
                type="button"
                onClick={() => setShowPairings((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-[12px] text-light-on-primary hover:underline cursor-pointer"
              >
                {showPairings ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                    Hide Pairings
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    Verify Pairings (Spoilers)
                  </>
                )}
              </button>
            </div>

            {showPairings && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {Object.entries(assignments).map(([giverId, recipientId]) => (
                  <div
                    key={giverId}
                    className="px-3.5 py-2.5 rounded-md bg-light-primary-container text-light-on-primary-container text-[13px] flex items-center justify-between gap-2"
                  >
                    <span className="truncate">{getParticipantName(giverId)}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0 opacity-75" aria-hidden="true" />
                    <span className="truncate font-medium">{getParticipantName(recipientId)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Participants */}
        <section className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 flex flex-col gap-5">
          <div className="flex items-baseline justify-between pb-3 border-b border-light-outline-variant">
            <h2 className="font-headline font-semibold text-[22px] text-light-on-surface">
              Participants
            </h2>
            <span className="font-mono text-[13px] tabular-nums text-light-on-surface-variant">
              {participants.length} total
            </span>
          </div>

          <div className="divide-y divide-light-outline-variant/70">
            {participants.map((p) => (
              <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-light-surface-container-high text-light-on-surface inline-flex items-center justify-center text-[12px] shrink-0">
                    {p.initials}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14px] text-light-on-surface truncate">
                      {p.name}
                      {p.isHost ? ' · Host' : ''}
                    </p>
                    <p className="text-[12px] text-light-on-surface-variant truncate">{p.email}</p>
                  </div>
                </div>

                {!p.isHost && (
                  <button
                    type="button"
                    onClick={() => onRemoveParticipant(p.id)}
                    aria-label={`Remove ${p.name}`}
                    className="p-2 rounded-md text-light-on-surface-variant hover:text-light-tertiary hover:bg-light-tertiary-container transition-colors shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddMember}
            className="pt-4 border-t border-light-outline-variant flex flex-col sm:flex-row gap-3"
          >
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Full name"
              className="flex-1 px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low text-[14px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none"
            />
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="Email (optional)"
              className="flex-1 px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low text-[14px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-light-primary text-light-on-primary text-[14px] hover:bg-light-primary-container transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              Add
            </button>
          </form>
        </section>

        {/* Exclusion Rules */}
        <section className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 flex flex-col gap-5">
          <div className="pb-3 border-b border-light-outline-variant">
            <h2 className="font-headline font-semibold text-[22px] text-light-on-surface">
              Exclusion Rules
            </h2>
            <p className="text-[13px] text-light-on-surface-variant">
              Prevent partners or roommates from drawing each other.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            {exclusions.length === 0 ? (
              <p className="text-[13px] text-light-on-surface-variant py-2">
                No exclusions set. Everyone can draw anyone else.
              </p>
            ) : (
              exclusions.map((rule) => (
                <div
                  key={rule.id}
                  className="px-3.5 py-2.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-[13px] text-light-on-surface truncate">
                      {getParticipantName(rule.personAId)} ↔ {getParticipantName(rule.personBId)}
                    </p>
                    {rule.reason && (
                      <p className="text-[12px] text-light-on-surface-variant truncate">
                        {rule.reason}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveExclusion(rule.id)}
                    aria-label="Remove exclusion rule"
                    className="p-1.5 rounded-md text-light-on-surface-variant hover:text-light-tertiary hover:bg-light-tertiary-container cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleAddRule}
            className="pt-4 border-t border-light-outline-variant flex flex-col gap-3"
          >
            <div className="grid grid-cols-2 gap-2">
              <select
                value={personA}
                onChange={(e) => setPersonA(e.target.value)}
                aria-label="First participant"
                className="px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low text-[13px] text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                {participants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <select
                value={personB}
                onChange={(e) => setPersonB(e.target.value)}
                aria-label="Second participant"
                className="px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low text-[13px] text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                {participants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              value={ruleReason}
              onChange={(e) => setRuleReason(e.target.value)}
              placeholder="Reason (e.g. Household, Siblings)"
              className="w-full px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low text-[13px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none"
            />
            {ruleError && (
              <p className="text-[12px] text-light-tertiary">{ruleError}</p>
            )}
            <button
              type="submit"
              className="w-full px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-on-surface text-[13px] hover:bg-light-surface-container transition-colors cursor-pointer"
            >
              Add Exclusion Pair
            </button>
          </form>
        </section>
      </div>

      {/* Event Details Settings */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 sm:p-8 flex flex-col gap-5">
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-light-outline-variant">
          <div>
            <h2 className="font-headline font-semibold text-[22px] text-light-on-surface">
              Event Details
            </h2>
            <p className="text-[13px] text-light-on-surface-variant">
              Current budget: <span className="font-mono">{formatBudget(event.budgetMin, event.budgetMax)}</span>
            </p>
          </div>
          {eventSaved && (
            <span className="inline-flex items-center gap-1.5 text-[13px] text-success">
              <Check className="w-4 h-4" aria-hidden="true" />
              Saved
            </span>
          )}
        </div>

        <form onSubmit={handleSaveEvent} className="grid grid-cols-1 sm:grid-cols-12 gap-4">
          <div className="sm:col-span-6">
            <label htmlFor="ev-name" className="block text-[12px] text-light-on-surface-variant mb-1">
              Group name
            </label>
            <input
              id="ev-name"
              type="text"
              required
              value={eventDraft.name}
              onChange={(e) => setEventDraft({ ...eventDraft, name: e.target.value })}
              className="w-full px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="ev-date" className="block text-[12px] text-light-on-surface-variant mb-1">
              Exchange date
            </label>
            <input
              id="ev-date"
              type="date"
              required
              value={eventDraft.exchangeDate}
              onChange={(e) => setEventDraft({ ...eventDraft, exchangeDate: e.target.value })}
              className="w-full px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low font-mono text-[13px] text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="ev-code" className="block text-[12px] text-light-on-surface-variant mb-1">
              Invite code
            </label>
            <div className="flex gap-1.5">
              <input
                id="ev-code"
                type="text"
                value={eventDraft.code}
                onChange={(e) =>
                  setEventDraft({ ...eventDraft, code: e.target.value.toUpperCase() })
                }
                className="w-full px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low font-mono text-[13px] text-light-on-surface focus:border-light-primary focus:outline-none"
              />
              <button
                type="button"
                onClick={handleRegenerateCode}
                aria-label="Generate new group code"
                className="px-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container cursor-pointer shrink-0"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="ev-min" className="block text-[12px] text-light-on-surface-variant mb-1">
              Min budget ($)
            </label>
            <input
              id="ev-min"
              type="number"
              min={0}
              value={eventDraft.budgetMin}
              onChange={(e) =>
                setEventDraft({ ...eventDraft, budgetMin: Number(e.target.value) })
              }
              className="w-full px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low font-mono tabular-nums text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="ev-max" className="block text-[12px] text-light-on-surface-variant mb-1">
              Max budget ($)
            </label>
            <input
              id="ev-max"
              type="number"
              min={0}
              value={eventDraft.budgetMax}
              onChange={(e) =>
                setEventDraft({ ...eventDraft, budgetMax: Number(e.target.value) })
              }
              className="w-full px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low font-mono tabular-nums text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>

          <div className="sm:col-span-6">
            <label htmlFor="ev-loc" className="block text-[12px] text-light-on-surface-variant mb-1">
              Gathering location
            </label>
            <input
              id="ev-loc"
              type="text"
              value={eventDraft.location}
              onChange={(e) => setEventDraft({ ...eventDraft, location: e.target.value })}
              className="w-full px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>

          <div className="sm:col-span-12">
            <label htmlFor="ev-notes" className="block text-[12px] text-light-on-surface-variant mb-1">
              Host notes
            </label>
            <textarea
              id="ev-notes"
              rows={2}
              value={eventDraft.notes}
              onChange={(e) => setEventDraft({ ...eventDraft, notes: e.target.value })}
              className="w-full px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none resize-y"
            />
          </div>

          <div className="sm:col-span-12 flex justify-end">
            <button
              type="submit"
              className="px-6 py-2.5 rounded-md bg-light-primary text-light-on-primary text-[14px] hover:bg-light-primary-container transition-colors cursor-pointer"
            >
              Save Event Details
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
