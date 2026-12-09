import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Gift,
  Pencil,
  Plus,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { HOLIDAY_CARD_CLASS, Layout } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { api, formatLocalDateTime } from '../lib/supabase';

const STEP_LABELS = ['Nombre', 'Participantes', 'Detalles', 'Confirmar'] as const;

function parseBulkNames(raw: string): string[] {
  return raw
    .split(/[\n,;]+/)
    .map((line) => line.replace(/^\s*(?:[-•*]+|\d+[.)])\s*/, '').trim())
    .filter(Boolean);
}

export function CreateEventPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const defaultUserName =
    ((user?.user_metadata?.full_name as string | undefined) ||
      (user?.user_metadata?.name as string | undefined) ||
      '').trim();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [title, setTitle] = useState('');
  const [creatorParticipates, setCreatorParticipates] = useState(true);
  const [creatorName, setCreatorName] = useState(defaultUserName);
  const [editingCreatorName, setEditingCreatorName] = useState(!defaultUserName);

  const [singleName, setSingleName] = useState('');
  const [participants, setParticipants] = useState<string[]>([]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');

  const [budget, setBudget] = useState('');
  const [expiresAtLocal, setExpiresAtLocal] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const cleanCreatorName = creatorName.trim();
  const totalParticipants = (creatorParticipates && cleanCreatorName ? 1 : 0) + participants.length;
  const canContinueStep2 =
    totalParticipants >= 3 && (!creatorParticipates || Boolean(cleanCreatorName));

  const hasNameConflict = (candidate: string, list: string[]) => {
    const lower = candidate.toLowerCase();
    if (creatorParticipates && cleanCreatorName.toLowerCase() === lower) return true;
    return list.some((n) => n.toLowerCase() === lower);
  };

  const handleAddSingle = () => {
    setError(null);
    const clean = singleName.trim();
    if (!clean) return;
    if (clean.length > 60) {
      setError('El nombre no puede pasar de 60 caracteres.');
      return;
    }
    if (hasNameConflict(clean, participants)) {
      setError(`"${clean}" ya está en la lista de participantes.`);
      return;
    }
    setParticipants((prev) => [...prev, clean]);
    setSingleName('');
  };

  const handleSingleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddSingle();
    }
  };

  const handleAddBulk = () => {
    setError(null);
    const parsed = parseBulkNames(bulkText);
    if (parsed.length === 0) {
      setError('Pega al menos un nombre para agregar.');
      return;
    }

    const next = [...participants];
    let skipped = 0;

    for (const candidate of parsed) {
      const clipped = candidate.slice(0, 60);
      if (hasNameConflict(clipped, next)) {
        skipped += 1;
        continue;
      }
      next.push(clipped);
    }

    setParticipants(next);
    setBulkText('');
    setBulkOpen(false);
    if (skipped > 0) {
      setError(`Se omitieron ${skipped} nombre(s) repetido(s).`);
    }
  };

  const removeParticipant = (index: number) => {
    setError(null);
    setParticipants((prev) => prev.filter((_, i) => i !== index));
  };

  const validateStep1 = () => {
    if (!title.trim()) {
      setError('Escribe un nombre para el evento.');
      return false;
    }
    return true;
  };

  const validateStep2 = () => {
    if (creatorParticipates && !cleanCreatorName) {
      setError('Escribe tu nombre si vas a participar en el sorteo.');
      setEditingCreatorName(true);
      return false;
    }
    const allNames = creatorParticipates ? [cleanCreatorName, ...participants] : participants;
    if (allNames.length < 3) {
      setError('Se necesitan al menos 3 participantes en total para hacer el sorteo.');
      return false;
    }
    const normalized = allNames.map((n) => n.toLowerCase());
    if (new Set(normalized).size !== normalized.length) {
      setError('Hay nombres repetidos. Cada participante debe tener un nombre distinto.');
      return false;
    }
    return true;
  };

  const validateStep3 = () => {
    if (!budget.trim()) {
      setError('Escribe un presupuesto para el evento.');
      return false;
    }
    const parsedDate = new Date(expiresAtLocal);
    if (!expiresAtLocal || Number.isNaN(parsedDate.getTime()) || parsedDate.getTime() <= Date.now()) {
      setError('La fecha y hora límite debe ser futura.');
      return false;
    }
    return true;
  };

  const goNext = () => {
    setError(null);
    if (step === 1 && validateStep1()) setStep(2);
    else if (step === 2 && validateStep2()) setStep(3);
    else if (step === 3 && validateStep3()) setStep(4);
  };

  const goBack = () => {
    setError(null);
    if (step > 1) setStep((s) => (s - 1) as 1 | 2 | 3 | 4);
  };

  const handleConfirmCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!validateStep1() || !validateStep2() || !validateStep3()) return;

    const parsedDate = new Date(expiresAtLocal);
    setSubmitting(true);
    try {
      const eventId = await api.createEventWithDraw({
        title: title.trim(),
        budget: budget.trim(),
        expiresAt: parsedDate.toISOString(),
        creatorParticipates,
        creatorName: cleanCreatorName,
        participantNames: participants,
      });
      navigate(`/eventos/${eventId}/admin`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el evento.');
      setSubmitting(false);
    }
  };

  return (
    <Layout narrow>
      <div className="space-y-5">
        {/* Barra de progreso de 4 pasos */}
        <div className="space-y-2">
          <div className="grid grid-cols-4 gap-2" aria-label={`Paso ${step} de 4`}>
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  n <= step ? 'bg-[#F59E0B] shadow-xs' : 'bg-white/25'
                }`}
              />
            ))}
          </div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#FDE68A]">
            Paso {step} de 4 · {STEP_LABELS[step - 1]}
          </p>
        </div>

        {/* Alerta flotante arriba del recuadro cuando falta algún campo */}
        {error && (
          <div
            role="alert"
            className="rounded-2xl bg-[#FFFDF8] border border-[#FECACA] border-l-4 border-l-[#C62828] px-4 py-3 text-sm font-medium text-[#991B1B] shadow-lg flex items-center gap-2.5 animate-enter"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-[#C62828]" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* PASO 1: Nombre del evento */}
        {step === 1 && (
          <div className="space-y-4 animate-enter">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                ¿Cómo se llama tu intercambio?
              </h1>
              <p className="text-sm text-[#FEF3C7]/90 mt-1">
                Ponle un nombre para que todos reconozcan el evento al abrir su enlace.
              </p>
            </div>

            <div className={`${HOLIDAY_CARD_CLASS} overflow-hidden`}>
              <div className="h-1.5 flex" aria-hidden="true">
                <span className="flex-1 bg-[#15803D]" />
                <span className="w-16 bg-[#F59E0B]" />
                <span className="flex-1 bg-[#C62828]" />
              </div>

              <div className="p-5 sm:p-6">
                <label
                  htmlFor="event-title"
                  className="block text-xs font-semibold uppercase tracking-wide text-[#6B5B4B] mb-1.5"
                >
                  Nombre del evento
                </label>
                <div className="relative group">
                  <Gift
                    className="w-4 h-4 text-[#9C8B7A] group-focus-within:text-[#15803D] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="event-title"
                    type="text"
                    maxLength={80}
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (error) setError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        goNext();
                      }
                    }}
                    placeholder="Ej. Navidad Familia 2026"
                    className="w-full min-h-[48px] rounded-xl border border-[#DFCBB5] bg-white/90 pl-10 pr-3.5 py-2.5 text-sm text-[#231F1D] placeholder:text-[#A39383] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/30 focus:border-[#15803D]"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PASO 2: Participación del organizador + Agregar participantes */}
        {step === 2 && (
          <div className="space-y-4 animate-enter">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                ¿Quiénes participan?
              </h1>
              <p className="text-sm text-[#FEF3C7]/90 mt-1">
                Escribe los nombres. Después te damos un enlace único para cada quien.
              </p>
            </div>

            {/* Tarjeta Sí / No organizador */}
            <div className={`${HOLIDAY_CARD_CLASS} p-5 space-y-3.5`}>
              <p className="font-display text-base font-bold text-[#14532D]">
                ¿Tú también vas a participar?
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup">
                <button
                  type="button"
                  role="radio"
                  aria-checked={creatorParticipates}
                  onClick={() => {
                    setCreatorParticipates(true);
                    setError(null);
                  }}
                  className={`min-h-[50px] px-4 py-3 rounded-2xl border-2 text-left flex items-center gap-3 transition ${
                    creatorParticipates
                      ? 'border-[#C62828] bg-[#FFF5F5] text-[#14532D]'
                      : 'border-[#DFCBB5] bg-white/85 text-[#4A3F35] hover:bg-white'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      creatorParticipates ? 'border-[#C62828]' : 'border-[#B8A795]'
                    }`}
                  >
                    {creatorParticipates && (
                      <span className="w-2.5 h-2.5 rounded-full bg-[#C62828]" />
                    )}
                  </span>
                  <span className="text-sm font-semibold">Sí, yo también saco papelito</span>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={!creatorParticipates}
                  onClick={() => {
                    setCreatorParticipates(false);
                    setError(null);
                  }}
                  className={`min-h-[50px] px-4 py-3 rounded-2xl border-2 text-left flex items-center gap-3 transition ${
                    !creatorParticipates
                      ? 'border-[#C62828] bg-[#FFF5F5] text-[#14532D]'
                      : 'border-[#DFCBB5] bg-white/85 text-[#4A3F35] hover:bg-white'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      !creatorParticipates ? 'border-[#C62828]' : 'border-[#B8A795]'
                    }`}
                  >
                    {!creatorParticipates && (
                      <span className="w-2.5 h-2.5 rounded-full bg-[#C62828]" />
                    )}
                  </span>
                  <span className="text-sm font-semibold">No, solo organizo</span>
                </button>
              </div>

              {creatorParticipates && (
                <div className="pt-1">
                  {editingCreatorName || !cleanCreatorName ? (
                    <div className="flex gap-2">
                      <input
                        id="creator-name"
                        type="text"
                        maxLength={60}
                        aria-label="Tu nombre en el sorteo"
                        value={creatorName}
                        onChange={(e) => setCreatorName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && creatorName.trim()) {
                            e.preventDefault();
                            setEditingCreatorName(false);
                          }
                        }}
                        placeholder="Escribe tu nombre (ej. Luis)"
                        className="flex-1 min-h-[44px] rounded-xl border border-[#DFCBB5] bg-white px-3.5 py-2 text-sm text-[#231F1D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/30 focus:border-[#15803D]"
                      />
                      {cleanCreatorName && (
                        <button
                          type="button"
                          onClick={() => setEditingCreatorName(false)}
                          className="min-h-[44px] px-3.5 rounded-xl bg-[#15803D] text-white text-xs font-semibold"
                        >
                          Listo
                        </button>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-[#4A3F35]">
                      Listo: tú eres <strong className="text-[#14532D]">{cleanCreatorName}</strong>.{' '}
                      <button
                        type="button"
                        onClick={() => setEditingCreatorName(true)}
                        className="font-semibold text-[#C62828] underline underline-offset-2 hover:text-[#991B1B]"
                      >
                        Cambiar
                      </button>
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Tarjeta agregar participante individual o pegar lista */}
            <div className={`${HOLIDAY_CARD_CLASS} p-5 space-y-3.5`}>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={60}
                  aria-label="Nombre del participante"
                  value={singleName}
                  onChange={(e) => setSingleName(e.target.value)}
                  onKeyDown={handleSingleKeyDown}
                  placeholder="Nombre"
                  className="flex-1 min-h-[46px] rounded-xl border border-[#DFCBB5] bg-white px-3.5 py-2.5 text-sm text-[#231F1D] placeholder:text-[#A39383] focus:outline-none focus:ring-2 focus:ring-[#15803D]/30 focus:border-[#15803D]"
                />
                <button
                  type="button"
                  onClick={handleAddSingle}
                  className="min-h-[46px] px-4 rounded-xl bg-[#14532D] hover:bg-[#0F3D24] text-white text-sm font-semibold inline-flex items-center gap-1.5 shrink-0 transition"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Agregar</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setBulkOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C62828] hover:text-[#991B1B]"
              >
                {bulkOpen ? (
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>¿Tienes la lista en WhatsApp? Pégala aquí</span>
              </button>

              {bulkOpen && (
                <div className="space-y-2.5 pt-1 animate-enter">
                  <textarea
                    rows={4}
                    aria-label="Pegar lista de participantes"
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                    placeholder={'Pega un nombre por línea o separados por comas:\nAna\nBeto\nCarla'}
                    className="w-full rounded-xl border border-[#DFCBB5] bg-white px-3.5 py-2.5 text-sm text-[#231F1D] placeholder:text-[#A39383] focus:outline-none focus:ring-2 focus:ring-[#15803D]/30 focus:border-[#15803D]"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setBulkOpen(false);
                        setBulkText('');
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#EFE4D5] text-xs font-semibold text-[#5E5246]"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleAddBulk}
                      className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold"
                    >
                      Agregar todos
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Listado visual de participantes */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white inline-flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
                  Participantes
                </span>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-black/25 text-[#FEF3C7] border border-white/15">
                  {totalParticipants} {totalParticipants === 1 ? 'persona' : 'personas'} (mín. 3)
                </span>
              </div>

              <div className="space-y-2">
                {creatorParticipates && cleanCreatorName && (
                  <div className="rounded-2xl bg-[#FFFBEB]/95 border-2 border-[#F59E0B]/70 px-4 py-3 flex items-center justify-between gap-3 shadow-sm">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-full bg-[#14532D] text-white text-sm font-bold flex items-center justify-center shrink-0">
                        {cleanCreatorName.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-bold text-[#231F1D] truncate">
                            {cleanCreatorName}
                          </p>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#F59E0B] text-white">
                            Tú
                          </span>
                        </div>
                        <p className="text-xs text-[#7A6A58]">Organizas y también participas</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label="Dejar de participar en el sorteo"
                      onClick={() => setCreatorParticipates(false)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8B7A69] hover:text-[#B91C1C] hover:bg-[#FEE2E2]/70 transition"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {participants.map((p, idx) => (
                  <div
                    key={`${p}-${idx}`}
                    className="rounded-2xl bg-[#FFFDF8]/95 border border-white/60 px-4 py-3 flex items-center justify-between gap-3 shadow-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-full bg-[#C62828] text-white text-sm font-bold flex items-center justify-center shrink-0">
                        {p.charAt(0).toUpperCase()}
                      </span>
                      <p className="text-sm font-semibold text-[#231F1D] truncate">{p}</p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Quitar a ${p}`}
                      onClick={() => removeParticipant(idx)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8B7A69] hover:text-[#B91C1C] hover:bg-[#FEE2E2]/70 transition"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}

                {totalParticipants === 0 && (
                  <p className="text-xs text-center text-[#FEF3C7]/85 py-3">
                    Todavía no hay participantes. Agrega al menos 3 personas arriba.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* PASO 3: Presupuesto y fecha límite */}
        {step === 3 && (
          <div className="space-y-4 animate-enter">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Presupuesto y fecha límite
              </h1>
              <p className="text-sm text-[#FEF3C7]/90 mt-1">
                Define cuánto gastarán y hasta cuándo estará abierto el intercambio.
              </p>
            </div>

            <div className={`${HOLIDAY_CARD_CLASS} overflow-hidden`}>
              <div className="h-1.5 flex" aria-hidden="true">
                <span className="flex-1 bg-[#15803D]" />
                <span className="w-16 bg-[#F59E0B]" />
                <span className="flex-1 bg-[#C62828]" />
              </div>

              <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="event-budget"
                    className="block text-xs font-semibold uppercase tracking-wide text-[#6B5B4B] mb-1.5"
                  >
                    Presupuesto
                  </label>
                  <input
                    id="event-budget"
                    type="text"
                    maxLength={60}
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    placeholder="Ej. $500 MXN"
                    className="w-full min-h-[46px] rounded-xl border border-[#DFCBB5] bg-white/90 px-3.5 py-2.5 text-sm text-[#231F1D] placeholder:text-[#A39383] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/30 focus:border-[#15803D]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="event-expires"
                    className="block text-xs font-semibold uppercase tracking-wide text-[#6B5B4B] mb-1.5"
                  >
                    Fecha y hora límite del evento
                  </label>
                  <div className="relative group">
                    <Calendar
                      className="w-4 h-4 text-[#9C8B7A] group-focus-within:text-[#15803D] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="event-expires"
                      type="datetime-local"
                      value={expiresAtLocal}
                      onChange={(e) => setExpiresAtLocal(e.target.value)}
                      className="w-full min-h-[46px] rounded-xl border border-[#DFCBB5] bg-white/90 pl-10 pr-3.5 py-2.5 text-sm text-[#231F1D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/30 focus:border-[#15803D]"
                    />
                  </div>
                  <p className="text-xs text-[#7A6A58] mt-1.5">
                    Pasada esta fecha y hora, el evento se cerrará y nadie podrá acceder.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PASO 4: Revisión final con accesos rápidos para modificar y confirmar */}
        {step === 4 && (
          <form onSubmit={(e) => void handleConfirmCreate(e)} className="space-y-4 animate-enter">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Revisa y confirma tu sorteo
              </h1>
              <p className="text-sm text-[#FEF3C7]/90 mt-1">
                Puedes editar cualquier apartado antes de generar los enlaces del intercambio.
              </p>
            </div>

            <div className={`${HOLIDAY_CARD_CLASS} divide-y divide-[#E8DAC8] overflow-hidden`}>
              <div className="p-5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#7A6A58]">
                    Evento
                  </p>
                  <p className="font-display text-lg font-bold text-[#231F1D] mt-0.5">
                    {title.trim()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep(1);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] hover:underline shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Editar</span>
                </button>
              </div>

              <div className="p-5 flex items-start justify-between gap-3">
                <div className="space-y-1 text-sm text-[#5E5246]">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#7A6A58]">
                    Reglas y fecha
                  </p>
                  <p>
                    <span className="font-semibold text-[#231F1D]">Presupuesto:</span>{' '}
                    {budget.trim()}
                  </p>
                  <p>
                    <span className="font-semibold text-[#231F1D]">Vigente hasta:</span>{' '}
                    {formatLocalDateTime(new Date(expiresAtLocal).toISOString())}
                  </p>
                  <p>
                    <span className="font-semibold text-[#231F1D]">Organizador:</span>{' '}
                    {creatorParticipates
                      ? `Participa como ${cleanCreatorName}`
                      : 'No participa (solo organiza)'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep(3);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] hover:underline shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Editar</span>
                </button>
              </div>

              <div className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#7A6A58]">
                    Participantes ({totalParticipants})
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setStep(2);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] hover:underline"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Editar</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {creatorParticipates && cleanCreatorName && (
                    <span className="inline-flex items-center gap-2 pl-2 pr-3.5 py-1.5 rounded-xl text-sm font-bold bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]/50 shadow-2xs">
                      <span className="w-6 h-6 rounded-full bg-[#14532D] text-white text-xs font-bold flex items-center justify-center shrink-0">
                        {cleanCreatorName.charAt(0).toUpperCase()}
                      </span>
                      <span>{cleanCreatorName}</span>
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-[#F59E0B] text-white">
                        <Check className="w-3 h-3" aria-hidden="true" />
                        Tú
                      </span>
                    </span>
                  )}
                  {participants.map((p, idx) => (
                    <span
                      key={`${p}-${idx}`}
                      className="inline-flex items-center gap-2 pl-2 pr-3.5 py-1.5 rounded-xl text-sm font-semibold bg-white border border-[#DFCBB5] text-[#231F1D] shadow-2xs"
                    >
                      <span className="w-6 h-6 rounded-full bg-[#C62828] text-white text-xs font-bold flex items-center justify-center shrink-0">
                        {p.charAt(0).toUpperCase()}
                      </span>
                      <span>{p}</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={goBack}
                className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-black/25 hover:bg-black/35 border border-white/20 text-white text-sm font-semibold inline-flex items-center gap-1.5 transition disabled:opacity-50"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Atrás</span>
              </button>

              <button
                type="submit"
                disabled={submitting}
                className="flex-1 min-h-[48px] py-3 px-5 rounded-2xl bg-gradient-to-r from-[#166534] to-[#15803D] hover:from-[#14532D] hover:to-[#166534] active:scale-[0.985] transition text-white text-sm font-semibold border border-[#FDE68A]/35 shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
                <span>{submitting ? 'Creando sorteo...' : 'Confirmar y crear evento'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Barra de navegación para pasos 1–3 */}
        {step < 4 && (
          <div className="flex items-center justify-between gap-3 pt-1">
            {step > 1 ? (
              <button
                type="button"
                onClick={goBack}
                className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-black/25 hover:bg-black/35 border border-white/20 text-white text-sm font-semibold inline-flex items-center gap-1.5 transition"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Atrás</span>
              </button>
            ) : (
              <div />
            )}

            <button
              type="button"
              disabled={step === 2 && !canContinueStep2}
              onClick={goNext}
              className="min-h-[48px] px-6 py-3 rounded-2xl bg-gradient-to-r from-[#166534] to-[#15803D] hover:from-[#14532D] hover:to-[#166534] active:scale-[0.985] transition text-white text-sm font-semibold border border-[#FDE68A]/35 shadow-lg inline-flex items-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed disabled:active:scale-100"
            >
              <span>
                {step === 1
                  ? 'Siguiente: participantes'
                  : step === 2
                    ? 'Siguiente: detalles'
                    : 'Siguiente: confirmar'}
              </span>
              <ArrowRight className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </Layout>
  );
}
