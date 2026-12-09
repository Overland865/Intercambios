import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EyeOff, Lock, Snowflake, Sparkles } from 'lucide-react';
import { ConfirmDialog, HOLIDAY_CARD_CLASS, Layout } from '../components/Layout';
import { api, formatLocalDateTime, type MyParticipation } from '../lib/supabase';

const BURST_SPARKLES = [
  { tx: '-64px', ty: '-54px' },
  { tx: '-32px', ty: '-78px' },
  { tx: '0px', ty: '-88px' },
  { tx: '34px', ty: '-76px' },
  { tx: '66px', ty: '-52px' },
  { tx: '-54px', ty: '-18px' },
  { tx: '56px', ty: '-18px' },
];

export function ParticipantEventPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const [data, setData] = useState<MyParticipation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [revealed, setRevealed] = useState(false);
  const [opening, setOpening] = useState(false);
  const [wishlistDraft, setWishlistDraft] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleOpenGift = () => {
    if (opening || revealed) return;
    setOpening(true);
    window.setTimeout(() => {
      setOpening(false);
      setRevealed(true);
    }, 540);
  };

  const loadParticipation = useCallback(async () => {
    if (!eventId) return;
    try {
      const res = await api.getMyParticipation(eventId);
      setData(res);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar tu participación.');
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    void loadParticipation();
  }, [loadParticipation]);

  const handleConfirmWishlist = async () => {
    if (!eventId) return;
    setSaving(true);
    setSaveError(null);
    try {
      await api.submitWishlist(eventId, wishlistDraft.trim());
      setConfirmOpen(false);
      await loadParticipation();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'No se pudo guardar tu lista de deseos.');
      setConfirmOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout title={data?.title ?? 'Mi intercambio'}>
      {loading && (
        <div className={`${HOLIDAY_CARD_CLASS} p-6 text-center text-sm text-[#6B5B4B]`}>
          Cargando...
        </div>
      )}

      {error && (
        <div className={`${HOLIDAY_CARD_CLASS} p-5 space-y-3`}>
          <p role="alert" className="text-sm text-[#B91C1C]">
            {error}
          </p>
          <Link to="/" className="inline-block text-sm font-semibold text-[#15803D] hover:underline">
            Volver a mis intercambios
          </Link>
        </div>
      )}

      {data && (
        <div className="space-y-5">
          {!revealed ? (
            /* Primer plano centrado en medio de la pantalla con animación de caja de regalo */
            <div className="min-h-[65vh] flex items-center justify-center">
              <div
                className={`${HOLIDAY_CARD_CLASS} w-full max-w-md mx-auto p-6 sm:p-8 space-y-6 text-center animate-enter`}
              >
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#15803D]">
                    Tu papelito está listo
                  </p>
                  <h2 className="font-display text-2xl font-bold text-[#231F1D]">
                    ¿Listo para descubrir a quién te tocó?
                  </h2>
                  <p className="text-xs text-[#6B5B4B]">
                    Toca el regalo para abrirlo y ver tu asignación.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={opening}
                  onClick={handleOpenGift}
                  aria-label="Toca para revelar a quién te tocó"
                  className="group relative mx-auto flex flex-col items-center justify-center pt-8 pb-4 px-6 w-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]"
                >
                  {/* Destellos dorados al abrir */}
                  {opening && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2"
                    >
                      {BURST_SPARKLES.map((s, idx) => (
                        <Sparkles
                          key={idx}
                          className="sparkle-particle absolute w-5 h-5 text-[#F59E0B]"
                          style={{ '--tx': s.tx, '--ty': s.ty } as CSSProperties}
                        />
                      ))}
                    </span>
                  )}

                  {/* Tapa de la caja con moño */}
                  <div
                    className={`relative z-20 w-44 transition-transform duration-300 group-hover:-translate-y-1.5 ${
                      opening ? 'gift-lid-opening' : ''
                    }`}
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 120 48"
                      className="mx-auto -mb-2 w-24 h-11 drop-shadow-sm"
                      fill="none"
                    >
                      <path
                        d="M60 40C48 16 18 8 14 24C10 38 34 46 60 40Z"
                        fill="#DC2626"
                        stroke="#FDE68A"
                        strokeWidth="2.5"
                      />
                      <path
                        d="M60 40C72 16 102 8 106 24C110 38 86 46 60 40Z"
                        fill="#DC2626"
                        stroke="#FDE68A"
                        strokeWidth="2.5"
                      />
                      <rect
                        x="51"
                        y="30"
                        width="18"
                        height="14"
                        rx="5"
                        fill="#F59E0B"
                        stroke="#FEF3C7"
                        strokeWidth="2"
                      />
                    </svg>
                    <div className="relative h-9 rounded-xl bg-gradient-to-b from-[#166534] to-[#14532D] border-2 border-[#F59E0B]/70 shadow-md overflow-hidden">
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-8 bg-gradient-to-r from-[#991B1B] via-[#DC2626] to-[#991B1B] border-x border-[#FDE68A]/80"
                      />
                    </div>
                  </div>

                  {/* Cuerpo de la caja */}
                  <div
                    className={`relative z-10 -mt-1 w-40 h-28 rounded-b-2xl border-2 border-t-0 border-[#F59E0B]/65 shadow-xl overflow-hidden transition-transform duration-300 group-hover:scale-[1.02] group-active:scale-95 ${
                      opening ? 'gift-body-opening' : ''
                    }`}
                    style={{
                      backgroundColor: '#14532D',
                      backgroundImage:
                        'repeating-linear-gradient(135deg, rgba(255,255,255,0.07) 0px, rgba(255,255,255,0.07) 10px, transparent 10px, transparent 22px)',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-8 bg-gradient-to-r from-[#991B1B] via-[#DC2626] to-[#991B1B] border-x border-[#FDE68A]/80"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-6 bg-gradient-to-b from-[#DC2626] via-[#B91C1C] to-[#991B1B] border-y border-[#FDE68A]/80"
                    />
                  </div>

                  <span className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#166534] to-[#15803D] group-hover:from-[#14532D] group-hover:to-[#166534] text-white text-sm font-semibold px-5 py-2.5 shadow-md transition">
                    <Sparkles className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
                    <span>{opening ? 'Abriendo regalo...' : 'Toca para revelar a quién te tocó'}</span>
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-5 gift-reveal-in">
              {/* Tarjeta protagónica grande: nombre de la persona asignada + lo que pidió debajo */}
              <div className={`${HOLIDAY_CARD_CLASS} overflow-hidden`}>
                <div className="h-2 flex" aria-hidden="true">
                  <span className="flex-1 bg-[#15803D]" />
                  <span className="w-20 bg-[#F59E0B]" />
                  <span className="flex-1 bg-[#C62828]" />
                </div>

                <div className="p-6 sm:p-8 space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#15803D]">
                      <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" aria-hidden="true" />
                      Te tocó regalarle a
                    </span>
                    <button
                      type="button"
                      onClick={() => setRevealed(false)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D] hover:underline"
                    >
                      <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ocultar</span>
                    </button>
                  </div>

                  {/* Zona ampliada del nombre con decoración navideña */}
                  <div
                    className="relative overflow-hidden rounded-2xl border-2 border-[#F59E0B]/75 ring-4 ring-[#F59E0B]/15 py-9 px-6 text-center shadow-lg"
                    style={{
                      backgroundColor: '#14532D',
                      backgroundImage:
                        'repeating-linear-gradient(135deg, rgba(255,255,255,0.05) 0px, rgba(255,255,255,0.05) 12px, transparent 12px, transparent 26px), radial-gradient(circle at 50% 0%, rgba(245,158,11,0.22), transparent 60%), linear-gradient(160deg, #166534 0%, #14532D 55%, #0D3B22 100%)',
                    }}
                  >
                    {/* Marco interior punteado dorado */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-2.5 rounded-xl border border-dashed border-[#FDE68A]/40"
                    />

                    {/* Adornos de copos y muérdago en esquinas */}
                    <Snowflake
                      aria-hidden="true"
                      className="pointer-events-none absolute top-4 left-4 w-5 h-5 text-[#FDE68A]/55"
                    />
                    <Snowflake
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-4 right-4 w-5 h-5 text-[#FDE68A]/55"
                    />

                    {/* Ramita de muérdago con bayas rojas arriba a la derecha */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 48 48"
                      className="pointer-events-none absolute top-3 right-3.5 w-9 h-9"
                      fill="none"
                    >
                      <path
                        d="M24 22C18 12 8 10 6 18C12 22 18 24 24 22Z"
                        fill="#22C55E"
                        opacity="0.85"
                      />
                      <path
                        d="M24 22C30 12 40 10 42 18C36 22 30 24 24 22Z"
                        fill="#15803D"
                        stroke="#86EFAC"
                        strokeWidth="0.8"
                      />
                      <circle cx="24" cy="24" r="3.2" fill="#EF4444" />
                      <circle cx="20" cy="27" r="2.8" fill="#DC2626" />
                      <circle cx="28" cy="27" r="2.8" fill="#DC2626" />
                    </svg>

                    {/* Ramita de muérdago abajo a la izquierda */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 48 48"
                      className="pointer-events-none absolute bottom-3 left-3.5 w-9 h-9 rotate-180"
                      fill="none"
                    >
                      <path
                        d="M24 22C18 12 8 10 6 18C12 22 18 24 24 22Z"
                        fill="#22C55E"
                        opacity="0.85"
                      />
                      <path
                        d="M24 22C30 12 40 10 42 18C36 22 30 24 24 22Z"
                        fill="#15803D"
                        stroke="#86EFAC"
                        strokeWidth="0.8"
                      />
                      <circle cx="24" cy="24" r="3.2" fill="#EF4444" />
                      <circle cx="20" cy="27" r="2.8" fill="#DC2626" />
                      <circle cx="28" cy="27" r="2.8" fill="#DC2626" />
                    </svg>

                    <div className="relative z-10 space-y-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C62828] border border-[#FDE68A]/70 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#FEF3C7] shadow-xs">
                        <Sparkles className="w-3 h-3 text-[#FDE68A]" aria-hidden="true" />
                        Tu amigo secreto es
                      </span>
                      <p className="font-display text-4xl sm:text-5xl font-bold text-[#FFFDF8] tracking-tight break-words drop-shadow-sm pt-1">
                        {data.assigned_name}
                      </p>
                    </div>
                  </div>

                  {/* Descripción de lo que pidió esa persona (por debajo del nombre) */}
                  <div className="rounded-2xl bg-white/80 border border-[#DFCBB5] p-4 sm:p-5 space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#166534]">
                      Lo que pidió {data.assigned_name}:
                    </p>
                    {data.assigned_wishlist ? (
                      <p className="text-sm sm:text-base text-[#231F1D] whitespace-pre-wrap leading-relaxed">
                        {data.assigned_wishlist}
                      </p>
                    ) : (
                      <p className="text-sm text-[#6B5B4B]">
                        Aún no ha registrado su lista de deseos. Vuelve a entrar más tarde para
                        consultarla.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Debajo del nombre: detalles del evento + zona para tu descripción */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                <div className={`${HOLIDAY_CARD_CLASS} md:col-span-5 p-5 space-y-3`}>
                  <h2 className="font-display text-base font-bold text-[#231F1D]">
                    Detalles del evento
                  </h2>
                  <div className="space-y-2 text-sm text-[#5E5246]">
                    <p>
                      <span className="font-semibold text-[#231F1D]">Participas como:</span>{' '}
                      {data.my_name}
                    </p>
                    <p>
                      <span className="font-semibold text-[#231F1D]">Presupuesto:</span>{' '}
                      {data.budget}
                    </p>
                    <p>
                      <span className="font-semibold text-[#231F1D]">Vigente hasta:</span>{' '}
                      {formatLocalDateTime(data.expires_at)}
                    </p>
                  </div>
                </div>

                <div className={`${HOLIDAY_CARD_CLASS} md:col-span-7 p-5 space-y-3`}>
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-bold text-[#231F1D]">
                      Tu lista de deseos
                    </h2>
                    {data.my_wishlist_submitted_at && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#7A6A58] bg-[#EFE4D5] px-2.5 py-0.5 rounded-full">
                        <Lock className="w-3 h-3" aria-hidden="true" />
                        Bloqueada
                      </span>
                    )}
                  </div>

                  {data.my_wishlist_submitted_at ? (
                    <div className="rounded-2xl bg-[#EFE4D5]/70 border border-[#DFCBB5] p-4">
                      <p className="text-sm text-[#231F1D] whitespace-pre-wrap leading-relaxed">
                        {data.my_wishlist}
                      </p>
                      <p className="text-xs text-[#7A6A58] mt-2">
                        Guardada el {formatLocalDateTime(data.my_wishlist_submitted_at)}. Ya no se
                        puede modificar.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-xs text-[#5E5246] leading-relaxed">
                        Escribe qué te gustaría recibir (tallas, colores o ideas). Solo podrás
                        guardarla <strong className="text-[#231F1D]">una vez</strong>.
                      </p>
                      <textarea
                        rows={4}
                        maxLength={500}
                        aria-label="Descripción de lo que quieres de regalo"
                        value={wishlistDraft}
                        onChange={(e) => setWishlistDraft(e.target.value)}
                        placeholder="Ej. Sudadera negra talla M, audífonos o taza térmica..."
                        className="w-full rounded-xl border border-[#DFCBB5] bg-white/85 px-3.5 py-2.5 text-sm text-[#231F1D] placeholder:text-[#A39383] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/30 focus:border-[#15803D]"
                      />
                      {saveError && (
                        <p role="alert" className="text-xs text-[#B91C1C]">
                          {saveError}
                        </p>
                      )}
                      <button
                        type="button"
                        disabled={saving || !wishlistDraft.trim()}
                        onClick={() => setConfirmOpen(true)}
                        className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#166534] to-[#15803D] hover:from-[#14532D] hover:to-[#166534] active:scale-[0.985] transition text-white text-sm font-semibold shadow-sm disabled:opacity-50"
                      >
                        Guardar lista de deseos
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="¿Guardar tu lista de deseos?"
        description="Una vez que la guardes quedará bloqueada permanentemente para que quien te regala pueda comprar con seguridad."
        confirmLabel="Sí, guardar definitivamente"
        loading={saving}
        onConfirm={() => void handleConfirmWishlist()}
        onCancel={() => setConfirmOpen(false)}
      />
    </Layout>
  );
}
