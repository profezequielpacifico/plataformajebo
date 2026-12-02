jest.mock('../../src/config/knex', () => jest.fn());

const etapaInstanciaService = require('../../src/services/etapa-instancia.service');
const { BusinessError } = require('../../src/utils/errors');

const REGIONES = new Set([1, 2, 3, 4, 5, 6]);
const validar = (zonas) => etapaInstanciaService._validarZonasPorRegion(zonas, REGIONES);

describe('registro de zonas por region', () => {
  it('acepta zonas con regiones distintas y normaliza los ids', () => {
    expect(validar([
      { nombre: ' Zona A ', regiones: ['1', 3, 3] },
      { nombre: 'Zona B', regiones: [2, 4] }
    ])).toEqual([
      { nombre: 'Zona A', regiones: [1, 3] },
      { nombre: 'Zona B', regiones: [2, 4] }
    ]);
  });

  it('rechaza una region repetida en dos zonas', () => {
    expect(() => validar([
      { nombre: 'Zona A', regiones: [1, 2] },
      { nombre: 'Zona B', regiones: [2] }
    ])).toThrow('La región 2 está en "Zona A" y en "Zona B"');
  });

  it('rechaza nombres repetidos', () => {
    expect(() => validar([
      { nombre: 'Zona A', regiones: [1] },
      { nombre: 'Zona A', regiones: [2] }
    ])).toThrow(BusinessError);
  });

  it('rechaza una zona sin regiones', () => {
    expect(() => validar([{ nombre: 'Zona A', regiones: [] }])).toThrow('La zona "Zona A" no tiene regiones');
  });

  it('rechaza una region inexistente', () => {
    expect(() => validar([{ nombre: 'Zona A', regiones: [99] }])).toThrow('La región 99 no existe');
  });

  it('rechaza una lista vacia', () => {
    expect(() => validar([])).toThrow('Cargá al menos una zona');
  });
});
