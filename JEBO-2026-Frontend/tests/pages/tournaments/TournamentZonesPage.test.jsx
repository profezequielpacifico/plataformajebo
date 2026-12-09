import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { TournamentZonesPage, presetDeDisciplina, numeroDeRegion } from '../../../src/pages/tournaments/TournamentZonesPage.js';
import tournamentService from '../../../src/services/tournamentService.js';
import stageService from '../../../src/services/stageService.js';
import regionService from '../../../src/services/regionService.js';
import stageInstanceService from '../../../src/services/stageInstanceService.js';

vi.mock('../../../src/services/tournamentService.js', () => ({ default: { getAll: vi.fn() } }));
vi.mock('../../../src/services/stageService.js', () => ({ default: { getAll: vi.fn() } }));
vi.mock('../../../src/services/regionService.js', () => ({ default: { getAll: vi.fn() } }));
vi.mock('../../../src/services/stageInstanceService.js', () => ({
  default: { getZonas: vi.fn(), registrarZonas: vi.fn() }
}));

const REGIONES = Array.from({ length: 25 }, (_, i) => ({ id_region: 51 + i, nombre: `Región ${i + 1}` })).reverse();
const idDe = (numero) => 50 + numero;

const TORNEOS = [
  { id_torneo: 4, nombre: 'ringo 2026', disciplina_nombre: 'Ringosport' },
  { id_torneo: 3, nombre: 'voley 2026', disciplina_nombre: 'Mini Vóley' },
  { id_torneo: 1, nombre: 'basquet 2026', disciplina_nombre: 'Básquet 3x3' },
  { id_torneo: 9, nombre: 'ringo otra modalidad', disciplina_nombre: 'Ringosport', modalidad: 'ELIMINACION' }
];

const ETAPAS = [
  { id_etapa: 16, id_torneo: 4, nombre: 'Nacional', orden: 4, estado: 'Pendiente', ambito: 'NACIONAL' },
  { id_etapa: 15, id_torneo: 4, nombre: 'Provincial', orden: 3, estado: 'En Progreso', ambito: 'INTERREGIONAL' },
  { id_etapa: 14, id_torneo: 4, nombre: 'Regional', orden: 2, estado: 'Finalizada', ambito: 'REGION' },
  { id_etapa: 17, id_torneo: 4, nombre: 'Nacional', orden: 5, estado: 'Pendiente' }
];

