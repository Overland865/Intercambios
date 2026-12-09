import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { api, buildInviteUrl, buildWhatsAppUrl, mapRpcError } from '../lib/supabase';
import { CreateEventPage } from '../pages/CreateEventPage';
import { ParticipantEventPage } from '../pages/ParticipantEventPage';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user-1', email: 'luis@test.com' },
    loading: false,
    signOut: vi.fn(),
  }),
}));

describe('Utilidades de enlaces y errores', () => {
  it('genera enlace de invitación y mensaje de WhatsApp codificado', () => {
    const invite = buildInviteUrl('tok_123', 'https://miweb.app/');
    expect(invite).toBe('https://miweb.app/p/tok_123');

    const wa = buildWhatsAppUrl({
      participantName: 'José Luis',
      eventTitle: 'Navidad Año Nuevo',
      token: 'tok_123',
      origin: 'https://miweb.app',
    });
    expect(wa).toContain('https://wa.me/?text=');
    expect(decodeURIComponent(wa)).toContain('Hola José Luis');
    expect(decodeURIComponent(wa)).toContain('https://miweb.app/p/tok_123');
  });

  it('traduce códigos de error de Postgres RPC', () => {
    expect(mapRpcError({ message: 'WISHLIST_ALREADY_LOCKED' })).toContain('no se puede modificar');
    expect(mapRpcError({ message: 'EVENT_EXPIRED' })).toContain('ya venció');
  });
});

describe('CreateEventPage flujo por pasos y validaciones', () => {
  it('valida mínimo 3 participantes, pegado masivo y evita nombres repetidos', async () => {
    render(
      <MemoryRouter>
        <CreateEventPage />
      </MemoryRouter>
    );

    // Paso 1: Nombre del evento
    fireEvent.change(screen.getByLabelText(/Nombre del evento/i), {
      target: { value: 'Posada' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Siguiente: participantes/i }));

    // Paso 2: Organizador participa + 1 invitado -> botón Siguiente deshabilitado hasta tener 3
    fireEvent.change(screen.getByLabelText(/Tu nombre en el sorteo/i), {
      target: { value: 'Ana' },
    });
    fireEvent.change(screen.getByLabelText(/Nombre del participante/i), {
      target: { value: 'Beto' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Agregar$/i }));

    expect(screen.getByRole('button', { name: /Siguiente: detalles/i })).toBeDisabled();

    // Pegar lista desde WhatsApp (incluye duplicado "ana" y nuevo "Carla")
    fireEvent.click(screen.getByRole('button', { name: /Tienes la lista en WhatsApp/i }));
    fireEvent.change(screen.getByLabelText(/Pegar lista de participantes/i), {
      target: { value: '1. ana\n2. Carla' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Agregar todos/i }));

    expect(screen.getByText('Carla')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Siguiente: detalles/i })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: /Siguiente: detalles/i }));

    // Paso 3: Presupuesto y fecha límite
    expect(await screen.findByLabelText(/Presupuesto/i)).toBeInTheDocument();
  });
});

describe('ParticipantEventPage flujo de revelar y guardado único', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('oculta a la persona asignada hasta pulsar revelar y pide confirmación antes de guardar wishlist', async () => {
    const getSpy = vi.spyOn(api, 'getMyParticipation').mockResolvedValueOnce({
      event_id: 'ev-1',
      title: 'Intercambio Oficina',
      budget: '$500 MXN',
      expires_at: '2099-12-24T20:00:00.000Z',
      is_creator: false,
      my_name: 'Ana',
      my_wishlist: null,
      my_wishlist_submitted_at: null,
      assigned_name: 'Carlos',
      assigned_wishlist: 'Café de grano',
      assigned_wishlist_submitted_at: '2026-12-08T10:00:00.000Z',
    });

    const submitSpy = vi.spyOn(api, 'submitWishlist').mockResolvedValue('2026-12-08T12:00:00.000Z');
    getSpy.mockResolvedValueOnce({
      event_id: 'ev-1',
      title: 'Intercambio Oficina',
      budget: '$500 MXN',
      expires_at: '2099-12-24T20:00:00.000Z',
      is_creator: false,
      my_name: 'Ana',
      my_wishlist: 'Libro de ciencia ficción',
      my_wishlist_submitted_at: '2026-12-08T12:00:00.000Z',
      assigned_name: 'Carlos',
      assigned_wishlist: 'Café de grano',
      assigned_wishlist_submitted_at: '2026-12-08T10:00:00.000Z',
    });

    render(
      <MemoryRouter initialEntries={['/eventos/ev-1/participar']}>
        <Routes>
          <Route path="/eventos/:eventId/participar" element={<ParticipantEventPage />} />
        </Routes>
      </MemoryRouter>
    );

    // Inicialmente en primer plano solo el regalo cerrado (sin mostrar nombre ni zona de descripción)
    expect(await screen.findByText(/Toca para revelar a quién te tocó/i)).toBeInTheDocument();
    expect(screen.queryByText('Carlos')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Descripción de lo que quieres/i)).not.toBeInTheDocument();

    // Al pulsar abre la caja animada y revela nombre y wishlist
    fireEvent.click(screen.getByRole('button', { name: /Toca para revelar a quién te tocó/i }));
    expect(await screen.findByText('Carlos')).toBeInTheDocument();
    expect(screen.getByText('Café de grano')).toBeInTheDocument();

    // Guardar wishlist abre confirmación
    fireEvent.change(screen.getByLabelText(/Descripción de lo que quieres/i), {
      target: { value: 'Libro de ciencia ficción' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Guardar lista de deseos/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Sí, guardar definitivamente/i }));
    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledWith('ev-1', 'Libro de ciencia ficción');
    });
    expect(await screen.findByText(/Bloqueada/i)).toBeInTheDocument();
  });
});
