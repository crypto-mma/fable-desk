// @vitest-environment happy-dom
import { toPng } from 'html-to-image';
import { afterEach, expect, it, vi } from 'vitest';
import { buildCardFilename, exportShareCardPng } from '../lib/exportCard';

vi.mock('html-to-image', () => ({ toPng: vi.fn(async () => 'data:image/png;base64,AAAA') }));

afterEach(() => vi.restoreAllMocks());

it('saves the card as it was when Save was pressed, even if the page changes while fonts load', async () => {
  let fontsLoaded = () => {};
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { ready: new Promise<void>((resolve) => (fontsLoaded = resolve)) },
  });
  let saved = '';
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    saved = this.download;
  });
  const drawn: string[] = [];
  vi.mocked(toPng).mockImplementation(async (node) => {
    drawn.push(node.textContent ?? '');
    return 'data:image/png;base64,AAAA';
  });

  document.body.innerHTML = '<div id="card">10x BTC LONG: 33%</div>';
  const card = document.getElementById('card')!;
  const done = exportShareCardPng(card, buildCardFilename('BTC', 10, '16:9'), '16:9');
  card.textContent = '10x SOXL LONG: -';
  fontsLoaded();
  await done;

  expect(drawn).toEqual(['10x BTC LONG: 33%']);
  expect(saved).toBe('fable-desk-btc-10x.png');
  expect(document.body.children).toHaveLength(1); // the copy is gone again
});
