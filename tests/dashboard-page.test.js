import { readFile } from 'node:fs/promises';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { JSDOM } from 'jsdom';
import ejs from 'ejs';

const script = await readFile(new URL('../public/js/dashboard.js', import.meta.url), 'utf8');
const filename = new URL('../src/views/dashboard.ejs', import.meta.url);
const template = await readFile(filename, 'utf8');
const page = ejs.render(template, {
  title: 'My Dashboard', user: { displayName: 'Alex' }, isLoggedIn: true, isAdmin: false,
  NODE_ENV: 'production', appVersion: '1.0.0'
}, { filename: filename.pathname.replace(/^\/([A-Za-z]:)/, '$1') });
let dom;

afterEach(() => dom?.window.close());

const openPage = (fetch) => {
  dom = new JSDOM(page, { runScripts: 'outside-only', url: 'http://localhost/dashboard' });
  dom.window.fetch = fetch;
  dom.window.eval(script);
  return dom.window.document;
};

const settled = async (doc) => vi.waitFor(() => {
  expect(doc.querySelector('#dashboard-bookings').getAttribute('aria-busy')).toBe('false');
});

const response = (bookings) => ({ ok: true, status: 200, json: async () => ({ bookings }) });

describe('dashboard client', () => {
  test('loads through the authenticated API and renders values as text', async () => {
    let finish;
    const fetch = vi.fn(() => new Promise((resolve) => { finish = resolve; }));
    const doc = openPage(fetch);
    expect(doc.querySelector('#dashboard-status').textContent).toContain('Loading');
    expect(doc.querySelector('#dashboard-bookings').getAttribute('aria-busy')).toBe('true');
    finish(response([{ id: '<img src=x onerror=alert(1)>', tripId: '<script>bad()</script>', scheduleId: 11, ticketClass: 'standard', selectedDay: 'monday' }]));
    await settled(doc);
    expect(fetch).toHaveBeenCalledWith('/api/dashboard/bookings', expect.objectContaining({ credentials: 'same-origin', cache: 'no-store' }));
    expect(doc.querySelectorAll('#dashboard-bookings article')).toHaveLength(1);
    expect(doc.querySelector('#dashboard-bookings').textContent).toContain('<script>bad()</script>');
    expect(doc.querySelector('#dashboard-bookings img, #dashboard-bookings script')).toBeNull();
    expect(doc.querySelector('#dashboard-status').textContent).toBe('');
    expect(dom.window.location.pathname).toBe('/dashboard');
  });

  test('shows a useful empty result', async () => {
    const doc = openPage(vi.fn(async () => response([])));
    await settled(doc);
    expect(doc.querySelector('#dashboard-status').textContent).toContain('No bookings');
    expect(doc.querySelector('#dashboard-bookings').children).toHaveLength(0);
    expect(doc.querySelector('#dashboard-retry').hidden).toBe(true);
  });

  test('recovers from a rejected fetch through the retry button', async () => {
    const fetch = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(response([{ id: 'RECOVERED' }]));
    const doc = openPage(fetch);
    await settled(doc);
    expect(doc.querySelector('#dashboard-status').textContent).toContain('Unable to load');
    expect(doc.querySelector('#dashboard-retry').hidden).toBe(false);
    expect(doc.querySelector('#dashboard-bookings').children).toHaveLength(0);
    doc.querySelector('#dashboard-retry').click();
    await settled(doc);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(doc.querySelector('#dashboard-bookings').textContent).toContain('RECOVERED');
    expect(doc.querySelector('#dashboard-retry').hidden).toBe(true);
  });

  test('handles an expired session without rendering data', async () => {
    const doc = openPage(vi.fn(async () => ({ ok: false, status: 401 })));
    await settled(doc);
    expect(doc.querySelector('#dashboard-status').textContent).toContain('session has ended');
    expect(doc.querySelector('#dashboard-login').hidden).toBe(false);
    expect(doc.querySelector('#dashboard-login').getAttribute('href')).toBe('/login');
    expect(doc.querySelector('#dashboard-retry').hidden).toBe(true);
  });

  test.each([403, 500])('handles an HTTP %i response', async (status) => {
    const doc = openPage(vi.fn(async () => ({ ok: false, status })));
    await settled(doc);
    expect(doc.querySelector('#dashboard-status').textContent).toContain('Unable to load');
    expect(doc.querySelector('#dashboard-retry').hidden).toBe(false);
    expect(doc.querySelector('#dashboard-bookings').children).toHaveLength(0);
  });

  test.each([null, {}, [{ id: 'VALID' }, null]])('rejects malformed booking data without partial rendering: %j', async (data) => {
    const doc = openPage(vi.fn(async () => response(data)));
    await settled(doc);
    expect(doc.querySelector('#dashboard-retry').hidden).toBe(false);
    expect(doc.querySelector('#dashboard-bookings').children).toHaveLength(0);
  });
});
