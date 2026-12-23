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

/**
 * Draws the card as it is at the moment of the call. The copy is taken before the first wait, so a change of asset
 * while fonts load cannot put other numbers on it.
 */
export async function exportShareCardPng(
  node: HTMLElement,
  filename: string,
  aspect: CardAspect,
): Promise<string> {
  const frozen = node.cloneNode(true) as HTMLElement;
  frozen.removeAttribute('data-testid');
  const holder = document.createElement('div');
  holder.setAttribute('aria-hidden', 'true');
  holder.style.cssText =
    'position:fixed;top:0;left:0;width:0;height:0;overflow:hidden;pointer-events:none;z-index:-1';
  holder.appendChild(frozen);
  document.body.appendChild(holder);

  try {
    await document.fonts?.ready;
    const dataUrl = await toPng(frozen, {
      pixelRatio: 2,
      cacheBust: true,
      backgroundColor: '#0F1115',
      width: aspect === '16:9' ? 1200 : 1080,
      height: aspect === '16:9' ? 675 : 1350,
      style: {
        transform: 'none',
        margin: '0',
      },
    });

    const link = document.createElement('a');
    link.download = filename;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return dataUrl;
  } finally {
    holder.remove();
  }
}