describe('TournamentZonesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    tournamentService.getAll.mockResolvedValue({ data: TORNEOS });
    regionService.getAll.mockResolvedValue({ data: REGIONES });
    stageService.getAll.mockImplementation(async ({ id_torneo }) => ({
      data: ETAPAS.map(e => ({ ...e, id_torneo: Number(id_torneo) }))
    }));
    stageInstanceService.getZonas.mockResolvedValue({ zonas: [] });
    stageInstanceService.registrarZonas.mockResolvedValue({
      zonas: [{ nombre: 'Zona A', equipos: 5, partidos: 10 }],
      equipos_sin_zona: []
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => vi.restoreAllMocks());

  const elegirTorneo = async (id = '4') => {
    render(<TournamentZonesPage />);
    await screen.findByRole('option', { name: /ringo 2026/ });
    await userEvent.selectOptions(screen.getByLabelText('Torneo'), id);
    await waitFor(() => expect(screen.getByLabelText('Etapa')).not.toHaveValue(''));
  };

  const chipsElegidos = (zona) =>
    within(screen.getByRole('group', { name: zona }))
      .getAllByRole('button')
      .filter(b => b.getAttribute('aria-pressed') === 'true')
      .map(b => Number(b.textContent));

  it('detecta el preset por disciplina', () => {
    expect(presetDeDisciplina('Ringosport').etiqueta).toBe('Ringo');
    expect(presetDeDisciplina('Mini Vóley').etiqueta).toBe('Vóley');
    expect(presetDeDisciplina('Mini Handball').etiqueta).toBe('Handball');
    expect(presetDeDisciplina('Fútbol').etiqueta).toBe('Fútbol');
    expect(presetDeDisciplina('Básquet 3x3')).toBeNull();
  });

  it('lee el numero de la region desde su nombre', () => {
    expect(numeroDeRegion({ nombre: 'Región 17' })).toBe(17);
    expect(numeroDeRegion({ nombre: 'Sin numero' })).toBeNull();
  });

  it('sugiere la etapa interregional y precarga las zonas de Round Robin', async () => {
    await elegirTorneo();
    expect(screen.getByLabelText('Etapa')).toHaveValue('15');
    expect(stageInstanceService.getZonas).toHaveBeenCalledWith('15');

    await waitFor(() => expect(chipsElegidos('Zona A')).toEqual([1, 6, 11, 16, 21]));
    expect(screen.getByText('Regiones asignadas: 25 de 25')).toBeInTheDocument();
    expect(screen.getByText('Zonas de Round Robin de Ringo precargadas: revisalas y guardá')).toBeInTheDocument();
  });

  it('no ofrece la etapa nacional', async () => {
    await elegirTorneo();
    const opciones = within(screen.getByLabelText('Etapa')).getAllByRole('option').map(o => o.value);
    expect(opciones).not.toContain('16');
    expect(opciones).not.toContain('17');
    expect(opciones).toEqual(expect.arrayContaining(['14', '15']));
  });

  it('precarga las mismas zonas en cualquier etapa', async () => {
    await elegirTorneo();
    await userEvent.selectOptions(screen.getByLabelText('Etapa'), '14');

    await waitFor(() => expect(stageInstanceService.getZonas).toHaveBeenCalledWith('14'));
    await waitFor(() => expect(chipsElegidos('Zona C')).toEqual([3, 8, 13, 18, 23]));
  });

  it('las zonas predefinidas son solo para la modalidad Round Robin', async () => {
    await elegirTorneo('9');

    await waitFor(() => expect(stageInstanceService.getZonas).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: /zonas predefinidas/ })).not.toBeInTheDocument();
    expect(chipsElegidos('Zona A')).toEqual([]);
  });

  it('una disciplina sin zonas definidas arranca con las zonas vacias', async () => {
    await elegirTorneo('1');

    await waitFor(() => expect(stageInstanceService.getZonas).toHaveBeenCalled());
    expect(chipsElegidos('Zona A')).toEqual([]);
    expect(screen.getByText('Regiones asignadas: 0 de 25')).toBeInTheDocument();
  });

  it('aplica las zonas predefinidas de Ringo despues de limpiar', async () => {
    await elegirTorneo();
    await waitFor(() => expect(chipsElegidos('Zona A')).toHaveLength(5));
    await userEvent.click(screen.getByRole('button', { name: 'Limpiar' }));
    expect(chipsElegidos('Zona A')).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: 'Usar zonas predefinidas de Ringo' }));

    expect(chipsElegidos('Zona A')).toEqual([1, 6, 11, 16, 21]);
    expect(chipsElegidos('Zona E')).toEqual([5, 10, 15, 20, 25]);
    expect(screen.getByText('Regiones asignadas: 25 de 25')).toBeInTheDocument();
  });

  it('aplica las zonas predefinidas de Vóley', async () => {
    await elegirTorneo('3');
    await userEvent.click(screen.getByRole('button', { name: 'Usar zonas predefinidas de Vóley' }));

    expect(chipsElegidos('Zona D')).toEqual([4, 6, 9, 13, 17]);
  });

  it('no ofrece preset para disciplinas sin zonas definidas', async () => {
    await elegirTorneo('1');
    expect(screen.queryByRole('button', { name: /zonas predefinidas/ })).not.toBeInTheDocument();
  });

  it('una region elegida en una zona queda bloqueada en las demas', async () => {
    await elegirTorneo('1');
    await waitFor(() => expect(stageInstanceService.getZonas).toHaveBeenCalled());
    await userEvent.click(screen.getByRole('button', { name: 'Región 3 en Zona B' }));

    expect(chipsElegidos('Zona B')).toEqual([3]);
    expect(screen.getByRole('button', { name: 'Región 3 en Zona A' })).toBeDisabled();
  });

  it('guarda las zonas con los ids de region', async () => {
    await elegirTorneo();
    await userEvent.click(screen.getByRole('button', { name: 'Usar zonas predefinidas de Ringo' }));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar zonas' }));

    await waitFor(() => expect(stageInstanceService.registrarZonas).toHaveBeenCalled());
    const [idEtapa, zonas] = stageInstanceService.registrarZonas.mock.calls[0];
    expect(idEtapa).toBe('15');
    expect(zonas[0]).toEqual({ nombre: 'Zona A', regiones: [1, 6, 11, 16, 21].map(idDe) });
    expect(zonas).toHaveLength(5);
    expect(await screen.findByText('Zona A: 5 equipos, 10 partidos vinculados')).toBeInTheDocument();
  });

  it('carga las zonas ya registradas y pide confirmar antes de reemplazarlas', async () => {
    stageInstanceService.getZonas.mockResolvedValue({
      zonas: [{ nombre: 'Zona A', regiones: [{ id_region: idDe(2) }, { id_region: idDe(4) }] }]
    });
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await elegirTorneo();

    await waitFor(() => expect(chipsElegidos('Zona A')).toEqual([2, 4]));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar zonas' }));

    expect(confirmar).toHaveBeenCalled();
    expect(stageInstanceService.registrarZonas).not.toHaveBeenCalled();
  });

  it('muestra el error del servidor', async () => {
    stageInstanceService.registrarZonas.mockRejectedValue(new Error('La región 52 está en "Zona A" y en "Zona B"'));
    await elegirTorneo();
    await waitFor(() => expect(chipsElegidos('Zona A')).toHaveLength(5));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar zonas' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('La región 52 está en "Zona A" y en "Zona B"');
  });

  it('no deja guardar sin regiones asignadas', async () => {
    await elegirTorneo('1');
    await waitFor(() => expect(stageInstanceService.getZonas).toHaveBeenCalled());
    await userEvent.click(screen.getByRole('button', { name: 'Guardar zonas' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Asigná al menos una región a una zona');
    expect(stageInstanceService.registrarZonas).not.toHaveBeenCalled();
  });

  it('bloquea la edicion si la etapa esta finalizada', async () => {
    stageService.getAll.mockResolvedValue({ data: [{ ...ETAPAS[1], estado: 'Finalizada' }] });
    await elegirTorneo();

    expect(screen.getByText('La etapa está finalizada: las zonas no se pueden modificar')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar zonas' })).toBeDisabled();
  });

  it('bloquea la edicion si alguna zona ya esta finalizada', async () => {
    stageInstanceService.getZonas.mockResolvedValue({
      zonas: [{ nombre: 'Zona 1', estado: 'Finalizada', regiones: [{ id_region: idDe(1) }] }]
    });
    await elegirTorneo();

    expect(await screen.findByText('La etapa ya tiene zonas finalizadas: las zonas no se pueden modificar')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar zonas' })).toBeDisabled();
  });

  it('el aviso de region ocupada usa el nombre real de la zona', async () => {
    stageInstanceService.getZonas.mockResolvedValue({
      zonas: [{ nombre: 'Zona 1', regiones: [{ id_region: idDe(1) }] }]
    });
    await elegirTorneo();

    await waitFor(() => expect(chipsElegidos('Zona 1')).toEqual([1]));
  });
});
