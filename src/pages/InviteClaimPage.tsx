import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { HOLIDAY_CARD_CLASS, Layout } from '../components/Layout';
import { api, formatLocalDateTime, type InvitePreview } from '../lib/supabase';

export function InviteClaimPage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();

  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    api
      .getInvitePreview(token)
      .then((data) => {
        if (!active) return;
        if (data.is_claimed_by_me) {
          navigate(`/eventos/${data.event_id}/participar`, { replace: true });
          return;
        }
        setPreview(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Enlace no válido.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, navigate]);

  const handleClaim = async () => {
    if (!token) return;
    setClaiming(true);
    setError(null);
    try {
      const eventId = await api.claimInvite(token);
      navigate(`/eventos/${eventId}/participar`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo aceptar la invitación.');
      setClaiming(false);
    }
  };

  return (
    <Layout title="Invitación al intercambio" narrow>
      {loading && (
        <div className={`${HOLIDAY_CARD_CLASS} p-6 text-center text-sm text-[#6B5B4B]`}>
          Verificando enlace...
        </div>
      )}

      {error && (
        <div className={`${HOLIDAY_CARD_CLASS} p-5 space-y-3`}>
          <p role="alert" className="text-sm text-[#B91C1C]">
            {error}
          </p>
          <Link to="/" className="inline-block text-sm font-semibold text-[#15803D] hover:underline">
            Ir a mis intercambios
          </Link>
        </div>
      )}

      {preview && !error && (
        <div className={`${HOLIDAY_CARD_CLASS} overflow-hidden`}>
          {/* Banda superior estilo envoltura de regalo */}
          <div
            className="relative px-6 py-6 text-white text-center overflow-hidden"
            style={{
              backgroundColor: '#14532D',
              backgroundImage:
                'repeating-linear-gradient(135deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 10px, transparent 10px, transparent 22px), linear-gradient(160deg, #166534 0%, #14532D 55%, #0D3B22 100%)',
            }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-2.5 bg-gradient-to-b from-[#DC2626] to-[#991B1B] border-t border-[#F59E0B]/80"
            />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-[#F59E0B]/40 px-3 py-1 text-xs font-medium text-[#FEF3C7] mb-2">
              <Sparkles className="w-3.5 h-3.5 text-[#FDE68A]" aria-hidden="true" />
              Invitación especial para
            </span>
            <h2 className="font-display text-2xl font-bold">{preview.display_name}</h2>
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            <div className="rounded-2xl bg-[#EFE4D5]/70 border border-[#DFCBB5] p-4 text-sm space-y-1.5 text-[#5E5246]">
              <p>
                <span className="font-semibold text-[#231F1D]">Evento:</span> {preview.event_title}
              </p>
              <p>
                <span className="font-semibold text-[#231F1D]">Presupuesto:</span> {preview.budget}
              </p>
              <p>
                <span className="font-semibold text-[#231F1D]">Vigente hasta:</span>{' '}
                {formatLocalDateTime(preview.expires_at)}
              </p>
            </div>

            {preview.is_claimed_by_other ? (
              <p
                role="alert"
                className="text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3"
              >
                Esta invitación ya fue aceptada por otra cuenta.
              </p>
            ) : preview.already_in_event ? (
              <div className="space-y-3">
                <p
                  role="alert"
                  className="text-sm text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-3"
                >
                  Tu cuenta ya ocupa otro lugar en este intercambio.
                </p>
                <Link
                  to={`/eventos/${preview.event_id}/participar`}
                  className="block w-full min-h-[46px] text-center py-3 px-4 rounded-xl bg-gradient-to-r from-[#166534] to-[#15803D] text-white text-sm font-semibold"
                >
                  Ir a mi lugar en este intercambio
                </Link>
              </div>
            ) : (
              <button
                type="button"
                disabled={claiming}
                onClick={() => void handleClaim()}
                className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-gradient-to-r from-[#166534] to-[#15803D] hover:from-[#14532D] hover:to-[#166534] active:scale-[0.985] transition text-white text-sm font-semibold shadow-md disabled:opacity-50"
              >
                {claiming ? 'Aceptando...' : 'Aceptar invitación'}
              </button>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}
