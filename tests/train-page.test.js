import { afterEach, describe, expect, test, vi } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import ejs from 'ejs';
import { JSDOM } from 'jsdom';

const filename = fileURLToPath(new URL('../src/views/trains.ejs', import.meta.url));
const template = await readFile(filename, 'utf8');
const script = await readFile(new URL('../public/js/trains.js', import.meta.url), 'utf8');
const html = ejs.render(template, { title: 'Trains', appVersion: 'test', NODE_ENV: 'test' }, { filename });
let dom;
const tick = async () => { await new Promise((resolve) => setTimeout(resolve, 10)); };
afterEach(() => dom?.window.close());

const result = (page = 1, totalItems = 25, name = 'Demo Train') => ({
  ok: true,
  json: async () => ({
    data: Array.from({ length: Math.max(0, Math.min(10, totalItems - (page - 1) * 10)) }, (_, i) => ({
      id: `train-${i}`, name, capacity: 100, maxSpeedKmh: 120, imageUrl: '/images/train.png'
    })),
    pagination: { page, limit: 10, totalItems, totalPages: Math.ceil(totalItems / 10),
      hasNextPage: page * 10 < totalItems, hasPreviousPage: page > 1 && totalItems > 0 }
  })
});

const start = async (fetch) => {
  dom = new JSDOM(html, { runScripts: 'outside-only', url: 'http://localhost/trains' });
  await new Promise((resolve) => dom.window.addEventListener('load', resolve, { once: true }));
  dom.window.fetch = fetch;
  dom.window.eval(script);
  dom.window.document.dispatchEvent(new dom.window.Event('DOMContentLoaded'));
  await tick();
  return dom.window.document;
};

