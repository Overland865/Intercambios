import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Gift, Plus, Sparkles, Trash2, Users } from 'lucide-react';
import { ConfirmDialog, HOLIDAY_CARD_CLASS, Layout } from '../components/Layout';
import { api, formatLocalDateTime, type ActiveEventSummary } from '../lib/supabase';

export function DashboardPage() {
  const [events, setEvents] = useState<ActiveEventSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ActiveEventSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    try {
      await api.deleteEvent(deleteTarget.id);
      setEvents((prev) => prev.filter((ev) => ev.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar el evento.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    let active = true;
    api
      .listMyActiveEvents()
      .then((data) => {
        if (active) setEvents(data ?? []);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Error al cargar eventos.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <Layout title="Mis intercambios">
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-sm text-[#FEF3C7]/90">
            Administra tus sorteos vigentes o entra a ver a quién te tocó regalar.
          </p>
          <Link
            to="/eventos/nuevo"
            className="w-full sm:w-auto shrink-0 min-h-[48px] py-3 px-5 rounded-2xl bg-gradient-to-r from-[#166534] to-[#15803D] hover:from-[#14532D] hover:to-[#166534] active:scale-[0.985] transition text-white text-sm font-semibold flex items-center justify-center gap-2 border border-[#FDE68A]/35 shadow-lg shadow-black/25"
          >
            <Plus className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
            <span>Crear nuevo intercambio</span>
          </Link>
        </div>

        {loading && (
          <div className={`${HOLIDAY_CARD_CLASS} p-6 text-center text-sm text-[#6B5B4B]`}>
            Cargando tus intercambios...
          </div>
        )}

        {error && (
          <div className={`${HOLIDAY_CARD_CLASS} p-4`}>
            <p role="alert" className="text-sm text-[#B91C1C]">
              {error}
            </p>
          </div>
        )}

        {!loading && !error && events.length === 0 && (
          <div className={`${HOLIDAY_CARD_CLASS} max-w-md mx-auto p-7 text-center space-y-3`}>
            <div className="mx-auto w-12 h-12 rounded-2xl bg-[#15803D]/12 border border-[#15803D]/25 flex items-center justify-center">
              <Gift className="w-6 h-6 text-[#15803D]" aria-hidden="true" />
            </div>
            <p className="font-display text-lg font-bold text-[#231F1D]">
              Aún no tienes intercambios activos
            </p>
            <p className="text-xs text-[#6B5B4B] leading-relaxed">
              Crea uno nuevo para sortear nombres con tu grupo o abre el enlace que te enviaron por
              WhatsApp.
            </p>
          </div>
        )}

        {events.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {events.map((ev) => (
              <div
                key={ev.id}
                className={`${HOLIDAY_CARD_CLASS} flex flex-col overflow-hidden hover:-translate-y-0.5 transition`}
              >
                {/* Listón superior delgado */}
                <div className="h-1.5 flex" aria-hidden="true">
                  <span className="flex-1 bg-[#15803D]" />
                  <span className="w-12 bg-[#F59E0B]" />
                  <span className="flex-1 bg-[#C62828]" />
                </div>

                <div className="flex-1 flex flex-col justify-between p-4 sm:p-5 space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="font-display text-lg font-bold text-[#231F1D] break-words">
                          {ev.title}
                        </h2>
                        <p className="text-xs font-medium text-[#7A6A58] mt-0.5">
                          Presupuesto: <span className="text-[#231F1D]">{ev.budget}</span>
                        </p>
                      </div>
                      <div className="flex gap-1.5 flex-wrap justify-end shrink-0">
                        {ev.is_creator && (
                          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]/30">
                            Organizador
                          </span>
                        )}
                        {ev.is_participant && (
                          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#166534] border border-[#15803D]/25">
                            Participante
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6B5B4B]">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#C62828] shrink-0" aria-hidden="true" />
                        Vence: {formatLocalDateTime(ev.expires_at)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-[#15803D] shrink-0" aria-hidden="true" />
                        {ev.accepted_count}/{ev.total_count} aceptados
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    {ev.is_creator && (
                      <Link
                        to={`/eventos/${ev.id}/admin`}
                        className="flex-1 min-h-[42px] flex items-center justify-center py-2 px-3 rounded-xl bg-[#231F1D] hover:bg-[#3A3330] text-white text-xs font-semibold transition"
                      >
                        Administrar enlaces
                      </Link>
                    )}
                    {ev.is_participant && (
                      <Link
                        to={`/eventos/${ev.id}/participar`}
                        className="flex-1 min-h-[42px] flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-gradient-to-r from-[#166534] to-[#15803D] hover:from-[#14532D] hover:to-[#166534] text-white text-xs font-semibold transition"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#FDE68A] shrink-0" aria-hidden="true" />
                        <span>{ev.has_submitted_wishlist ? 'Ver mi sorteo' : 'Ver sorteo y pedir'}</span>
                      </Link>
                    )}
                    {ev.is_creator && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(ev)}
                        aria-label={`Eliminar evento ${ev.title}`}
                        className="min-h-[42px] px-3 py-2 rounded-xl bg-[#FEE2E2] hover:bg-[#FECACA] text-[#B91C1C] text-xs font-semibold inline-flex items-center justify-center gap-1 transition"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                        <span className="sm:hidden">Eliminar</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="¿Eliminar este intercambio?"
        description={`Se borrará "${deleteTarget?.title}" junto con todos sus participantes, enlaces y listas de deseos. Esta acción no se puede deshacer.`}
        confirmLabel="Sí, eliminar evento"
        danger
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </Layout>
  );
}
