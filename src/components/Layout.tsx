import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ChevronDown, Gift, LogOut, Snowflake } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';

const SNOWFLAKES = [
  { left: '6%', size: 46, duration: 15, delay: -2, drift: '30px', opacity: 0.55, blur: 'blur-[2px]' },
  { left: '17%', size: 68, duration: 20, delay: -11, drift: '-34px', opacity: 0.35, blur: 'blur-[4px]' },
  { left: '28%', size: 42, duration: 14, delay: -6, drift: '26px', opacity: 0.6, blur: 'blur-[1.5px]' },
  { left: '39%', size: 60, duration: 18, delay: -15, drift: '-28px', opacity: 0.4, blur: 'blur-[3px]' },
  { left: '51%', size: 48, duration: 16, delay: -4, drift: '32px', opacity: 0.55, blur: 'blur-[2px]' },
  { left: '63%', size: 72, duration: 21, delay: -13, drift: '-36px', opacity: 0.32, blur: 'blur-[4px]' },
  { left: '74%', size: 44, duration: 14.5, delay: -8, drift: '28px', opacity: 0.6, blur: 'blur-[1.5px]' },
  { left: '84%', size: 64, duration: 19, delay: -17, drift: '-30px', opacity: 0.38, blur: 'blur-[3.5px]' },
  { left: '93%', size: 50, duration: 16.5, delay: -5, drift: '24px', opacity: 0.5, blur: 'blur-[2px]' },
  { left: '22%', size: 54, duration: 17.5, delay: -1, drift: '28px', opacity: 0.45, blur: 'blur-[2.5px]' },
  { left: '69%', size: 56, duration: 18.5, delay: -10, drift: '-26px', opacity: 0.42, blur: 'blur-[3px]' },
];

export const HOLIDAY_CARD_CLASS =
  'rounded-3xl bg-gradient-to-b from-[#FFFDF8]/95 via-[#FCF5EB]/95 to-[#F7ECDC]/95 backdrop-blur-xl border border-white/50 ring-1 ring-[#F59E0B]/25 shadow-[0_20px_50px_-15px_rgba(55,6,6,0.65)]';

export function HolidayBackdrop() {
  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-20 -left-20 w-[26rem] h-[26rem] rounded-full bg-[#FF6B6B]/45 blur-[90px]" />
        <div className="absolute top-1/4 -right-20 w-[26rem] h-[26rem] rounded-full bg-[#FBBF24]/35 blur-[100px]" />
        <div className="absolute -bottom-24 left-1/3 w-[28rem] h-[28rem] rounded-full bg-[#16A34A]/30 blur-[100px]" />
      </div>

      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        {SNOWFLAKES.map((flake, i) => (
          <span
            key={i}
            className={`snowflake absolute top-0 text-white ${flake.blur}`}
            style={
              {
                left: flake.left,
                opacity: flake.opacity,
                '--dur': `${flake.duration}s`,
                '--delay': `${flake.delay}s`,
                '--drift': flake.drift,
              } as CSSProperties
            }
          >
            <Snowflake style={{ width: flake.size, height: flake.size }} />
          </span>
        ))}
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 backdrop-blur-[2px] bg-black/10"
      />
    </>
  );
}

