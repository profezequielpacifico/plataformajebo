import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';

const raiz = resolve(__dirname, '..');
const html = readFileSync(resolve(raiz, 'index.html'), 'utf8');
const head = new DOMParser().parseFromString(html, 'text/html').head;

const enlace = (selector) => head.querySelector(selector)?.getAttribute('href');

describe('favicon del sistema', () => {
  it.each([
    ['link[rel="icon"][type="image/svg+xml"]', '/favicon.svg'],
    ['link[rel="icon"][sizes="32x32"]', '/favicon.ico'],
    ['link[rel="apple-touch-icon"]', '/apple-touch-icon.png'],
    ['link[rel="icon"][type="image/png"][sizes="192x192"]', '/favicon-192.png']
  ])('declara %s apuntando a %s y el archivo existe', (selector, ruta) => {
    expect(enlace(selector)).toBe(ruta);
    expect(existsSync(resolve(raiz, 'public', ruta.slice(1)))).toBe(true);
  });

  it('el icono para buscadores es un PNG de 192 por 192', () => {
    const png = readFileSync(resolve(raiz, 'public', 'favicon-192.png'));
    expect(png.subarray(1, 4).toString('ascii')).toBe('PNG');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([192, 192]);
  });

  it('no deja un icono vacio en linea', () => {
    expect(head.querySelector('link[rel="icon"][href^="data:"]')).toBeNull();
  });
});