describe('train catalogue browser behavior', () => {
  test('Apply resets the page; pagination keeps applied filters; Clear restores defaults', async () => {
    const fetch = vi.fn(async (url) => result(Number(new URL(url, 'http://localhost').searchParams.get('page'))));
    const doc = await start(fetch);
    doc.getElementById('trains-next').click();
    await tick();
    doc.getElementById('trains-q').value = ' panorama ';
    doc.getElementById('trains-power').value = 'Electric';
    doc.getElementById('trains-sort').value = 'capacity';
    doc.getElementById('trains-order').value = 'desc';
    doc.getElementById('trains-query').dispatchEvent(new dom.window.Event('submit', { cancelable: true }));
    await tick();
    let params = new URL(fetch.mock.lastCall[0], 'http://localhost').searchParams;
    expect(Object.fromEntries(params)).toEqual({ page: '1', limit: '10', q: 'panorama', powerSource: 'Electric', sort: 'capacity', order: 'desc' });
    doc.getElementById('trains-q').value = 'unsubmitted draft';
    doc.getElementById('trains-next').click();
    await tick();
    params = new URL(fetch.mock.lastCall[0], 'http://localhost').searchParams;
    expect(params.get('q')).toBe('panorama');
    expect(params.get('page')).toBe('2');
    expect(params.get('powerSource')).toBe('Electric');
    doc.getElementById('trains-clear').click();
    await tick();
    expect(Object.fromEntries(new URL(fetch.mock.lastCall[0], 'http://localhost').searchParams))
      .toEqual({ page: '1', limit: '10', sort: 'name', order: 'asc' });
    expect(doc.getElementById('trains-q').value).toBe('');
  });

  test('a late failed search cannot hide or replace a newer successful search', async () => {
    const pending = [];
    const fetch = vi.fn(async () => new Promise((resolve, reject) => pending.push({ resolve, reject })));
    const doc = await start(fetch);
    doc.getElementById('trains-q').value = 'heritage';
    doc.getElementById('trains-query').dispatchEvent(new dom.window.Event('submit', { cancelable: true }));
    doc.getElementById('trains-q').value = 'panorama';
    doc.getElementById('trains-query').dispatchEvent(new dom.window.Event('submit', { cancelable: true }));
    pending[2].resolve(result(1, 1, 'Panorama'));
    await tick();
    pending[1].reject(new Error('old request failed'));
    pending[0].resolve(result(1, 1, 'Old initial page'));
    await tick();
    expect(doc.querySelector('[data-field="name"]').textContent).toBe('Panorama');
    expect(doc.getElementById('trains-error').hidden).toBe(true);
    expect(doc.getElementById('trains-loading').hidden).toBe(true);
  });

  test('requests ten records and navigates Next/Previous without navigation', async () => {
    const fetch = vi.fn(async (url) => result(Number(new URL(url, 'http://localhost').searchParams.get('page'))));
    const doc = await start(fetch);
    expect(new URL(fetch.mock.calls[0][0], 'http://localhost').searchParams.get('limit')).toBe('10');
    expect(doc.querySelectorAll('.train-card')).toHaveLength(10);
    expect(doc.getElementById('trains-previous').disabled).toBe(true);
    doc.getElementById('trains-next').click();
    await tick();
    expect(doc.getElementById('trains-status').textContent).toContain('Page 2 of 3');
    doc.getElementById('trains-next').click();
    await tick();
    expect(doc.querySelectorAll('.train-card')).toHaveLength(5);
    expect(doc.getElementById('trains-next').disabled).toBe(true);
    doc.getElementById('trains-previous').click();
    await tick();
    expect(doc.getElementById('trains-status').textContent).toContain('Page 2 of 3');
    expect(dom.window.location.href).toBe('http://localhost/trains');
  });

  test('empty state and safe text rendering', async () => {
    const doc = await start(vi.fn(async () => result(1, 0)));
    expect(doc.getElementById('trains-empty').hidden).toBe(false);
    expect(doc.getElementById('trains-status').textContent).toBe('0 trains');
    expect(doc.getElementById('trains-next').disabled).toBe(true);
    dom.window.close();
    const populated = await start(vi.fn(async () => result(1, 1, '<img src=x onerror=alert(1)>')));
    expect(populated.querySelector('[data-field="name"]').textContent).toBe('<img src=x onerror=alert(1)>');
    expect(populated.querySelector('[data-field="name"] img')).toBeNull();
  });

  test.each(['network', 'http', 'malformed'])('handles %s failure and retries', async (failure) => {
    const fetch = vi.fn(async () => {
      if (failure === 'network') throw new Error('offline');
      if (failure === 'http') return { ok: false };
      return { ok: true, json: async () => ({}) };
    });
    const doc = await start(fetch);
    expect(doc.getElementById('trains-loading').hidden).toBe(true);
    expect(doc.getElementById('trains-error').hidden).toBe(false);
    expect(doc.querySelectorAll('.train-card')).toHaveLength(0);
    fetch.mockImplementation(async () => result());
    doc.getElementById('trains-retry').click();
    await tick();
    expect(doc.querySelectorAll('.train-card')).toHaveLength(10);
    expect(doc.getElementById('trains-error').hidden).toBe(true);
  });

  test('ignores an older response when requests overlap', async () => {
    const pending = [];
    const fetch = vi.fn(async () => new Promise((resolve) => pending.push(resolve)));
    const doc = await start(fetch);
    doc.getElementById('trains-retry').dispatchEvent(new dom.window.Event('click'));
    pending[1](result(1, 1, 'Newest'));
    await tick();
    pending[0](result(1, 1, 'Old'));
    await tick();
    expect(doc.querySelector('[data-field="name"]').textContent).toBe('Newest');
    expect(doc.getElementById('trains-loading').hidden).toBe(true);
  });

  test('recovers to the last available page when results shrink', async () => {
    const fetch = vi.fn(async () => result());
    const doc = await start(fetch);
    fetch.mockImplementation(async (url) => result(Number(new URL(url, 'http://localhost').searchParams.get('page')), 5));
    doc.getElementById('trains-next').click();
    await tick();
    expect(doc.getElementById('trains-status').textContent).toBe('Page 1 of 1 (5 trains)');
    expect(doc.querySelectorAll('.train-card')).toHaveLength(5);
  });
});
