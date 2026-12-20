import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Gift, Menu, X } from 'lucide-react';
import type { AppView, Participant } from '../types';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  groupCode: string;
  participants: Participant[];
  activeUser: Participant;
  onSwitchUser: (userId: string) => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'wishlist', label: 'My Wishlist' },
  { id: 'reveal', label: 'Secret Reveal' },
  { id: 'admin', label: 'Admin' },
];

export function Header({
  activeView,
  onNavigate,
  groupCode,
  participants,
  activeUser,
  onSwitchUser,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setUserMenuOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const handleNavClick = (view: AppView) => {
    onNavigate(view);
    setMobileOpen(false);
  };

  return (
    <header className="w-full border-b border-light-outline-variant bg-light-surface-container-lowest sticky top-0 z-30">
      <div className="max-w-[1200px] mx-auto px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6 min-w-0">
          <button
            type="button"
            onClick={() => handleNavClick('reveal')}
            className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-md shrink-0 cursor-pointer"
          >
            <span className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary inline-flex items-center justify-center shrink-0">
              <Gift className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="font-headline font-semibold text-[18px] leading-[26px] text-light-on-surface whitespace-nowrap">
              Secret Santa, Sorted
            </span>
          </button>

          <nav aria-label="Application" className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`px-3.5 py-2 rounded-md font-body text-[14px] leading-[20px] whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-light-surface-container-low text-light-primary'
                      : 'text-light-on-surface-variant hover:text-light-primary hover:bg-light-surface-container-low'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden sm:inline-flex items-center px-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant font-mono text-[12px] tracking-[0.4px] text-light-on-surface whitespace-nowrap">
            {groupCode}
          </span>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setUserMenuOpen((prev) => !prev)}
              aria-expanded={userMenuOpen}
              aria-haspopup="menu"
              title={`Viewing as ${activeUser.name}${activeUser.isHost ? ' (Host)' : ''} — switch participant`}
              className="h-9 pl-1 pr-2 rounded-full bg-light-primary-container text-light-on-primary-container inline-flex items-center gap-1 font-body text-[12px] hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-opacity cursor-pointer"
            >
              <span className="w-7 h-7 rounded-full inline-flex items-center justify-center font-medium">
                {activeUser.initials}
              </span>
              <ChevronDown className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
            </button>

            {userMenuOpen && (
              <div
                role="menu"
                aria-label="Switch active participant"
                className="absolute right-0 mt-2 w-64 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl shadow-md py-2 z-40 animate-panel"
              >
                <div className="px-4 py-2 border-b border-light-outline-variant">
                  <p className="text-[12px] text-light-on-surface-variant">Viewing exchange as</p>
                  <p className="text-[14px] text-light-on-surface truncate">
                    {activeUser.name}
                    {activeUser.isHost ? ' (Host)' : ''}
                  </p>
                </div>
                <div className="py-1 max-h-64 overflow-y-auto">
                  {participants.map((p) => {
                    const selected = p.id === activeUser.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          onSwitchUser(p.id);
                          setUserMenuOpen(false);
                        }}
                        className={`w-full px-4 py-2 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          selected
                            ? 'bg-light-surface-container-low text-light-primary'
                            : 'text-light-on-surface hover:bg-light-surface-container-low'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-7 h-7 rounded-full bg-light-surface-container-high text-light-on-surface inline-flex items-center justify-center text-[11px] shrink-0">
                            {p.initials}
                          </span>
                          <span className="text-[13px] truncate">
                            {p.name}
                            {p.isHost ? ' · Host' : ''}
                          </span>
                        </div>
                        {selected && <Check className="w-4 h-4 shrink-0" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="md:hidden w-9 h-9 rounded-md border border-light-outline-variant inline-flex items-center justify-center text-light-on-surface cursor-pointer"
          >
            {mobileOpen ? (
              <X className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Menu className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile Navigation"
          className="md:hidden border-t border-light-outline-variant bg-light-surface-container-lowest px-6 py-3 flex flex-col gap-1"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`px-3 py-2.5 rounded-md text-left font-body text-[14px] transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-light-surface-container-low text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-2 mt-1 border-t border-light-outline-variant flex items-center justify-between text-[12px] text-light-on-surface-variant px-3">
            <span>Group code</span>
            <span className="font-mono text-light-on-surface">{groupCode}</span>
          </div>
        </nav>
      )}
    </header>
  );
}
