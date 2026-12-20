import { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  Copy,
  Gift,
  MapPin,
  Search,
  Sparkles,
} from 'lucide-react';
import type { AppView, EventDetails, Participant } from '../types';
import { formatBudget, formatDisplayDate } from '../lib/draw';
import { HOLIDAY_GIFTS_HERO_IMAGE } from '../data/seed';

interface DashboardViewProps {
  event: EventDetails;
  participants: Participant[];
  activeUser: Participant;
  drawCompletedAt: string | null;
  hasAssignment: boolean;
  onNavigate: (view: AppView) => void;
}

export function DashboardView({
  event,
  participants,
  activeUser,
  drawCompletedAt,
  hasAssignment,
  onNavigate,
}: DashboardViewProps) {
  const [copied, setCopied] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'ready' | 'missing'>('all');
  const [imgError, setImgError] = useState(false);

  const wishlistsReadyCount = participants.filter(
    (p) => p.wishlist.items.length > 0 || p.wishlist.preferences.trim().length > 0
  ).length;
  const userWishlistReady =
    activeUser.wishlist.items.length > 0 ||
    activeUser.wishlist.preferences.trim().length > 0;

  const daysUntil = (() => {
    const [y, m, d] = event.exchangeDate.split('-').map(Number);
    if (!y || !m || !d) return null;
    const target = new Date(y, m - 1, d);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  })();

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(event.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const filteredParticipants = participants.filter((p) => {
    const isReady = p.wishlist.items.length > 0 || p.wishlist.preferences.trim().length > 0;
    if (filter === 'ready' && !isReady) return false;
    if (filter === 'missing' && isReady) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <main className="flex-1 max-w-[1200px] w-full mx-auto px-6 py-10 flex flex-col gap-8 animate-panel">
      {/* Editorial Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="flex flex-col gap-3">
            <p className="font-body text-[12px] tracking-[0.4px] text-light-on-surface-variant">
              Group Dashboard · {participants.length} participants
              {daysUntil !== null && daysUntil >= 0
                ? ` · ${daysUntil} ${daysUntil === 1 ? 'day' : 'days'} remaining`
                : ''}
            </p>
            <h1 className="font-headline font-bold text-[32px] leading-[38px] md:text-[42px] md:leading-[48px] tracking-[-0.5px] text-light-on-surface text-balance">
              {event.name}
            </h1>
            <p className="font-body text-[15px] leading-[24px] text-light-on-surface-variant max-w-xl">
              {event.notes || 'Organize your gift exchange, share wishlists, and keep every match a surprise.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('reveal')}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-light-primary text-light-on-primary font-body text-[14px] hover:bg-light-primary-container transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-gold-accent shrink-0" aria-hidden="true" />
              <span>{hasAssignment ? 'Open Secret Reveal' : 'View Reveal Status'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('wishlist')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-body text-[14px] hover:bg-light-surface-container transition-colors cursor-pointer"
            >
              <span>Edit My Wishlist</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl overflow-hidden border border-light-outline-variant bg-light-surface-container-low min-h-[240px]">
          {!imgError ? (
            <img
              src={HOLIDAY_GIFTS_HERO_IMAGE}
              alt="Wrapped kraft paper and forest green holiday gifts tied with gold twine and cedar sprigs"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-6 text-light-on-surface-variant">
              <Gift className="w-10 h-10 text-light-primary" aria-hidden="true" />
              <p className="font-headline text-[18px] text-light-on-surface">{event.name}</p>
            </div>
          )}
        </div>
      </section>

      {/* Event Details Strip */}
      <section
        aria-label="Exchange details"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col gap-1">
          <span className="text-[12px] text-light-on-surface-variant flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
            Exchange Date
          </span>
          <span className="font-headline font-semibold text-[20px] text-light-on-surface tabular-nums">
            {formatDisplayDate(event.exchangeDate)}
          </span>
        </div>

        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col gap-1">
          <span className="text-[12px] text-light-on-surface-variant">Target Budget</span>
          <span className="font-mono font-medium text-[20px] text-light-primary tabular-nums">
            {formatBudget(event.budgetMin, event.budgetMax)}
          </span>
        </div>

        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col gap-1">
          <span className="text-[12px] text-light-on-surface-variant">Wishlists Ready</span>
          <span className="font-mono font-medium text-[20px] text-light-on-surface tabular-nums">
            {wishlistsReadyCount} / {participants.length}
          </span>
        </div>

        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[12px] text-light-on-surface-variant block">Invite Code</span>
            <span className="font-mono font-medium text-[16px] text-light-on-surface truncate block">
              {event.code}
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopyCode}
            aria-label="Copy group invite code"
            className="w-9 h-9 rounded-md bg-light-surface-container-low border border-light-outline-variant inline-flex items-center justify-center text-light-on-surface hover:bg-light-surface-container shrink-0 cursor-pointer"
          >
            {copied ? (
              <Check className="w-4 h-4 text-success" aria-hidden="true" />
            ) : (
              <Copy className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </section>

      {/* Checklist + Location & Host Note */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 flex flex-col gap-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-light-outline-variant">
            <h2 className="font-headline font-semibold text-[22px] text-light-on-surface">
              Your checklist, {activeUser.name.split(' ')[0]}
            </h2>
            <span className="text-[12px] text-light-on-surface-variant">
              {activeUser.isHost ? 'Host' : 'Participant'}
            </span>
          </div>

          <div className="flex flex-col divide-y divide-light-outline-variant">
            <div className="py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-6 h-6 rounded-full bg-success-container text-on-success-container inline-flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-[14px] text-light-on-surface">Joined {event.name}</p>
                  <p className="text-[12px] text-light-on-surface-variant truncate">
                    {activeUser.email}
                  </p>
                </div>
              </div>
              <span className="text-[12px] text-success shrink-0">Confirmed</span>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 ${
                    userWishlistReady
                      ? 'bg-success-container text-on-success-container'
                      : 'bg-light-warning-container text-light-on-warning-container'
                  }`}
                >
                  {userWishlistReady ? (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <span className="text-[11px] font-mono">2</span>
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-[14px] text-light-on-surface">Complete your private wishlist</p>
                  <p className="text-[12px] text-light-on-surface-variant">
                    {activeUser.wishlist.items.length}{' '}
                    {activeUser.wishlist.items.length === 1 ? 'idea' : 'ideas'} listed
                    {activeUser.wishlist.updatedAt
                      ? ` · Updated ${formatDisplayDate(activeUser.wishlist.updatedAt)}`
                      : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('wishlist')}
                className="text-[13px] text-light-primary hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                {userWishlistReady ? 'Edit' : 'Add ideas'}
              </button>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 ${
                    hasAssignment
                      ? 'bg-success-container text-on-success-container'
                      : 'bg-light-surface-container-high text-light-on-surface-variant'
                  }`}
                >
                  {hasAssignment ? (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <span className="text-[11px] font-mono">3</span>
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-[14px] text-light-on-surface">Unseal your Secret Santa match</p>
                  <p className="text-[12px] text-light-on-surface-variant">
                    {drawCompletedAt
                      ? `Drawn ${formatDisplayDate(drawCompletedAt)} · Hidden until you reveal`
                      : 'Waiting for host to run the draw'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('reveal')}
                className="text-[13px] text-light-primary hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                {hasAssignment ? 'Reveal' : 'Check'}
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-col gap-3">
            <h2 className="font-headline font-semibold text-[22px] text-light-on-surface">
              Gathering Details
            </h2>
            <div className="flex items-start gap-2.5 text-[14px] text-light-on-surface bg-light-surface-container-low border border-light-outline-variant rounded-lg p-4">
              <MapPin className="w-4 h-4 text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
              <span>{event.location || 'Location to be announced'}</span>
            </div>
            <p className="text-[13px] leading-[21px] text-light-on-surface-variant">
              Pairings remain strictly hidden from the dashboard. Only you can view the name inside
              your sealed envelope.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="w-full px-4 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-on-surface text-[13px] hover:bg-light-surface-container transition-colors cursor-pointer"
          >
            Manage Exchange & Rules
          </button>
        </div>
      </section>

      {/* Participant Roster */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-headline font-semibold text-[22px] text-light-on-surface">
              Participants
            </h2>
            <p className="text-[13px] text-light-on-surface-variant">
              Track wishlist readiness without revealing who drew whom.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search
                className="w-4 h-4 text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search members..."
                className="pl-9 pr-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low text-[13px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none w-48"
              />
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-light-surface-container-low border border-light-outline-variant">
              {(['all', 'ready', 'missing'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`px-3 py-1 rounded-md text-[12px] capitalize transition-colors cursor-pointer ${
                    filter === tab
                      ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {tab === 'all' ? 'All' : tab === 'ready' ? 'Wishlist Ready' : 'Needs Wishlist'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant text-[12px] text-light-on-surface-variant">
                <th className="py-2.5 pr-4 font-normal">Member</th>
                <th className="py-2.5 px-4 font-normal">Role</th>
                <th className="py-2.5 px-4 font-normal">Wishlist</th>
                <th className="py-2.5 pl-4 font-normal text-right">Ideas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/70">
              {filteredParticipants.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="py-8 text-center text-[14px] text-light-on-surface-variant"
                  >
                    No participants match your filter.
                  </td>
                </tr>
              ) : (
                filteredParticipants.map((p) => {
                  const ready =
                    p.wishlist.items.length > 0 || p.wishlist.preferences.trim().length > 0;
                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-light-surface-container-low/60 transition-colors"
                    >
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-3">
                          <span className="w-8 h-8 rounded-full bg-light-surface-container-high text-light-on-surface inline-flex items-center justify-center text-[12px] shrink-0">
                            {p.initials}
                          </span>
                          <div className="min-w-0">
                            <p className="text-[14px] text-light-on-surface truncate">
                              {p.name}
                              {p.id === activeUser.id ? ' (You)' : ''}
                            </p>
                            <p className="text-[12px] text-light-on-surface-variant truncate">
                              {p.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[13px] text-light-on-surface-variant whitespace-nowrap">
                        {p.isHost ? 'Host' : 'Member'}
                      </td>
                      <td className="py-3 px-4 text-[13px] whitespace-nowrap">
                        <span className={ready ? 'text-success' : 'text-warning'}>
                          {ready ? 'Ready' : 'Pending'}
                        </span>
                      </td>
                      <td className="py-3 pl-4 text-[13px] font-mono tabular-nums text-light-on-surface text-right">
                        {p.wishlist.items.length}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
