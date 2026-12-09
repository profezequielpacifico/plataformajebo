import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { StandingsPage } from '../../../src/pages/standings/StandingsPage.js';
import teamService from '../../../src/services/teamService.js';
import tournamentService from '../../../src/services/tournamentService.js';
import disciplineService from '../../../src/services/disciplineService.js';
import regionService from '../../../src/services/regionService.js';
import stageService from '../../../src/services/stageService.js';
import stageInstanceService from '../../../src/services/stageInstanceService.js';

vi.mock('../../../src/services/teamService.js', () => ({
  default: { getEnrolled: vi.fn() }
}));
vi.mock('../../../src/services/tournamentService.js', () => ({
  default: { getAll: vi.fn(), getQualified: vi.fn() }
}));
vi.mock('../../../src/services/disciplineService.js', () => ({
  default: { getAll: vi.fn() }
}));
vi.mock('../../../src/services/regionService.js', () => ({
  default: { getAll: vi.fn() }
}));
vi.mock('../../../src/services/stageService.js', () => ({
  default: { getAll: vi.fn() }
}));
vi.mock('../../../src/services/stageInstanceService.js', () => ({
  default: { getTablaEtapa: vi.fn() }
}));

const ETAPAS = [
  { id_etapa: 24, id_torneo: 6, nombre: 'Cierre', orden: 4, estado: 'En Progreso' },
  { id_etapa: 23, id_torneo: 6, nombre: 'Provincial', orden: 3, estado: 'Finalizada' }
];

const filaEtapa = (id, nombre, extra = {}) => ({
  id_etapa_instancia: 102,
  id_equipo: id,
  equipo_nombre: nombre,
  institucion_nombre: 'Escuela ' + nombre,
  instancia_nombre: 'Zona A',
  instancia_estado: 'Finalizada',
  posicion: 1,
  puntos: 9,
  pj: 3,
  pg: 3,
  id_region: 2,
  region_nombre: 'Región 2',
  clasificado: true,
  ...extra
});

const TABLA_INTERREGIONAL = {
  etapa: { id_etapa: 23, nombre: 'Provincial', modalidad: 'LIGA' },
  instancias: 1,
  filas: [
    filaEtapa(1, 'Equipo Futbol Región 2'),
    filaEtapa(2, 'Equipo Futbol Región 9', { posicion: 2, puntos: 3, clasificado: false, id_region: 9, region_nombre: 'Región 9' })
  ]
};

const fila = (id, nombre, puntos) => ({
  id_posicion: id,
  equipo_nombre: nombre,
  disciplina_nombre: 'Handball',
  torneo_nombre: 'handball 2026',
  estado_torneo: '16avos',
  puntos,
  pj: 1
});

