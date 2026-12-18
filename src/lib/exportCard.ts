import { toPng } from 'html-to-image';
import type { AssetId, CardAspect } from '../data/markets';

export function buildCardFilename(
  asset: AssetId,
  leverage: number,
  aspect: CardAspect = '16:9',
): string {
  const suffix = aspect === '4:5' ? '-4x5' : '';
  return `fable-desk-${asset.toLowerCase()}-${leverage}x${suffix}.png`;
}

export async function exportShareCardPng(
  node: HTMLElement,
  asset: AssetId,
  leverage: number,
  aspect: CardAspect,
): Promise<string> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const width = aspect === '16:9' ? 1200 : 1080;
  const height = aspect === '16:9' ? 675 : 1350;
  const pixelRatio = 2;

  const dataUrl = await toPng(node, {
    pixelRatio,
    cacheBust: true,
    backgroundColor: '#0F1115',
    width,
    height,
    style: {
      transform: 'none',
      margin: '0',
    },
  });

  const link = document.createElement('a');
  link.download = buildCardFilename(asset, leverage, aspect);
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  return dataUrl;
}
