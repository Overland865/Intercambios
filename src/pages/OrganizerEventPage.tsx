import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  Pencil,
  RefreshCw,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog, HOLIDAY_CARD_CLASS, Layout } from '../components/Layout';
import {
  api,
  buildInviteUrl,
  buildWhatsAppUrl,
  formatLocalDateTime,
  type OrganizerEventDetail,
  type OrganizerParticipant,
} from '../lib/supabase';

function ParticipantStatusBadge({ p }: { p: OrganizerParticipant }) {
  if (p.status === 'pendiente') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]/35">
        <Clock className="w-3 h-3" aria-hidden="true" />
        Sin abrir
      </span>
    );
  }
  if (!p.has_wishlist) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#E0F2FE] text-[#075985] border border-[#38BDF8]/40">
        <Eye className="w-3 h-3" aria-hidden="true" />
        Enlace abierto
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#166534] border border-[#15803D]/30">
      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
      Lista guardada
    </span>
  );
}

export function OrganizerEventPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();
  const [event, setEvent] = useState<OrganizerEventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sharedIds, setSharedIds] = useState<Record<string, boolean>>({});
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingEvent, setDeletingEvent] = useState(false);

  const [actionTarget, setActionTarget] = useState<{
    mode: 'rename' | 'replace';
    participant: OrganizerParticipant;
  } | null>(null);
  const [newName, setNewName] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmReplaceOpen, setConfirmReplaceOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadEvent = useCallback(async () => {
    if (!eventId) return;
    try {
      const data = await api.getOrganizerEventDetail(eventId);
      setEvent(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar el evento.');
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    void loadEvent();
  }, [loadEvent]);

  const handleCopy = async (p: OrganizerParticipant) => {
    const url = buildInviteUrl(p.invite_token);
    await navigator.clipboard.writeText(url);
    setCopiedId(p.id);
    setSharedIds((prev) => ({ ...prev, [p.id]: true }));
    setTimeout(() => setCopiedId((cur) => (cur === p.id ? null : cur)), 2000);
  };

  const openAction = (mode: 'rename' | 'replace', participant: OrganizerParticipant) => {
    setActionTarget({ mode, participant });
    setNewName(mode === 'rename' ? participant.display_name : '');
    setActionError(null);
  };

  const executeAction = async () => {
    if (!actionTarget) return;
    const clean = newName.trim();
    if (!clean) {
      setActionError('Escribe un nombre válido.');
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      if (actionTarget.mode === 'rename') {
        await api.renameParticipant(actionTarget.participant.id, clean);
      } else {
        await api.replaceParticipant(actionTarget.participant.id, clean);
      }
      setActionTarget(null);
      setConfirmReplaceOpen(false);
      await loadEvent();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'No se pudo actualizar.');
    } finally {
      setBusy(false);
    }
  };

  const openedCount = event?.participants.filter((p) => p.status === 'aceptado').length ?? 0;
  const wishlistCount = event?.participants.filter((p) => p.has_wishlist).length ?? 0;
  const totalCount = event?.participants.length ?? 0;
  const progressPct = totalCount > 0 ? Math.round((wishlistCount / totalCount) * 100) : 0;

  return (
    <Layout title={event?.title ?? 'Administrar intercambio'}>
      {loading && (
        <div className={`${HOLIDAY_CARD_CLASS} p-6 text-center text-sm text-[#6B5B4B]`}>
          Cargando evento...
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

      {event && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Columna izquierda: resumen del evento */}
          <div
            className={`${HOLIDAY_CARD_CLASS} lg:col-span-4 lg:sticky lg:top-22 overflow-hidden`}
          >
            <div className="h-1.5 flex" aria-hidden="true">
              <span className="flex-1 bg-[#15803D]" />
              <span className="w-12 bg-[#F59E0B]" />
              <span className="flex-1 bg-[#C62828]" />
            </div>

            <div className="p-5 space-y-4">
              <div className="space-y-1.5 text-sm text-[#5E5246]">
                <p>
                  <span className="font-semibold text-[#231F1D]">Presupuesto:</span> {event.budget}
                </p>
                <p>
                  <span className="font-semibold text-[#231F1D]">Vigente hasta:</span>{' '}
                  {formatLocalDateTime(event.expires_at)}
                </p>
              </div>

              {/* Resumen rápido de avance */}
              <div className="rounded-2xl bg-[#EFE4D5]/75 border border-[#DFCBB5] p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-[#4A3F35]">
                  <span>Avance del grupo</span>
                  <span>
                    {wishlistCount}/{totalCount} listas
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/90 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#166534] to-[#22C55E] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#7A6A58]">
                  {openedCount} de {totalCount} abrieron su enlace · {wishlistCount} guardaron su
                  lista
                </p>
              </div>

              <div className="space-y-2 pt-1">
                {event.creator_participates && (
                  <Link
                    to={`/eventos/${event.id}/participar`}
                    className="min-h-[46px] flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#166534] to-[#15803D] hover:from-[#14532D] hover:to-[#166534] text-white text-sm font-semibold transition shadow-sm text-center"
                  >
                    <Sparkles className="w-4 h-4 text-[#FDE68A] shrink-0" aria-hidden="true" />
                    <span>Ver a quién me tocó y mi lista</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="min-h-[42px] w-full py-2 px-4 rounded-xl bg-[#FEE2E2] hover:bg-[#FECACA] text-[#B91C1C] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Eliminar evento</span>
                </button>
              </div>
            </div>
          </div>

          {/* Columna derecha: lista unificada de participantes en una sola tarjeta */}
          <div className={`${HOLIDAY_CARD_CLASS} lg:col-span-8 overflow-hidden`}>
            <div className="h-1.5 flex" aria-hidden="true">
              <span className="flex-1 bg-[#15803D]" />
              <span className="w-16 bg-[#F59E0B]" />
              <span className="flex-1 bg-[#C62828]" />
            </div>

            <div className="px-5 py-4 border-b border-[#E8DAC8] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-[#231F1D]">
                  Participantes ({totalCount})
                </h2>
                <p className="text-xs text-[#7A6A58]">
                  Comparte cada enlace único y revisa quién ya abrió o guardó su lista.
                </p>
              </div>
            </div>

            <ul className="divide-y divide-[#EADCCB]">
              {event.participants.map((p) => (
                <li
                  key={p.id}
                  className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-white/45 transition-colors"
                >
                  {/* Avatar + Nombre + Estado (3 estados) */}
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-10 h-10 rounded-full text-white text-sm font-bold flex items-center justify-center shrink-0 shadow-2xs ${
                        p.is_creator_slot ? 'bg-[#14532D]' : 'bg-[#C62828]'
                      }`}
                    >
                      {p.display_name.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="font-display text-base font-bold text-[#231F1D] truncate">
                          {p.display_name}
                        </p>
                        {p.is_creator_slot && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#F59E0B] text-white">
                            Tú
                          </span>
                        )}
                      </div>
                      <ParticipantStatusBadge p={p} />
                    </div>
                  </div>

                  {/* Acciones compactas y alineadas */}
                  {!p.is_creator_slot ? (
                    <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap shrink-0">
                      <a
                        href={buildWhatsAppUrl({
                          participantName: p.display_name,
                          eventTitle: event.title,
                          token: p.invite_token,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setSharedIds((prev) => ({ ...prev, [p.id]: true }))}
                        className="flex-1 sm:flex-none min-h-[38px] py-1.5 px-3 rounded-xl bg-gradient-to-r from-[#166534] to-[#15803D] hover:from-[#14532D] hover:to-[#166534] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
                      >
                        <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{sharedIds[p.id] ? 'Reenviar' : 'WhatsApp'}</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => void handleCopy(p)}
                        title="Copiar enlace"
                        aria-label={`Copiar enlace de ${p.display_name}`}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#DFCBB5] bg-white/90 hover:bg-white text-[#231F1D] text-xs font-semibold inline-flex items-center gap-1 transition"
                      >
                        {copiedId === p.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span className="hidden md:inline">Copiar</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => openAction('rename', p)}
                        title="Renombrar participante"
                        aria-label={`Renombrar a ${p.display_name}`}
                        className="w-9 h-9 rounded-xl bg-[#EFE4D5] hover:bg-[#E4D5C3] text-[#4A3F35] inline-flex items-center justify-center transition"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => openAction('replace', p)}
                        title="Reemplazar participante"
                        aria-label={`Reemplazar a ${p.display_name}`}
                        className="w-9 h-9 rounded-xl bg-[#FEE2E2] hover:bg-[#FECACA] text-[#B91C1C] inline-flex items-center justify-center transition"
                      >
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openAction('rename', p)}
                      className="self-start sm:self-center min-h-[38px] py-1.5 px-3 rounded-xl bg-[#EFE4D5] hover:bg-[#E4D5C3] text-[#4A3F35] text-xs font-semibold inline-flex items-center gap-1.5 transition shrink-0"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Corregir nombre</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {actionTarget &&
        !confirmReplaceOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/10 backdrop-blur-md p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className={`w-full max-w-sm p-5 space-y-4 ${HOLIDAY_CARD_CLASS}`}>
              <h2 className="font-display text-lg font-bold text-[#231F1D]">
                {actionTarget.mode === 'rename'
                  ? `Renombrar a ${actionTarget.participant.display_name}`
                  : `Reemplazar a ${actionTarget.participant.display_name}`}
              </h2>
              <p className="text-xs text-[#5E5246] leading-relaxed">
                {actionTarget.mode === 'rename'
                  ? 'Conserva su cuenta y lista de deseos, pero genera un enlace nuevo e invalida el anterior.'
                  : 'Borra la cuenta vinculada y la lista de deseos de la persona anterior, regresa el lugar a sin abrir y genera un enlace nuevo.'}
              </p>
              <input
                type="text"
                maxLength={60}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nuevo nombre"
                className="w-full min-h-[44px] rounded-xl border border-[#DFCBB5] bg-white px-3.5 py-2 text-sm text-[#231F1D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/30 focus:border-[#15803D]"
              />
              {actionError && (
                <p role="alert" className="text-xs text-[#B91C1C]">
                  {actionError}
                </p>
              )}
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setActionTarget(null)}
                  className="min-h-[42px] px-4 py-2 text-sm font-semibold text-[#5E5246] bg-[#EFE4D5] hover:bg-[#E4D5C3] rounded-xl transition"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (!newName.trim()) {
                      setActionError('Escribe un nombre válido.');
                      return;
                    }
                    if (actionTarget.mode === 'replace') {
                      setConfirmReplaceOpen(true);
                    } else {
                      void executeAction();
                    }
                  }}
                  className={`min-h-[42px] px-4 py-2 text-sm font-semibold text-white rounded-xl transition ${
                    actionTarget.mode === 'replace'
                      ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                      : 'bg-gradient-to-r from-[#166534] to-[#15803D] hover:from-[#14532D] hover:to-[#166534]'
                  }`}
                >
                  {busy ? 'Guardando...' : actionTarget.mode === 'rename' ? 'Guardar' : 'Continuar'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      <ConfirmDialog
        open={confirmReplaceOpen && Boolean(actionTarget)}
        title="¿Confirmar reemplazo de participante?"
        description={`Se borrarán todos los datos de "${actionTarget?.participant.display_name}" (cuenta vinculada y lista de deseos) y se creará un enlace nuevo para "${newName.trim()}".`}
        confirmLabel="Sí, reemplazar"
        danger
        loading={busy}
        onConfirm={() => void executeAction()}
        onCancel={() => setConfirmReplaceOpen(false)}
      />

      <ConfirmDialog
        open={confirmDeleteOpen && Boolean(event)}
        title="¿Eliminar este intercambio?"
        description={`Se borrará "${event?.title}" junto con todos sus participantes, enlaces y listas de deseos. Esta acción no se puede deshacer.`}
        confirmLabel="Sí, eliminar evento"
        danger
        loading={deletingEvent}
        onConfirm={async () => {
          if (!eventId) return;
          setDeletingEvent(true);
          try {
            await api.deleteEvent(eventId);
            navigate('/', { replace: true });
          } catch (err) {
            setError(err instanceof Error ? err.message : 'No se pudo eliminar el evento.');
            setConfirmDeleteOpen(false);
          } finally {
            setDeletingEvent(false);
          }
        }}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </Layout>
  );
}
