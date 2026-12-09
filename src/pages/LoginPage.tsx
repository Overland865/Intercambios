import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Gift, Lock, Mail, Sparkles, User } from 'lucide-react';
import { HolidayBackdrop, HOLIDAY_CARD_CLASS } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';

function GoogleMark() {
  return (
    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.28a12 12 0 0 0 0 10.78l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1C6.23 6.87 8.88 4.76 12 4.76Z"
      />
    </svg>
  );
}

export function LoginPage() {
  const { user, loading, signInWithEmail, signUpWithEmail, signInWithGoogle, consumeSavedRedirect } =
    useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isSignup = mode === 'signup';

  const switchMode = (nextMode: 'login' | 'signup') => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setName('');
    setEmail('');
    setPassword('');
    setShowPassword(false);
    setError(null);
    setNotice(null);
  };

  const queryRedirect = searchParams.get('redirect');
  const safeQueryRedirect = queryRedirect && queryRedirect.startsWith('/') ? queryRedirect : null;

  useEffect(() => {
    if (!user) return;
    const target = safeQueryRedirect ?? consumeSavedRedirect() ?? '/';
    navigate(target, { replace: true });
  }, [user, safeQueryRedirect, consumeSavedRedirect, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      if (!isSignup) {
        await signInWithEmail(email.trim(), password);
      } else {
        if (!name.trim()) {
          setError('Escribe tu nombre para crear la cuenta.');
          setSubmitting(false);
          return;
        }
        const res = await signUpWithEmail(name.trim(), email.trim(), password);
        if (res.needsConfirmation) {
          setNotice('Revisa tu correo para confirmar tu cuenta y luego inicia sesión.');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo autenticar.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await signInWithGoogle(safeQueryRedirect ?? undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar con Google.');
      setSubmitting(false);
    }
  };

  const isOAuthCallback =
    searchParams.has('code') || window.location.hash.includes('access_token');

  if (loading || user || isOAuthCallback) {
    return (
      <div className="holiday-red-bg min-h-screen flex items-center justify-center text-white text-sm font-medium">
        Entrando a tu intercambio...
      </div>
    );
  }

  return (
    <div className="holiday-red-bg relative min-h-screen overflow-hidden text-[#231F1D] flex flex-col items-center justify-center px-4 py-10">
      <HolidayBackdrop />

      <main className="relative z-10 w-full max-w-md animate-enter space-y-4">
        {!isSupabaseConfigured && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50/95 backdrop-blur-md p-3 text-xs text-amber-900">
            Faltan variables de entorno de Supabase (<code>VITE_SUPABASE_URL</code> y{' '}
            <code>VITE_SUPABASE_ANON_KEY</code>).
          </div>
        )}

        {safeQueryRedirect?.startsWith('/p/') && (
          <div className="rounded-2xl border border-[#FDE68A]/60 bg-[#FFFBEB]/95 backdrop-blur-md px-4 py-3 text-xs text-[#92400E] flex items-center gap-2 shadow-md">
            <Gift className="w-4 h-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
            <span>
              ¡Te invitaron a un intercambio! Inicia sesión para descubrir quién te tocó.
            </span>
          </div>
        )}

        {/* Tarjeta cálida esmerilada (crema suave en lugar de blanco seco) */}
        <div className={`${HOLIDAY_CARD_CLASS} overflow-hidden`}>
          {/* Cabecera estilo tapa de regalo envuelto con papel navideño y listón cruzado */}
          <div
            className="relative px-6 pt-7 pb-7 text-white text-center overflow-hidden"
            style={{
              backgroundColor: '#14532D',
              backgroundImage:
                'repeating-linear-gradient(135deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 10px, transparent 10px, transparent 22px), repeating-linear-gradient(45deg, rgba(245,158,11,0.06) 0px, rgba(245,158,11,0.06) 2px, transparent 2px, transparent 26px), linear-gradient(160deg, #166534 0%, #14532D 55%, #0D3B22 100%)',
            }}
          >
            {/* Listón vertical rojo con filos dorados */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-9 bg-gradient-to-r from-[#991B1B] via-[#C62828] to-[#991B1B] border-x border-[#F59E0B]/70 shadow-sm opacity-90"
            />

            {/* Listón horizontal inferior rojo con filos dorados */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-3.5 bg-gradient-to-b from-[#DC2626] via-[#B91C1C] to-[#991B1B] border-t border-[#F59E0B]/80"
            />

            {/* Etiqueta superior */}
            <div className="relative z-10 inline-flex items-center gap-1.5 rounded-full bg-[#0D3B22]/85 backdrop-blur-xs border border-[#F59E0B]/45 px-3 py-1 text-xs font-medium text-[#FEF3C7] mb-3 shadow-xs">
              <Sparkles className="w-3.5 h-3.5 text-[#FDE68A]" aria-hidden="true" />
              <span>Temporada de intercambios</span>
            </div>

            {/* Moño grande del lazo del regalo (único elemento, sin ícono duplicado) */}
            <div className="relative z-10 mx-auto flex items-center justify-center my-1">
              <svg
                aria-hidden="true"
                viewBox="0 0 120 76"
                className="w-28 h-18 drop-shadow-md"
                fill="none"
              >
                {/* Cintas / colas del lazo cayendo */}
                <path
                  d="M54 38L34 70L46 64L52 72L60 42Z"
                  fill="#B91C1C"
                  stroke="#FDE68A"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path
                  d="M66 38L86 70L74 64L68 72L60 42Z"
                  fill="#B91C1C"
                  stroke="#FDE68A"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                {/* Lazos izquierdo y derecho */}
                <path
                  d="M60 36C48 12 16 4 12 22C8 36 32 46 60 36Z"
                  fill="#DC2626"
                  stroke="#FDE68A"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M60 36C72 12 104 4 108 22C112 36 88 46 60 36Z"
                  fill="#DC2626"
                  stroke="#FDE68A"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                {/* Líneas internas del doblez del listón */}
                <path
                  d="M54 33C42 22 28 20 22 24"
                  stroke="#FDE68A"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  opacity="0.75"
                />
                <path
                  d="M66 33C78 22 92 20 98 24"
                  stroke="#FDE68A"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  opacity="0.75"
                />
                {/* Nudo central */}
                <rect
                  x="51"
                  y="27"
                  width="18"
                  height="16"
                  rx="6"
                  fill="#F59E0B"
                  stroke="#FEF3C7"
                  strokeWidth="2"
                />
              </svg>
            </div>

            {/* Tarjetita de etiqueta sobre la envoltura para máxima legibilidad */}
            <div className="relative z-10 mx-auto max-w-xs rounded-2xl bg-[#0D3B22]/80 backdrop-blur-xs border border-white/15 px-4 py-3 shadow-sm">
              <h1 className="font-display text-2xl sm:text-[1.7rem] font-bold tracking-tight text-white">
                ¡Armemos el intercambio!
              </h1>
              <p className="text-xs sm:text-sm text-[#DCFCE7]/95 mt-1 leading-relaxed">
                {isSignup
                  ? 'Crea tu cuenta en segundos para organizar o unirte al sorteo.'
                  : 'Sortea los nombres con amigos o familia sin papelitos.'}
              </p>
            </div>
          </div>

          <div className="p-6 sm:p-7 space-y-5">
            {/* Selector deslizante animado entre Iniciar sesión y Crear cuenta */}
            <div
              role="tablist"
              aria-label="Modo de acceso"
              className="relative grid grid-cols-2 rounded-2xl bg-[#EFE4D5] p-1 border border-[#E2D2BE]"
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-xl bg-gradient-to-r from-[#166534] to-[#15803D] shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isSignup ? 'translate-x-full' : 'translate-x-0'
                }`}
              />
              <button
                type="button"
                role="tab"
                aria-selected={!isSignup}
                onClick={() => switchMode('login')}
                className={`relative z-10 min-h-[42px] rounded-xl text-sm font-semibold transition-colors duration-200 ${
                  !isSignup ? 'text-white' : 'text-[#5E5246] hover:text-[#231F1D]'
                }`}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isSignup}
                onClick={() => switchMode('signup')}
                className={`relative z-10 min-h-[42px] rounded-xl text-sm font-semibold transition-colors duration-200 ${
                  isSignup ? 'text-white' : 'text-[#5E5246] hover:text-[#231F1D]'
                }`}
              >
                Crear cuenta
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSubmit(e)}
              autoComplete="off"
              className="space-y-4"
            >
              {/* Campo Nombre con expansión suave al cambiar a Crear cuenta */}
              <div
                aria-hidden={!isSignup}
                className={`grid transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isSignup
                    ? 'grid-rows-[1fr] opacity-100 translate-y-0'
                    : 'grid-rows-[0fr] opacity-0 -translate-y-1 pointer-events-none -mt-4'
                }`}
              >
                <div className="overflow-hidden pt-0.5">
                  <label
                    htmlFor="signup-name"
                    className="block text-xs font-semibold uppercase tracking-wide text-[#6B5B4B] mb-1.5"
                  >
                    Tu nombre
                  </label>
                  <div className="relative group">
                    <User
                      className="w-4 h-4 text-[#9C8B7A] group-focus-within:text-[#15803D] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="signup-name"
                      name="intercambio-name"
                      type="text"
                      required={isSignup}
                      tabIndex={isSignup ? 0 : -1}
                      maxLength={60}
                      autoComplete="off"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full min-h-[46px] rounded-xl border border-[#DFCBB5] bg-white/85 pl-10 pr-3.5 py-2.5 text-sm text-[#231F1D] placeholder:text-[#A39383] shadow-2xs transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/30 focus:border-[#15803D]"
                      placeholder="Ej. Luis"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="block text-xs font-semibold uppercase tracking-wide text-[#6B5B4B] mb-1.5"
                >
                  Correo electrónico
                </label>
                <div className="relative group">
                  <Mail
                    className="w-4 h-4 text-[#9C8B7A] group-focus-within:text-[#15803D] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="email"
                    name={`intercambio-${mode}-email`}
                    type="email"
                    required
                    autoComplete="off"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full min-h-[46px] rounded-xl border border-[#DFCBB5] bg-white/85 pl-10 pr-3.5 py-2.5 text-sm text-[#231F1D] placeholder:text-[#A39383] shadow-2xs transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/30 focus:border-[#15803D]"
                    placeholder="tu@correo.com"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-xs font-semibold uppercase tracking-wide text-[#6B5B4B] mb-1.5"
                >
                  Contraseña
                </label>
                <div className="relative group">
                  <Lock
                    className="w-4 h-4 text-[#9C8B7A] group-focus-within:text-[#15803D] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="password"
                    name={`intercambio-${mode}-pass`}
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full min-h-[46px] rounded-xl border border-[#DFCBB5] bg-white/85 pl-10 pr-11 py-2.5 text-sm text-[#231F1D] placeholder:text-[#A39383] shadow-2xs transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/30 focus:border-[#15803D]"
                    placeholder="Mínimo 6 caracteres"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-[#8B7A69] hover:text-[#231F1D] hover:bg-[#EFE4D5]/70 transition"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3"
                >
                  {error}
                </p>
              )}
              {notice && (
                <p className="text-sm text-[#166534] bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl p-3">
                  {notice}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="group w-full min-h-[48px] py-3 px-4 rounded-xl bg-gradient-to-r from-[#166534] to-[#15803D] hover:from-[#14532D] hover:to-[#166534] active:scale-[0.985] transition text-white text-sm font-semibold shadow-md shadow-[#14532D]/20 flex items-center justify-center gap-2 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#15803D]"
              >
                <span>
                  {submitting
                    ? 'Entrando...'
                    : isSignup
                      ? 'Crear mi cuenta'
                      : 'Entrar al intercambio'}
                </span>
                {!submitting && (
                  <ArrowRight
                    className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                )}
              </button>
            </form>

            <div className="flex items-center gap-3 text-xs text-[#8C7B6A]">
              <div className="h-px flex-1 bg-[#E4D5C3]" />
              <span>o entra más rápido con</span>
              <div className="h-px flex-1 bg-[#E4D5C3]" />
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleGoogle()}
              className="w-full min-h-[48px] py-2.5 px-4 rounded-xl border border-[#DFCBB5] bg-white/90 hover:bg-white active:scale-[0.985] transition text-sm font-semibold text-[#231F1D] shadow-2xs flex items-center justify-center gap-3 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C62828]"
            >
              <GoogleMark />
              <span>Continuar con Google</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