export function Layout({
  title,
  narrow = false,
  children,
}: {
  title?: string;
  narrow?: boolean;
  children: ReactNode;
}) {
  const { user, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const displayName =
    (user?.user_metadata?.full_name as string | undefined) ||
    (user?.user_metadata?.name as string | undefined) ||
    user?.email?.split('@')[0] ||
    'Mi perfil';
  const avatarUrl = user?.user_metadata?.avatar_url as string | undefined;
  const initial = displayName.trim().charAt(0).toUpperCase() || 'U';

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <div className="holiday-red-bg relative min-h-screen flex flex-col text-[#231F1D] overflow-x-hidden">
      <HolidayBackdrop />

      <header className="sticky top-0 z-20 bg-[#0F3D24]/85 backdrop-blur-md border-b border-[#F59E0B]/35 text-white shadow-sm">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <Link to="/" className="flex items-center gap-2.5 font-display font-bold text-lg tracking-tight">
            <span className="w-8 h-8 rounded-xl bg-[#C62828] border border-[#FDE68A]/60 flex items-center justify-center shadow-xs shrink-0">
              <Gift className="w-4 h-4 text-[#FEF3C7]" aria-hidden="true" />
            </span>
            <span>Intercambio</span>
          </Link>

          {user && (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                className="inline-flex items-center gap-2 min-h-[40px] pl-1.5 pr-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white transition"
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full object-cover border border-[#FDE68A]/70 shrink-0"
                  />
                ) : (
                  <span className="w-7 h-7 rounded-full bg-[#C62828] border border-[#FDE68A]/70 text-[#FEF3C7] text-xs font-bold flex items-center justify-center shrink-0">
                    {initial}
                  </span>
                )}
                <span className="text-xs font-semibold max-w-[120px] sm:max-w-[160px] truncate">
                  {displayName}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#FEF3C7] transition-transform duration-200 ${
                    menuOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-56 rounded-2xl bg-[#FFFDF8] text-[#231F1D] border border-[#E4D5C3] shadow-xl overflow-hidden animate-enter"
                >
                  <div className="px-4 py-3 border-b border-[#EFE4D5] bg-[#FCF5EB]">
                    <p className="text-sm font-semibold text-[#231F1D] truncate">{displayName}</p>
                    {user.email && (
                      <p className="text-xs text-[#7A6A58] truncate mt-0.5">{user.email}</p>
                    )}
                  </div>
                  <div className="p-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        void signOut();
                      }}
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl text-left text-sm font-medium text-[#B91C1C] hover:bg-[#FEE2E2]/70 flex items-center gap-2 transition"
                    >
                      <LogOut className="w-4 h-4" aria-hidden="true" />
                      <span>Cerrar sesión</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      <main
        className={`relative z-10 flex-1 w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 animate-enter ${
          narrow ? 'max-w-2xl' : 'max-w-5xl'
        }`}
      >
        {!isSupabaseConfigured && (
          <div className="mb-4 rounded-2xl border border-amber-300 bg-amber-50/95 p-3 text-xs text-amber-900">
            Faltan variables de entorno de Supabase (<code>VITE_SUPABASE_URL</code> y{' '}
            <code>VITE_SUPABASE_ANON_KEY</code>). Revisa <code>supabase/README.md</code>.
          </div>
        )}
        {title && (
          <div className="mb-5">
            <h1 className="font-display text-2xl sm:text-[1.7rem] font-bold text-white drop-shadow-xs tracking-tight">
              {title}
            </h1>
            <div className="mt-1.5 flex items-center gap-1.5" aria-hidden="true">
              <span className="h-1 w-10 rounded-full bg-[#F59E0B]" />
              <span className="h-1 w-4 rounded-full bg-[#22C55E]" />
            </div>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  danger = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/10 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className={`w-full max-w-sm p-5 space-y-4 ${HOLIDAY_CARD_CLASS}`}>
        <h2 id="confirm-dialog-title" className="font-display text-lg font-bold text-[#231F1D]">
          {title}
        </h2>
        <p className="text-sm text-[#5E5246] leading-relaxed">{description}</p>
        <div className="flex gap-2 justify-end pt-1">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="min-h-[42px] px-4 py-2 text-sm font-semibold text-[#5E5246] bg-[#EFE4D5] hover:bg-[#E4D5C3] rounded-xl transition disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`min-h-[42px] px-4 py-2 text-sm font-semibold text-white rounded-xl transition disabled:opacity-50 ${
              danger
                ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                : 'bg-gradient-to-r from-[#166534] to-[#15803D] hover:from-[#14532D] hover:to-[#166534]'
            }`}
          >
            {loading ? 'Procesando...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
