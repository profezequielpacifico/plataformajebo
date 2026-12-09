import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';

const raiz = resolve(__dirname, '..', '..');
const html = readFileSync(resolve(raiz, 'index.html'), 'utf8');
const head = new DOMParser().parseFromString(html, 'text/html').head;

const enlace = (selector) => head.querySelector(selector)?.getAttribute('href');

describe('favicon del fixture', () => {
  it.each([
    ['link[rel="icon"][type="image/svg+xml"]', '/favicon.svg'],
    ['link[rel="icon"][sizes="32x32"]', '/favicon.ico'],
    ['link[rel="apple-touch-icon"]', '/apple-touch-icon.png']
  ])('declara %s apuntando a %s y el archivo existe', (selector, ruta) => {
    expect(enlace(selector)).toBe(ruta);
    expect(existsSync(resolve(raiz, 'public', ruta.slice(1)))).toBe(true);
  });

  it('no deja un icono vacio en linea', () => {
    expect(head.querySelector('link[rel="icon"][href^="data:"]')).toBeNull();
  });
});
