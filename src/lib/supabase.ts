import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-anon-key'
);

export interface ActiveEventSummary {
  id: string;
  title: string;
  budget: string;
  expires_at: string;
  is_creator: boolean;
  is_participant: boolean;
  has_submitted_wishlist: boolean;
  accepted_count: number;
  total_count: number;
}

export interface OrganizerParticipant {
  id: string;
  display_name: string;
  status: 'pendiente' | 'aceptado';
  has_wishlist: boolean;
  invite_token: string;
  is_creator_slot: boolean;
}

export interface OrganizerEventDetail {
  id: string;
  title: string;
  budget: string;
  expires_at: string;
  creator_participates: boolean;
  participants: OrganizerParticipant[];
}

export interface InvitePreview {
  event_id: string;
  event_title: string;
  budget: string;
  expires_at: string;
  display_name: string;
  status: 'pendiente' | 'aceptado';
  is_claimed_by_me: boolean;
  is_claimed_by_other: boolean;
  already_in_event: boolean;
}

export interface MyParticipation {
  event_id: string;
  title: string;
  budget: string;
  expires_at: string;
  is_creator: boolean;
  my_name: string;
  my_wishlist: string | null;
  my_wishlist_submitted_at: string | null;
  assigned_name: string;
  assigned_wishlist: string | null;
  assigned_wishlist_submitted_at: string | null;
}

const ERROR_MESSAGES: Record<string, string> = {
  AUTH_REQUIRED: 'Debes iniciar sesión para continuar.',
  INVALID_EXPIRES_AT: 'La fecha y hora límite debe ser futura.',
  INVALID_TITLE: 'Escribe un título para el evento.',
  INVALID_BUDGET: 'Escribe un presupuesto para el evento.',
  CREATOR_NAME_REQUIRED: 'Escribe tu nombre para participar en el sorteo.',
  MIN_PARTICIPANTS: 'Se necesitan al menos 3 participantes para hacer el sorteo.',
  DUPLICATE_NAME: 'Ya existe un participante con ese nombre en el evento.',
  EVENT_NOT_FOUND: 'No se encontró el evento o no tienes permiso para verlo.',
  EVENT_EXPIRED: 'Este evento ya venció y no se puede acceder.',
  INVALID_TOKEN: 'El enlace de invitación no es válido o fue reemplazado por uno nuevo.',
  ALREADY_IN_EVENT: 'Tu cuenta ya ocupa un lugar en este intercambio.',
  ALREADY_CLAIMED: 'Esta invitación ya fue aceptada por otra cuenta.',
  NOT_A_PARTICIPANT: 'No participas en este evento.',
  INVALID_WISHLIST: 'Escribe qué te gustaría recibir (máximo 500 caracteres).',
  WISHLIST_ALREADY_LOCKED: 'Tu lista de deseos ya fue guardada y no se puede modificar.',
  INVALID_NAME: 'Escribe un nombre válido (máximo 60 caracteres).',
  CANNOT_REPLACE_CREATOR: 'No puedes reemplazar tu propio lugar como organizador.',
};

export function mapRpcError(error: unknown): string {
  const message =
    typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message: unknown }).message)
      : String(error);

  for (const [code, text] of Object.entries(ERROR_MESSAGES)) {
    if (message.includes(code)) return text;
  }
  return message || 'Ocurrió un error inesperado. Intenta de nuevo.';
}

async function callRpc<T>(fn: string, params?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, params);
  if (error) throw new Error(mapRpcError(error));
  return data as T;
}

export const api = {
  createEventWithDraw: (input: {
    title: string;
    budget: string;
    expiresAt: string;
    creatorParticipates: boolean;
    creatorName: string;
    participantNames: string[];
  }) =>
    callRpc<string>('create_event_with_draw', {
      p_title: input.title,
      p_budget: input.budget,
      p_expires_at: input.expiresAt,
      p_creator_participates: input.creatorParticipates,
      p_creator_name: input.creatorName,
      p_participant_names: input.participantNames,
    }),

  listMyActiveEvents: () => callRpc<ActiveEventSummary[]>('list_my_active_events'),

  getOrganizerEventDetail: (eventId: string) =>
    callRpc<OrganizerEventDetail>('get_organizer_event_detail', { p_event_id: eventId }),

  getInvitePreview: (token: string) =>
    callRpc<InvitePreview>('get_invite_preview', { p_token: token }),

  claimInvite: (token: string) =>
    callRpc<string>('claim_invite', { p_token: token }),

  getMyParticipation: (eventId: string) =>
    callRpc<MyParticipation>('get_my_participation', { p_event_id: eventId }),

  submitWishlist: (eventId: string, wishlist: string) =>
    callRpc<string>('submit_wishlist', { p_event_id: eventId, p_wishlist: wishlist }),

  renameParticipant: (participantId: string, newName: string) =>
    callRpc<string>('rename_participant', { p_participant_id: participantId, p_new_name: newName }),

  replaceParticipant: (participantId: string, newName: string) =>
    callRpc<string>('replace_participant', { p_participant_id: participantId, p_new_name: newName }),

  deleteEvent: (eventId: string) =>
    callRpc<void>('delete_event', { p_event_id: eventId }),
};

export function buildInviteUrl(token: string, origin = window.location.origin): string {
  return `${origin.replace(/\/$/, '')}/p/${encodeURIComponent(token)}`;
}

export function buildWhatsAppUrl(params: {
  participantName: string;
  eventTitle: string;
  token: string;
  origin?: string;
}): string {
  const url = buildInviteUrl(params.token, params.origin);
  const text = `Hola ${params.participantName}, aquí está tu enlace personal para el intercambio "${params.eventTitle}": ${url}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function formatLocalDateTime(iso: string): string {
  return new Intl.DateTimeFormat('es-MX', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}
