import { useEffect, useState } from 'react';
import { Header } from './components/Header';
import { DashboardView } from './components/DashboardView';
import { WishlistView } from './components/WishlistView';
import { SecretRevealView } from './components/SecretRevealView';
import { AdminView } from './components/AdminView';
import { INITIAL_STATE } from './data/seed';
import {
  consumeTokenFromUrlHash,
  exchangeApi,
  getBackendMode,
  getDefaultExchangeCode,
  hasAccessToken,
} from './services/exchangeApi';
import { localAdapter } from './services/localAdapter';
import type { AppView, EventDetails, ExchangeState, Participant, WishlistData } from './types';

function loadInitialState(): ExchangeState {
  if (getBackendMode() === 'demo') {
    const res = localAdapter.loadExchange();
    if (res.ok) return res.data;
  }
  return INITIAL_STATE;
}

export default function App() {
  const isAwsMode = getBackendMode() === 'aws';
  const [state, setState] = useState<ExchangeState>(loadInitialState);
  // In AWS mode, only the authenticated participant's own match is ever stored here
  const [awsRecipient, setAwsRecipient] = useState<Participant | null>(null);
  const [awsPurchasedIds, setAwsPurchasedIds] = useState<string[]>([]);
  const [apiNotice, setApiNotice] = useState<string | null>(null);
  const [isLoadingAws, setIsLoadingAws] = useState<boolean>(isAwsMode);

  // Default to Secret Reveal so the app faithfully opens on the exported Stitch screen
  const [activeView, setActiveView] = useState<AppView>('reveal');
  const [isRevealed, setIsRevealed] = useState(false);

  // Hydrate from AWS API Gateway when VITE_API_BASE_URL is configured
  useEffect(() => {
    if (!isAwsMode) return;
    let cancelled = false;

    const bootstrapAws = async () => {
      setIsLoadingAws(true);
      setApiNotice(null);

      const inviteToken = consumeTokenFromUrlHash();
      const code = getDefaultExchangeCode();

      // Exchange invite token for a signed session token.
      if (inviteToken) {
        const authRes = await exchangeApi.exchangeInviteToken(code, inviteToken);

        if (cancelled) return;

        if (!authRes.ok) {
          setApiNotice(authRes.error);
          setIsLoadingAws(false);
          return;
        }
      }

      // Check whether a session token is available.
      if (!hasAccessToken()) {
        if (!cancelled) {
          setApiNotice(
            'AWS mode is enabled. Open your personal invite link (#token=...) to load your private exchange and assignment.'
          );
          setIsLoadingAws(false);
        }
        return;
      }
 
      const exchangeRes = await exchangeApi.loadExchange(code);
      if (cancelled) return;

      if (!exchangeRes.ok) {
        setApiNotice(exchangeRes.error);
        setIsLoadingAws(false);
        return;
      }

      setState(exchangeRes.data);
 
      const assignmentRes = await exchangeApi.getMyAssignment(
        exchangeRes.data.event.code,
        exchangeRes.data.activeUserId
      );

      if (cancelled) return;

      if (assignmentRes.ok) {
        setAwsRecipient(assignmentRes.data.recipient);
        setAwsPurchasedIds(assignmentRes.data.purchasedIdeaIds);
      } else {
        setApiNotice(assignmentRes.error);
      }

      setIsLoadingAws(false);
    };

    bootstrapAws();
    return () => {
      cancelled = true;
    };
  }, [isAwsMode]);

  const activeUser =
    state.participants.find((p) => p.id === state.activeUserId) ?? state.participants[0];

  const recipientId = state.assignments[activeUser.id] ?? null;
  const recipient = isAwsMode
    ? awsRecipient
    : recipientId
      ? state.participants.find((p) => p.id === recipientId) ?? null
      : null;

  const purchasedIds = isAwsMode
    ? awsPurchasedIds
    : state.purchasedIdeaIds[activeUser.id] ?? [];

  const handleSwitchUser = (userId: string) => {
    if (isAwsMode) {
      setApiNotice(
        'In AWS mode, each participant views their own exchange using their private invite token.'
      );
      return;
    }
    exchangeApi.setActiveDemoUser(userId);
    setState((prev) => ({ ...prev, activeUserId: userId }));
    setIsRevealed(false);
  };

  const handleNavigate = (view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTogglePurchased = (ideaId: string) => {
    setApiNotice(null);
    const current = purchasedIds;
    const optimistic = current.includes(ideaId)
      ? current.filter((id) => id !== ideaId)
      : [...current, ideaId];

    if (isAwsMode) {
      setAwsPurchasedIds(optimistic);
    } else {
      setState((prev) => ({
        ...prev,
        purchasedIdeaIds: {
          ...prev.purchasedIdeaIds,
          [activeUser.id]: optimistic,
        },
      }));
    }

    void exchangeApi
      .togglePurchased(state.event.code, activeUser.id, ideaId, current)
      .then((res) => {
        if (!res.ok) {
          setApiNotice(res.error);
          if (isAwsMode) {
            setAwsPurchasedIds(current);
          } else {
            setState((prev) => ({
              ...prev,
              purchasedIdeaIds: {
                ...prev.purchasedIdeaIds,
                [activeUser.id]: current,
              },
            }));
          }
          return;
        }
        if (isAwsMode) {
          setAwsPurchasedIds(res.data);
        }
      });
  };

  const handleSaveWishlist = (userId: string, wishlist: WishlistData) => {
    setApiNotice(null);
    const previous = state.participants.find((p) => p.id === userId)?.wishlist;
    setState((prev) => ({
      ...prev,
      participants: prev.participants.map((p) =>
        p.id === userId ? { ...p, wishlist } : p
      ),
    }));

    void exchangeApi.saveWishlist(state.event.code, userId, wishlist).then((res) => {
      if (!res.ok) {
        setApiNotice(res.error);
        if (previous) {
          setState((prev) => ({
            ...prev,
            participants: prev.participants.map((p) =>
              p.id === userId ? { ...p, wishlist: previous } : p
            ),
          }));
        }
        return;
      }
      setState((prev) => ({
        ...prev,
        participants: prev.participants.map((p) =>
          p.id === userId ? { ...p, wishlist: res.data } : p
        ),
      }));
    });
  };

  const handleUpdateEvent = (event: EventDetails) => {
    setApiNotice(null);
    const previous = state.event;
    setState((prev) => ({ ...prev, event }));

    void exchangeApi.updateEvent(previous.code, event).then((res) => {
      if (!res.ok) {
        setApiNotice(res.error);
        setState((prev) => ({ ...prev, event: previous }));
        return;
      }
      setState((prev) => ({ ...prev, event: res.data }));
    });
  };

  const handleAddParticipant = (name: string, email: string) => {
    setApiNotice(null);
    void exchangeApi.addParticipant(state.event.code, name, email).then((res) => {
      if (!res.ok) {
        setApiNotice(res.error);
        return;
      }
      setState((prev) => ({
        ...prev,
        participants: [...prev.participants, res.data.participant],
      }));
      if (isAwsMode && res.data.accessToken) {
        setApiNotice(
          `Added ${res.data.participant.name}. Share their one-time invite token securely: ${res.data.accessToken}`
        );
      }
    });
  };

  const handleRemoveParticipant = (id: string) => {
    setApiNotice(null);
    void exchangeApi.removeParticipant(state.event.code, id).then((res) => {
      if (!res.ok) {
        setApiNotice(res.error);
        return;
      }
      setState((prev) => {
        const nextParticipants = prev.participants.filter((p) => p.id !== id);
        const nextExclusions = prev.exclusions.filter(
          (r) => r.personAId !== id && r.personBId !== id
        );
        const cleared = Boolean(res.data.drawCleared);
        const nextActiveUserId =
          prev.activeUserId === id ? nextParticipants[0]?.id ?? 'clara' : prev.activeUserId;

        return {
          ...prev,
          participants: nextParticipants,
          exclusions: nextExclusions,
          assignments: cleared ? {} : prev.assignments,
          drawCompletedAt: cleared ? null : prev.drawCompletedAt,
          purchasedIdeaIds: cleared ? {} : prev.purchasedIdeaIds,
          activeUserId: nextActiveUserId,
        };
      });
      if (res.data.drawCleared) {
        setAwsRecipient(null);
        setAwsPurchasedIds([]);
      }
      setIsRevealed(false);
    });
  };

  const handleAddExclusion = (personAId: string, personBId: string, reason: string) => {
    setApiNotice(null);
    void exchangeApi
      .addExclusion(state.event.code, personAId, personBId, reason)
      .then((res) => {
        if (!res.ok) {
          setApiNotice(res.error);
          return;
        }
        setState((prev) => ({
          ...prev,
          exclusions: [...prev.exclusions, res.data],
        }));
      });
  };

  const handleRemoveExclusion = (id: string) => {
    setApiNotice(null);
    void exchangeApi.removeExclusion(state.event.code, id).then((res) => {
      if (!res.ok) {
        setApiNotice(res.error);
        return;
      }
      setState((prev) => ({
        ...prev,
        exclusions: prev.exclusions.filter((r) => r.id !== id),
      }));
    });
  };

  const handleRunDraw = (): { ok: boolean; error?: string } => {
    setApiNotice(null);

    if (!isAwsMode) {
      const res = localAdapter.runDraw();
      if (!res.ok) {
        return { ok: false, error: res.error };
      }
      setState((prev) => ({
        ...prev,
        assignments: res.data.assignments,
        drawCompletedAt: res.data.drawCompletedAt,
        purchasedIdeaIds: {},
      }));
      setIsRevealed(false);
      return { ok: true };
    }

    // In AWS mode, draw runs securely inside Lambda and writes transactionally to DynamoDB
    void exchangeApi.runDraw(state.event.code).then(async (res) => {
      if (!res.ok) {
        setApiNotice(res.error);
        return;
      }
      setState((prev) => ({
        ...prev,
        assignments: {},
        drawCompletedAt: res.data.drawCompletedAt,
        purchasedIdeaIds: {},
      }));
      setIsRevealed(false);

      const assignmentRes = await exchangeApi.getMyAssignment(
        state.event.code,
        activeUser.id
      );
      if (assignmentRes.ok) {
        setAwsRecipient(assignmentRes.data.recipient);
        setAwsPurchasedIds(assignmentRes.data.purchasedIdeaIds);
      }
    });

    return { ok: true };
  };

  const handleClearDraw = () => {
    setApiNotice(null);
    void exchangeApi.clearDraw(state.event.code).then((res) => {
      if (!res.ok) {
        setApiNotice(res.error);
        return;
      }
      setState((prev) => ({
        ...prev,
        assignments: {},
        drawCompletedAt: null,
        purchasedIdeaIds: {},
      }));
      setAwsRecipient(null);
      setAwsPurchasedIds([]);
      setIsRevealed(false);
    });
  };

  const handleResetSampleData = () => {
    if (isAwsMode) {
      setApiNotice('Sample data reset is only available in local demo mode.');
      return;
    }
    const res = exchangeApi.resetSampleData();
    if (res.ok) {
      setState(res.data);
      setIsRevealed(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <Header
        activeView={activeView}
        onNavigate={handleNavigate}
        groupCode={state.event.code}
        participants={state.participants}
        activeUser={activeUser}
        onSwitchUser={handleSwitchUser}
      />

      {apiNotice && (
        <div
          role="status"
          className="max-w-[1200px] w-full mx-auto px-6 pt-4"
        >
          <div className="rounded-lg border border-light-outline-variant bg-light-warning-container text-light-on-warning-container px-4 py-2.5 text-[13px] flex items-center justify-between gap-4">
            <span className="break-words">{apiNotice}</span>
            <button
              type="button"
              onClick={() => setApiNotice(null)}
              className="text-[12px] underline shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {isLoadingAws ? (
        <main className="flex-1 max-w-[1200px] w-full mx-auto px-6 py-20 text-center text-light-on-surface-variant text-[14px]">
          Loading your exchange…
        </main>
      ) : (
        <>
          {activeView === 'reveal' && (
            <SecretRevealView
              event={state.event}
              activeUser={activeUser}
              recipient={recipient}
              purchasedIds={purchasedIds}
              onTogglePurchased={handleTogglePurchased}
              onNavigate={handleNavigate}
              isRevealed={isRevealed}
              onSetRevealed={setIsRevealed}
            />
          )}

          {activeView === 'dashboard' && (
            <DashboardView
              event={state.event}
              participants={state.participants}
              activeUser={activeUser}
              drawCompletedAt={state.drawCompletedAt}
              hasAssignment={Boolean(recipient || (isAwsMode && state.drawCompletedAt))}
              onNavigate={handleNavigate}
            />
          )}

          {activeView === 'wishlist' && (
            <WishlistView
              event={state.event}
              activeUser={activeUser}
              onSaveWishlist={handleSaveWishlist}
            />
          )}

          {activeView === 'admin' && (
            <AdminView
              event={state.event}
              participants={state.participants}
              exclusions={state.exclusions}
              assignments={state.assignments}
              drawCompletedAt={state.drawCompletedAt}
              onUpdateEvent={handleUpdateEvent}
              onAddParticipant={handleAddParticipant}
              onRemoveParticipant={handleRemoveParticipant}
              onAddExclusion={handleAddExclusion}
              onRemoveExclusion={handleRemoveExclusion}
              onRunDraw={handleRunDraw}
              onClearDraw={handleClearDraw}
              onResetSampleData={handleResetSampleData}
            />
          )}
        </>
      )}

      <footer className="mt-auto border-t border-light-outline-variant/60 py-6 px-6">
        <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-[12px] text-light-on-surface-variant">
          <span>Secret Santa, Sorted · {state.event.name}</span>
          <span>
            {isAwsMode
              ? 'Connected to AWS backend'
              : 'Assignments are stored privately on this device'}
          </span>
        </div>
      </footer>
    </div>
  );
}
