import { useState } from 'react';
import {
  Check,
  Clock,
  ExternalLink,
  EyeOff,
  Lock,
  Mail,
  Sparkles,
} from 'lucide-react';
import type { AppView, EventDetails, Participant } from '../types';
import { formatBudget, formatDisplayDate } from '../lib/draw';
import { REVEAL_ENVELOPE_IMAGE } from '../data/seed';

interface SecretRevealViewProps {
  event: EventDetails;
  activeUser: Participant;
  recipient: Participant | null;
  purchasedIds: string[];
  onTogglePurchased: (ideaId: string) => void;
  onNavigate: (view: AppView) => void;
  isRevealed: boolean;
  onSetRevealed: (revealed: boolean) => void;
}

export function SecretRevealView({
  event,
  activeUser,
  recipient,
  purchasedIds,
  onTogglePurchased,
  onNavigate,
  isRevealed,
  onSetRevealed,
}: SecretRevealViewProps) {
  const [imgError, setImgError] = useState(false);

  const firstName = recipient ? recipient.name.split(' ')[0] : '';

  if (!recipient) {
    return (
      <main className="flex-1 max-w-[1200px] w-full mx-auto px-6 py-10 flex flex-col items-center gap-8">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-light-warning-container text-light-on-warning-container font-body text-[12px] tracking-[0.25px]">
          <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Draw pending — assignments have not been released yet</span>
        </div>

        <div className="text-center max-w-2xl flex flex-col gap-2">
          <h1 className="font-headline font-bold text-[32px] leading-[38px] md:text-[48px] md:leading-[54px] tracking-[-0.5px] text-light-on-surface text-balance">
            Waiting for the Secret Santa draw
          </h1>
          <p className="font-body text-[16px] leading-[26px] text-light-on-surface-variant">
            {event.name} · Budget{' '}
            <span className="font-mono tabular-nums">
              {formatBudget(event.budgetMin, event.budgetMax)}
            </span>{' '}
            · {formatDisplayDate(event.exchangeDate)}
          </p>
        </div>

        <section className="w-full max-w-xl bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 sm:p-8 shadow-sm flex flex-col items-center text-center gap-6">
          <div className="w-full overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-low aspect-[4/3] flex items-center justify-center">
            {!imgError ? (
              <img
                src={REVEAL_ENVELOPE_IMAGE}
                alt="Warm cream cotton envelope sealed with a crimson wax stamp and a sprig of cedar"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover opacity-85"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-light-on-surface-variant p-6">
                <Mail className="w-10 h-10 text-crimson-accent" aria-hidden="true" />
                <p className="font-headline text-[18px] text-light-on-surface">Envelope sealed</p>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <h2 className="font-headline font-semibold text-[22px] leading-[28px] text-light-on-surface">
              Your match will appear here once the host draws names
            </h2>
            <p className="font-body text-[14px] leading-[22px] text-light-on-surface-variant">
              In the meantime, make sure your own wishlist is filled out so your Secret Santa knows
              what you would love.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('wishlist')}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-body text-[14px] hover:bg-light-surface-container transition-colors cursor-pointer"
            >
              Update My Wishlist
            </button>
            {activeUser.isHost && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-light-primary text-light-on-primary font-body text-[14px] hover:bg-light-primary-container transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-gold-accent" aria-hidden="true" />
                Run Secret Draw
              </button>
            )}
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="flex-1 max-w-[1200px] w-full mx-auto px-6 py-10 flex flex-col items-center gap-8">
      {/* Confidentiality Notice */}
      <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-light-tertiary-container text-light-on-tertiary-container font-body text-[12px] tracking-[0.25px]">
        <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Keep this assignment confidential — only you can see this page</span>
      </div>

      {/* Heading */}
      <div className="text-center max-w-2xl flex flex-col gap-2">
        <h1 className="font-headline font-bold text-[32px] leading-[38px] md:text-[48px] md:leading-[54px] tracking-[-0.75px] text-light-on-surface text-balance">
          Your Secret Santa assignment is ready!
        </h1>
        <p className="font-body text-[16px] leading-[26px] text-light-on-surface-variant">
          {event.name} · Budget{' '}
          <span className="font-mono tabular-nums">
            {formatBudget(event.budgetMin, event.budgetMax)}
          </span>{' '}
          · {formatDisplayDate(event.exchangeDate)}
        </p>
      </div>

      {!isRevealed ? (
        /* Sealed Envelope State */
        <section
          aria-label="Sealed assignment"
          className="w-full max-w-xl bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 sm:p-8 shadow-sm flex flex-col items-center text-center gap-6 animate-panel"
        >
          <div className="w-full overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-low aspect-[4/3] flex items-center justify-center">
            {!imgError ? (
              <img
                src={REVEAL_ENVELOPE_IMAGE}
                alt="Warm cream cotton envelope sealed with a crimson wax stamp and a sprig of cedar"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-light-on-surface-variant p-6">
                <Mail className="w-10 h-10 text-crimson-accent" aria-hidden="true" />
                <p className="font-headline text-[18px] text-light-on-surface">
                  Sealed for {activeUser.name}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <h2 className="font-headline font-semibold text-[22px] leading-[28px] text-light-on-surface">
              Make sure no one is peeking over your shoulder
            </h2>
            <p className="font-body text-[14px] leading-[22px] text-light-on-surface-variant">
              Click below to unseal your match and view their private wishlist.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onSetRevealed(true)}
            className="inline-flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-md bg-light-primary text-light-on-primary font-body text-[14px] tracking-[0.25px] shadow-sm hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors duration-150 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-gold-accent shrink-0" aria-hidden="true" />
            <span>Reveal Assignment</span>
          </button>
        </section>
      ) : (
        /* Revealed Assignment State */
        <section
          aria-label="Revealed assignment"
          className="w-full max-w-3xl animate-reveal flex flex-col gap-6"
        >
          {/* Recipient Spotlight Card */}
          <div className="bg-light-primary text-light-on-primary rounded-xl p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <span className="w-14 h-14 rounded-full bg-light-primary-container border border-light-on-primary/20 text-light-on-primary-container inline-flex items-center justify-center font-headline font-semibold text-[22px] shrink-0">
                {recipient.initials}
              </span>
              <div>
                <p className="font-body text-[12px] tracking-[0.4px] text-light-on-primary-container">
                  You are gifting to
                </p>
                <h2 className="font-headline font-bold text-[28px] leading-[34px] md:text-[36px] md:leading-[42px] tracking-[-0.5px] text-light-on-primary">
                  {recipient.name}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSetRevealed(false)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-light-primary-container text-light-on-primary-container hover:opacity-90 font-body text-[12px] tracking-[0.3px] self-start sm:self-auto transition-opacity cursor-pointer whitespace-nowrap"
            >
              <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Hide Assignment</span>
            </button>
          </div>

          {/* Recipient Private Wishlist */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 sm:p-8 shadow-sm flex flex-col gap-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-light-outline-variant">
              <div>
                <h3 className="font-headline font-semibold text-[22px] leading-[28px] text-light-on-surface">
                  {firstName}’s Private Wishlist
                </h3>
                <p className="font-body text-[13px] leading-[20px] text-light-on-surface-variant">
                  Target gift budget:{' '}
                  <span className="font-mono tabular-nums text-light-on-surface">
                    {formatBudget(event.budgetMin, event.budgetMax)}
                  </span>
                </p>
              </div>
              {recipient.wishlist.updatedAt && (
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-success-container text-on-success-container font-body text-[12px] self-start whitespace-nowrap">
                  Updated {formatDisplayDate(recipient.wishlist.updatedAt)}
                </span>
              )}
            </div>

            {/* Preferences */}
            <div className="flex flex-col gap-2">
              <h4 className="font-body text-[12px] tracking-[0.4px] text-light-on-surface-variant">
                Gift Preferences
              </h4>
              <p className="font-body text-[14px] leading-[22px] text-light-on-surface bg-light-surface-container-low rounded-lg p-4 border border-light-outline-variant">
                {recipient.wishlist.preferences.trim()
                  ? recipient.wishlist.preferences
                  : `${firstName} hasn’t added general gift preferences yet. Check back before ${formatDisplayDate(
                      event.exchangeDate
                    )}.`}
              </p>
            </div>

            {/* Gift Ideas */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-body text-[12px] tracking-[0.4px] text-light-on-surface-variant">
                  Gift Ideas
                </h4>
                {recipient.wishlist.items.length > 0 && (
                  <span className="text-[12px] text-light-on-surface-variant">
                    Click an idea to mark it purchased privately
                  </span>
                )}
              </div>

              {recipient.wishlist.items.length === 0 ? (
                <div className="p-6 rounded-lg bg-light-surface-container-low border border-light-outline-variant text-center">
                  <p className="font-body text-[14px] text-light-on-surface-variant">
                    No gift ideas listed yet. Ask the host to gently remind {firstName}.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {recipient.wishlist.items.map((item, idx) => {
                    const isLastOdd =
                      recipient.wishlist.items.length % 2 === 1 &&
                      idx === recipient.wishlist.items.length - 1;
                    const bought = purchasedIds.includes(item.id);

                    return (
                      <div
                        key={item.id}
                        className={`p-4 rounded-lg border transition-colors flex items-start justify-between gap-3 ${
                          isLastOdd ? 'md:col-span-2' : ''
                        } ${
                          bought
                            ? 'bg-success-container/35 border-success/40'
                            : 'bg-light-surface-container-low border-light-outline-variant hover:border-light-outline'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => onTogglePurchased(item.id)}
                            aria-label={
                              bought
                                ? `Unmark "${item.title}" as purchased`
                                : `Mark "${item.title}" as purchased`
                            }
                            aria-pressed={bought}
                            className={`mt-0.5 w-5 h-5 rounded-sm border inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                              bought
                                ? 'bg-light-primary border-light-primary text-light-on-primary'
                                : 'bg-light-surface-container-lowest border-light-outline hover:border-light-primary'
                            }`}
                          >
                            {bought && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                          </button>

                          <div className="min-w-0">
                            <p
                              className={`font-body text-[16px] leading-[24px] ${
                                bought
                                  ? 'line-through text-light-on-surface-variant'
                                  : 'text-light-on-surface'
                              }`}
                            >
                              {item.title}
                            </p>
                            {item.note && (
                              <p className="font-body text-[13px] leading-[20px] text-light-on-surface-variant mt-0.5">
                                {item.note}
                              </p>
                            )}
                            {item.url && (
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 mt-1 text-[12px] text-light-primary hover:underline"
                              >
                                View link
                                <ExternalLink className="w-3 h-3" aria-hidden="true" />
                              </a>
                            )}
                          </div>
                        </div>

                        {item.price !== null && (
                          <span className="font-mono text-[14px] tabular-nums text-light-primary shrink-0">
                            ${item.price}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Things to Avoid */}
            <div className="flex flex-col gap-2.5 pt-4 border-t border-light-outline-variant">
              <h4 className="font-body text-[12px] tracking-[0.4px] text-light-on-surface-variant">
                Things {firstName} does not want
              </h4>
              {recipient.wishlist.avoid.length === 0 ? (
                <p className="text-[13px] text-light-on-surface-variant">
                  Nothing listed to avoid.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {recipient.wishlist.avoid.map((entry) => (
                    <span
                      key={entry}
                      className="px-3 py-1 rounded-full bg-light-tertiary-container text-light-on-tertiary-container font-body text-[12px]"
                    >
                      {entry}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