describe('StandingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    tournamentService.getAll.mockResolvedValue({ data: [] });
    disciplineService.getAll.mockResolvedValue({ data: [] });
    regionService.getAll.mockResolvedValue({ data: [] });
    stageService.getAll.mockResolvedValue({ data: ETAPAS });
    stageInstanceService.getTablaEtapa.mockResolvedValue(TABLA_INTERREGIONAL);
    teamService.getEnrolled.mockResolvedValue({ data: [], pagination: { totalPages: 1 } });
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => vi.restoreAllMocks());

  it('pide también los equipos con la inscripción cerrada', async () => {
    teamService.getEnrolled.mockResolvedValue({ data: [], pagination: { totalPages: 1 } });
    render(<StandingsPage />);

    await waitFor(() => expect(teamService.getEnrolled).toHaveBeenCalled());
    expect(teamService.getEnrolled).toHaveBeenCalledWith(expect.objectContaining({ include_cerradas: 'true' }));
  });

  it('muestra los equipos que ya pasaron de fase con sus puntos', async () => {
    teamService.getEnrolled.mockResolvedValue({
      data: [fila(1, 'Equipo Handball Región 23', 2)],
      pagination: { totalPages: 1 }
    });
    render(<StandingsPage />);

    expect(await screen.findByText('Equipo Handball Región 23')).toBeInTheDocument();
    expect(screen.getByText('16avos')).toBeInTheDocument();
  });

  it('junta todas las páginas cuando hay más de 100 equipos', async () => {
    teamService.getEnrolled
      .mockResolvedValueOnce({ data: [fila(1, 'Equipo Uno', 3)], pagination: { totalPages: 2 } })
      .mockResolvedValueOnce({ data: [fila(2, 'Equipo Dos', 1)], pagination: { totalPages: 2 } });
    render(<StandingsPage />);

    expect(await screen.findByText('Equipo Dos')).toBeInTheDocument();
    expect(screen.getByText('Equipo Uno')).toBeInTheDocument();
    expect(teamService.getEnrolled).toHaveBeenCalledWith(expect.objectContaining({ page: 2 }));
  });

  describe('selector de etapa', () => {
    const conTorneo = async () => {
      tournamentService.getAll.mockResolvedValue({ data: [{ id_torneo: 6, nombre: 'futbol 2026' }] });
      tournamentService.getQualified.mockResolvedValue({ data: [] });
      regionService.getAll.mockResolvedValue({ data: [{ id_region: 2, nombre: 'Región 2' }, { id_region: 9, nombre: 'Región 9' }] });
      render(<StandingsPage />);
      await screen.findByRole('option', { name: 'futbol 2026' });
      await userEvent.selectOptions(screen.getAllByRole('combobox')[1], '6');
      return screen.findByRole('group', { name: 'Etapa del torneo' });
    };

    it('pide elegir un torneo antes de mostrar etapas', async () => {
      render(<StandingsPage />);
      expect(await screen.findByText('Elegí un torneo para ver sus etapas')).toBeInTheDocument();
      expect(stageService.getAll).not.toHaveBeenCalled();
    });

    it('muestra un boton por etapa en orden, con General primero', async () => {
      const grupo = await conTorneo();
      expect(stageService.getAll).toHaveBeenCalledWith({ id_torneo: '6' });
      const botones = within(grupo).getAllByRole('button').map(b => b.textContent);
      expect(botones).toEqual(['General', 'ProvincialFinalizada', 'CierreEn Progreso']);
    });

    it('al elegir el torneo abre sola la etapa en curso con sus zonas', async () => {
      const grupo = await conTorneo();

      await waitFor(() => expect(stageInstanceService.getTablaEtapa).toHaveBeenCalledWith('24'));
      expect(within(grupo).getByRole('button', { name: /Cierre/ })).toHaveAttribute('aria-pressed', 'true');
      expect(await screen.findByRole('region', { name: 'Zona A' })).toBeInTheDocument();
    });

    it('si la etapa en curso no tiene equipos abre la anterior que sí tiene', async () => {
      stageInstanceService.getTablaEtapa.mockImplementation(async (id) =>
        id === '24' ? { etapa: { modalidad: 'LIGA' }, instancias: 0, filas: [] } : TABLA_INTERREGIONAL);
      const grupo = await conTorneo();

      await waitFor(() => expect(within(grupo).getByRole('button', { name: /Provincial/ })).toHaveAttribute('aria-pressed', 'true'));
      expect(await screen.findByRole('region', { name: 'Zona A' })).toBeInTheDocument();
    });

    it('si ninguna etapa está en curso abre la última finalizada', async () => {
      stageService.getAll.mockResolvedValue({ data: [
        { id_etapa: 23, id_torneo: 6, nombre: 'Provincial', orden: 3, estado: 'Finalizada' },
        { id_etapa: 22, id_torneo: 6, nombre: 'Regional', orden: 2, estado: 'Finalizada' },
        { id_etapa: 24, id_torneo: 6, nombre: 'Cierre', orden: 4, estado: 'Pendiente' }
      ] });
      const grupo = await conTorneo();

      await waitFor(() => expect(stageInstanceService.getTablaEtapa).toHaveBeenCalledWith('23'));
      expect(within(grupo).getByRole('button', { name: /Provincial/ })).toHaveAttribute('aria-pressed', 'true');
    });

    it('no muestra la etapa nacional', async () => {
      stageService.getAll.mockResolvedValue({ data: [
        ...ETAPAS,
        { id_etapa: 25, id_torneo: 6, nombre: 'Nacional', orden: 5, estado: 'En Progreso', ambito: 'NACIONAL' },
        { id_etapa: 26, id_torneo: 6, nombre: 'Nacional', orden: 6, estado: 'Pendiente' }
      ] });
      const grupo = await conTorneo();

      const botones = within(grupo).getAllByRole('button').map(b => b.textContent);
      expect(botones).toEqual(['General', 'ProvincialFinalizada', 'CierreEn Progreso']);
      await waitFor(() => expect(stageInstanceService.getTablaEtapa).toHaveBeenCalledWith('24'));
      expect(stageInstanceService.getTablaEtapa).not.toHaveBeenCalledWith('25');
    });

    it('si todas las etapas están pendientes queda en General', async () => {
      stageService.getAll.mockResolvedValue({ data: [
        { id_etapa: 24, id_torneo: 6, nombre: 'Cierre', orden: 4, estado: 'Pendiente' }
      ] });
      const grupo = await conTorneo();

      expect(within(grupo).getByRole('button', { name: 'General' })).toHaveAttribute('aria-pressed', 'true');
      expect(stageInstanceService.getTablaEtapa).not.toHaveBeenCalled();
    });

    it('al elegir una etapa muestra su tabla por zona', async () => {
      const grupo = await conTorneo();
      await userEvent.click(within(grupo).getByRole('button', { name: /Provincial/ }));

      await waitFor(() => expect(stageInstanceService.getTablaEtapa).toHaveBeenCalledWith('23'));
      expect(await screen.findByText('Equipo Futbol Región 2')).toBeInTheDocument();
      expect(screen.getByRole('region', { name: 'Zona A' })).toBeInTheDocument();
      expect(screen.getByText('Clasificado')).toBeInTheDocument();
      expect(screen.queryByText('Eliminado')).not.toBeInTheDocument();
      expect(within(grupo).getByRole('button', { name: /Provincial/ })).toHaveAttribute('aria-pressed', 'true');
    });

    it('filtra la tabla de la etapa por region', async () => {
      const grupo = await conTorneo();
      await userEvent.click(within(grupo).getByRole('button', { name: /Provincial/ }));
      await screen.findByText('Equipo Futbol Región 9');

      await userEvent.selectOptions(screen.getAllByRole('combobox')[2], '2');

      expect(await screen.findByText('Equipo Futbol Región 2')).toBeInTheDocument();
      expect(screen.queryByText('Equipo Futbol Región 9')).not.toBeInTheDocument();
    });

    it('en clasificados muestra solo los que pasaron en esa etapa', async () => {
      const grupo = await conTorneo();
      await userEvent.click(within(grupo).getByRole('button', { name: /Provincial/ }));
      await screen.findByText('Equipo Futbol Región 9');

      await userEvent.click(screen.getByRole('button', { name: 'Clasificados' }));

      expect(await screen.findByText('Equipo Futbol Región 2')).toBeInTheDocument();
      expect(screen.queryByText('Equipo Futbol Región 9')).not.toBeInTheDocument();
    });

    it('avisa cuando la etapa no tiene equipos asignados', async () => {
      stageInstanceService.getTablaEtapa.mockResolvedValue({ etapa: { modalidad: 'LIGA' }, instancias: 0, filas: [] });
      const grupo = await conTorneo();
      await userEvent.click(within(grupo).getByRole('button', { name: /Cierre/ }));

      expect(await screen.findByText('Esta etapa todavía no tiene equipos asignados')).toBeInTheDocument();
    });

    it('volver a General muestra el acumulado del torneo', async () => {
      const grupo = await conTorneo();
      await userEvent.click(within(grupo).getByRole('button', { name: /Provincial/ }));
      await screen.findByText('Equipo Futbol Región 9');
      teamService.getEnrolled.mockClear();

      await userEvent.click(within(grupo).getByRole('button', { name: 'General' }));

      await waitFor(() => expect(teamService.getEnrolled).toHaveBeenCalled());
      expect(screen.queryByText('Zona A')).not.toBeInTheDocument();
    });

    it('cambiar de torneo vuelve a General', async () => {
      const grupo = await conTorneo();
      await userEvent.click(within(grupo).getByRole('button', { name: /Provincial/ }));
      await userEvent.selectOptions(screen.getAllByRole('combobox')[1], '');

      expect(await screen.findByText('Elegí un torneo para ver sus etapas')).toBeInTheDocument();
      expect(screen.queryByText('Zona A')).not.toBeInTheDocument();
    });
  
    describe('paneles por zona', () => {
      const DOS_ZONAS = {
        etapa: { id_etapa: 23, nombre: 'Provincial', modalidad: 'LIGA' },
        instancias: 2,
        filas: [
          filaEtapa(1, 'Equipo Zona A Uno'),
          filaEtapa(2, 'Equipo Zona A Dos', { posicion: 2, puntos: 3, clasificado: false }),
          filaEtapa(3, 'Equipo Zona B Uno', { id_etapa_instancia: 103, instancia_nombre: 'Zona B', instancia_estado: 'En Progreso', clasificado: false })
        ]
      };

      const conDosZonas = async () => {
        stageInstanceService.getTablaEtapa.mockResolvedValue(DOS_ZONAS);
        const grupo = await conTorneo();
        await userEvent.click(within(grupo).getByRole('button', { name: /Provincial/ }));
        return screen.findByRole('group', { name: 'Zona de la etapa' });
      };

      it('muestra un panel por zona con su resumen', async () => {
        const zonas = await conDosZonas();
        expect(within(zonas).getAllByRole('button').map(b => b.textContent)).toEqual(['Todas', 'Zona A', 'Zona B']);

        const panelA = screen.getByRole('region', { name: 'Zona A' });
        const panelB = screen.getByRole('region', { name: 'Zona B' });
        expect(within(panelA).getByText('2 equipos · 1 clasificados · 3 partidos jugados')).toBeInTheDocument();
        expect(within(panelA).getByText('Equipo Zona A Dos')).toBeInTheDocument();
        expect(within(panelB).getByText('Equipo Zona B Uno')).toBeInTheDocument();
        expect(within(panelB).getByText('En juego')).toBeInTheDocument();
      });

      it('al elegir una zona muestra solo su panel', async () => {
        const zonas = await conDosZonas();
        await userEvent.click(within(zonas).getByRole('button', { name: 'Zona B' }));

        expect(within(zonas).getByRole('button', { name: 'Zona B' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByRole('region', { name: 'Zona B' })).toBeInTheDocument();
        expect(screen.queryByRole('region', { name: 'Zona A' })).not.toBeInTheDocument();

        await userEvent.click(within(zonas).getByRole('button', { name: 'Todas' }));
        expect(screen.getByRole('region', { name: 'Zona A' })).toBeInTheDocument();
      });

      it('cambiar de etapa vuelve a todas las zonas', async () => {
        const zonas = await conDosZonas();
        await userEvent.click(within(zonas).getByRole('button', { name: 'Zona B' }));
        const etapas = screen.getByRole('group', { name: 'Etapa del torneo' });
        await userEvent.click(within(etapas).getByRole('button', { name: /Cierre/ }));
        await userEvent.click(within(etapas).getByRole('button', { name: /Provincial/ }));

        const otraVez = await screen.findByRole('group', { name: 'Zona de la etapa' });
        expect(within(otraVez).getByRole('button', { name: 'Todas' })).toHaveAttribute('aria-pressed', 'true');
      });

      it('no muestra selector de zona si la etapa tiene una sola', async () => {
        const grupo = await conTorneo();
        await userEvent.click(within(grupo).getByRole('button', { name: /Provincial/ }));
        await screen.findByText('Equipo Futbol Región 2');

        expect(screen.queryByRole('group', { name: 'Zona de la etapa' })).not.toBeInTheDocument();
      });
    });
});
});
