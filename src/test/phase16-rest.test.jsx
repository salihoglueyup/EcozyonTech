import { readFileSync } from 'node:fs';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, act, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import * as THREE from 'three';
import { AppProvider } from '@/app/providers/AppProvider';
import { ToastProvider } from '@/shared/ui/Toast';
import { WorldGlobe } from '@/shared/3d/WorldGlobe';
import { firstVisibleHit } from '@/shared/3d/pick';
import { DashboardPreview } from '@/features/dashboard';
import { AboutBento } from '@/features/about';
import { BentoForm } from '@/features/contact';
import { CITIES } from '@/core/data/cities';
import { ECO_I18N } from '@/core/i18n/dictionary';

// jsdom has no WebGL: keep real three.js and swap only the renderer, which
// hands the test the scene it was asked to draw.
const drawn = vi.hoisted(() => ({ scene: null }));
vi.mock('three', async (original) => ({
  ...(await original()),
  WebGLRenderer: class {
    constructor() { this.domElement = document.createElement('canvas'); }
    setPixelRatio() {}
    setSize() {}
    setClearColor() {}
    render(scene) { drawn.scene = scene; }
    dispose() {}
  },
}));

const t = ECO_I18N.tr;
const mount = (ui, url = '/') =>
  render(
    <AppProvider>
      <ToastProvider>
        <MemoryRouter initialEntries={[url]}>{ui}</MemoryRouter>
      </ToastProvider>
    </AppProvider>,
  );

const realMatchMedia = window.matchMedia;
afterEach(() => { window.matchMedia = realMatchMedia; vi.useRealTimers(); });

const count = (test) => { let n = 0; drawn.scene.traverseVisible((o) => { if (test(o)) n += 1; }); return n; };

describe('F16.11 globe picking', () => {
  const ball = (z, visible = true, radius = 0.05) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(radius), new THREE.MeshBasicMaterial());
    m.position.z = z;
    m.visible = visible;
    m.updateMatrixWorld();
    return m;
  };
  const ray = new THREE.Raycaster(new THREE.Vector3(0, 0, 5), new THREE.Vector3(0, 0, -1));

  it('skips hidden markers and the far side', () => {
    const body = ball(0, true, 1.6);
    const hidden = ball(1.7, false);
    const behind = ball(-1.7);
    const front = ball(1.7);
    expect(firstVisibleHit(ray, body, [hidden, behind])).toBeNull();
    expect(firstVisibleHit(ray, body, [front, behind])).toBe(front);
  });
});

describe('F16.12-13 globe layers', () => {
  const globe = (props) => <WorldGlobe layers={{ active: true, arcs: true }} timeYear={2026} {...props} />;

  it('adds no selection ring under reduced motion', () => {
    window.matchMedia = (query) => ({ matches: query.includes('reduce'), media: query, addEventListener() {}, removeEventListener() {} });
    const view = render(globe({ selected: null }));
    view.rerender(globe({ selected: CITIES[0] }));
    expect(count((o) => o.geometry?.type === 'RingGeometry')).toBe(0);
  });

  it('draws arcs only to cities that exist in the chosen year', () => {
    const arcs = () => count((o) => o.type === 'Line' && o.userData.phase !== undefined);
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
    const view = render(globe());
    const all = arcs();
    view.rerender(globe({ timeYear: 2023 }));
    act(() => { vi.advanceTimersByTime(50); });
    expect(all).toBeGreaterThan(0);
    expect(arcs()).toBe(0);
  });
});

describe('F16.14-17 dashboard and map texts', () => {
  const open = () => mount(<DashboardPreview t={t} lang="tr" />);

  it('has no sidebar button that does nothing', () => {
    open();
    for (const name of ['Karbon bütçesi', 'ESG raporu']) expect(screen.queryByRole('button', { name })).toBeNull();
  });

  it('resets the age of the data on refresh', () => {
    vi.useFakeTimers();
    open();
    fireEvent.click(screen.getByRole('button', { name: 'DURDU' }));
    act(() => { vi.advanceTimersByTime(8000); });
    expect(document.body.textContent).not.toContain('Son güncel: 0s');
    fireEvent.click(screen.getByRole('button', { name: 'Yenile' }));
    expect(document.body.textContent).toContain('Son güncel: 0s');
  });

  it('shows translated device states and the real city count', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Cihazlar' }));
    expect(screen.queryByText('online')).toBeNull();
    expect(screen.getAllByText('çevrimiçi').length).toBeGreaterThan(0);
    expect(document.body.textContent).toContain(`${CITIES.length} şehir`);
  });

  it('does not call sample data live, and translates the city panel', () => {
    expect(t.dash.sub).not.toContain('canlı veri');
    const src = readFileSync('src/features/impact-map/index.jsx', 'utf8');
    for (const fixed of ['Renewable mix', '"Wind"', '"Grid"', '>PARTNER<']) expect(src).not.toContain(fixed);
  });
});

describe('F16.18-19 contact form', () => {
  it('prefills the message from the calculator', () => {
    mount(<BentoForm t={t} lang="tr" />, '/contact?from=calculator&car=200&kwh=300&meat=5');
    expect(screen.getByRole('textbox', { name: /mesaj/i }).value).toContain('karbon ayak izimi');
  });

  it('says what is missing when sent empty', () => {
    mount(<BentoForm t={t} lang="tr" />);
    fireEvent.submit(screen.getByRole('textbox', { name: /mesaj/i }).closest('form'));
    expect(screen.getByRole('alert')).toHaveTextContent(t.contact.missing);
    expect(screen.getByRole('textbox', { name: /mesaj/i })).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('F16.20 team card dialog', () => {
  it('names the dialog and its close button', () => {
    mount(<AboutBento t={t} lang="tr" />);
    const member = t.about.team.members[0];
    fireEvent.click(screen.getByRole('button', { name: new RegExp(member.name) }));
    const dialog = screen.getByRole('dialog', { name: member.name });
    expect(within(dialog).getByRole('button', { name: t.a11y.close })).toBeInTheDocument();
  });
});

describe('F16.24 partner country figure', () => {
  it('matches the countries with a partner on the map', () => {
    const n = new Set(CITIES.filter((c) => c.partner).map((c) => c.country)).size;
    for (const lang of ['tr', 'en']) {
      expect(JSON.stringify(ECO_I18N[lang].metrics)).toContain(lang === 'tr' ? `${n} ülkede aktif` : `Active in ${n} countries`);
    }
  });
});
