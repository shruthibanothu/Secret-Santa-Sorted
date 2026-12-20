import { useEffect, useState, type FormEvent } from 'react';
import { Check, Lock, Plus, Trash2, X } from 'lucide-react';
import type { EventDetails, GiftIdea, Participant, WishlistData } from '../types';
import { formatBudget, formatDisplayDate } from '../lib/draw';

interface WishlistViewProps {
  event: EventDetails;
  activeUser: Participant;
  onSaveWishlist: (userId: string, wishlist: WishlistData) => void;
}

export function WishlistView({ event, activeUser, onSaveWishlist }: WishlistViewProps) {
  const [preferences, setPreferences] = useState(activeUser.wishlist.preferences);
  const [items, setItems] = useState<GiftIdea[]>(activeUser.wishlist.items);
  const [avoid, setAvoid] = useState<string[]>(activeUser.wishlist.avoid);

  const [newTitle, setNewTitle] = useState('');
  const [newNote, setNewNote] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newAvoid, setNewAvoid] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  // Sync draft when switching active user
  useEffect(() => {
    setPreferences(activeUser.wishlist.preferences);
    setItems(activeUser.wishlist.items);
    setAvoid(activeUser.wishlist.avoid);
    setSavedNotice(false);
  }, [activeUser.id]);

  const persist = (nextPreferences: string, nextItems: GiftIdea[], nextAvoid: string[]) => {
    const todayIso = new Date().toISOString().slice(0, 10);
    onSaveWishlist(activeUser.id, {
      preferences: nextPreferences,
      items: nextItems,
      avoid: nextAvoid,
      updatedAt: todayIso,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleAddItem = (e: FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    const parsedPrice = newPrice.trim() === '' ? null : Math.max(0, Math.round(Number(newPrice)));
    const nextItem: GiftIdea = {
      id: `${activeUser.id}-${Date.now()}`,
      title,
      note: newNote.trim(),
      price: parsedPrice !== null && !Number.isNaN(parsedPrice) ? parsedPrice : null,
      url: newUrl.trim() || undefined,
    };
    const nextItems = [...items, nextItem];
    setItems(nextItems);
    setNewTitle('');
    setNewNote('');
    setNewPrice('');
    setNewUrl('');
    persist(preferences, nextItems, avoid);
  };

  const handleRemoveItem = (id: string) => {
    const nextItems = items.filter((item) => item.id !== id);
    setItems(nextItems);
    persist(preferences, nextItems, avoid);
  };

  const handleAddAvoid = (e: FormEvent) => {
    e.preventDefault();
    const value = newAvoid.trim();
    if (!value) return;
    if (avoid.some((a) => a.toLowerCase() === value.toLowerCase())) {
      setNewAvoid('');
      return;
    }
    const nextAvoid = [...avoid, value];
    setAvoid(nextAvoid);
    setNewAvoid('');
    persist(preferences, items, nextAvoid);
  };

  const handleRemoveAvoid = (entry: string) => {
    const nextAvoid = avoid.filter((a) => a !== entry);
    setAvoid(nextAvoid);
    persist(preferences, items, nextAvoid);
  };

  const handleSavePreferences = () => {
    persist(preferences, items, avoid);
  };

  return (
    <main className="flex-1 max-w-[960px] w-full mx-auto px-6 py-10 flex flex-col gap-8 animate-panel">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <p className="inline-flex items-center gap-1.5 text-[12px] text-light-on-surface-variant">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Private to whoever draws {activeUser.name}</span>
          </p>
          <h1 className="font-headline font-bold text-[32px] leading-[38px] md:text-[40px] md:leading-[46px] tracking-[-0.5px] text-light-on-surface">
            My Wishlist
          </h1>
          <p className="font-body text-[15px] text-light-on-surface-variant">
            Target budget:{' '}
            <span className="font-mono tabular-nums text-light-on-surface">
              {formatBudget(event.budgetMin, event.budgetMax)}
            </span>
            {activeUser.wishlist.updatedAt
              ? ` · Last updated ${formatDisplayDate(activeUser.wishlist.updatedAt)}`
              : ''}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 text-[13px] text-success">
              <Check className="w-4 h-4" aria-hidden="true" />
              Saved
            </span>
          )}
          <button
            type="button"
            onClick={handleSavePreferences}
            className="px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary text-[14px] hover:bg-light-primary-container transition-colors cursor-pointer whitespace-nowrap"
          >
            Save Wishlist
          </button>
        </div>
      </div>

      {/* Gift Preferences */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 sm:p-8 flex flex-col gap-4">
        <div>
          <h2 className="font-headline font-semibold text-[22px] text-light-on-surface">
            Gift Preferences
          </h2>
          <p className="text-[13px] text-light-on-surface-variant">
            Share hobbies, favorite colors, sizes, or materials to guide your Secret Santa.
          </p>
        </div>

        <textarea
          rows={4}
          value={preferences}
          onChange={(e) => setPreferences(e.target.value)}
          onBlur={handleSavePreferences}
          placeholder="Example: I love loose-leaf tea, minimalist ceramics, and warm forest green or cream tones..."
          className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low p-4 text-[14px] leading-[22px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none resize-y"
        />
      </section>

      {/* Gift Ideas */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 sm:p-8 flex flex-col gap-6">
        <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-light-outline-variant">
          <div>
            <h2 className="font-headline font-semibold text-[22px] text-light-on-surface">
              Gift Ideas
            </h2>
            <p className="text-[13px] text-light-on-surface-variant">
              Add a few concrete suggestions within the{' '}
              <span className="font-mono tabular-nums">
                {formatBudget(event.budgetMin, event.budgetMax)}
              </span>{' '}
              budget.
            </p>
          </div>
          <span className="font-mono text-[13px] tabular-nums text-light-on-surface-variant">
            {items.length} {items.length === 1 ? 'item' : 'items'}
          </span>
        </div>

        {items.length === 0 ? (
          <div className="p-6 rounded-lg bg-light-surface-container-low border border-light-outline-variant text-center text-[14px] text-light-on-surface-variant">
            No gift ideas added yet. Use the form below to share your first idea.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {items.map((item) => {
              const overBudget = item.price !== null && item.price > event.budgetMax;
              return (
                <div
                  key={item.id}
                  className="p-4 rounded-lg bg-light-surface-container-low border border-light-outline-variant flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-[16px] leading-[23px] text-light-on-surface">{item.title}</p>
                    {item.note && (
                      <p className="text-[13px] text-light-on-surface-variant mt-0.5">
                        {item.note}
                      </p>
                    )}
                    {item.price !== null && (
                      <p
                        className={`font-mono text-[13px] tabular-nums mt-2 ${
                          overBudget ? 'text-warning' : 'text-light-primary'
                        }`}
                      >
                        ${item.price}
                        {overBudget ? ` (above $${event.budgetMax} target)` : ''}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(item.id)}
                    aria-label={`Remove ${item.title}`}
                    className="p-2 rounded-md text-light-on-surface-variant hover:text-light-tertiary hover:bg-light-tertiary-container transition-colors shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <form
          onSubmit={handleAddItem}
          className="pt-4 border-t border-light-outline-variant grid grid-cols-1 sm:grid-cols-12 gap-3"
        >
          <div className="sm:col-span-5">
            <label htmlFor="idea-title" className="block text-[12px] text-light-on-surface-variant mb-1">
              Gift title
            </label>
            <input
              id="idea-title"
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Linen apron"
              className="w-full px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low text-[14px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none"
            />
          </div>

          <div className="sm:col-span-4">
            <label htmlFor="idea-note" className="block text-[12px] text-light-on-surface-variant mb-1">
              Short note (color, size, shop)
            </label>
            <input
              id="idea-note"
              type="text"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="e.g. Olive or oatmeal"
              className="w-full px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low text-[14px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="idea-price" className="block text-[12px] text-light-on-surface-variant mb-1">
              Est. price ($)
            </label>
            <input
              id="idea-price"
              type="number"
              min={0}
              step={1}
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              placeholder={`${event.budgetMax}`}
              className="w-full px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low font-mono tabular-nums text-[14px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none"
            />
          </div>

          <div className="sm:col-span-9">
            <label htmlFor="idea-url" className="block text-[12px] text-light-on-surface-variant mb-1">
              Optional link
            </label>
            <input
              id="idea-url"
              type="url"
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low text-[14px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3 flex items-end">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-light-primary text-light-on-primary text-[14px] hover:bg-light-primary-container transition-colors cursor-pointer whitespace-nowrap h-[40px]"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              Add Idea
            </button>
          </div>
        </form>
      </section>

      {/* Things to Avoid */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 sm:p-8 flex flex-col gap-5">
        <div>
          <h2 className="font-headline font-semibold text-[22px] text-light-on-surface">
            Things to avoid
          </h2>
          <p className="text-[13px] text-light-on-surface-variant">
            Allergies, dislikes, or items you already have plenty of.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {avoid.length === 0 ? (
            <p className="text-[13px] text-light-on-surface-variant">None added yet.</p>
          ) : (
            avoid.map((entry) => (
              <span
                key={entry}
                className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1 rounded-full bg-light-tertiary-container text-light-on-tertiary-container font-body text-[12px]"
              >
                <span>{entry}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveAvoid(entry)}
                  aria-label={`Remove ${entry}`}
                  className="rounded-full p-0.5 hover:bg-light-on-tertiary-container/10 cursor-pointer"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              </span>
            ))
          )}
        </div>

        <form onSubmit={handleAddAvoid} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={newAvoid}
            onChange={(e) => setNewAvoid(e.target.value)}
            placeholder="e.g. Coffee beans, wool, gift cards..."
            className="flex-1 px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low text-[14px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-on-surface text-[14px] hover:bg-light-surface-container transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            Add
          </button>
        </form>
      </section>
    </main>
  );
}
