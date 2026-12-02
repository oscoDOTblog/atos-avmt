// Spatial-UI Chinese font probe (docs/adr/0003-chinese-font.md).
// UIKit's default MSDF font (Inter) has no CJK glyphs, so the AR client
// generates an MSDF atlas at runtime from the bundled Noto Sans SC subset.
// Production should pre-generate the atlas; this is an M0 technical probe.

import { UIKit } from '@iwsdk/core';
import { AR_CHARSET } from './ar-charset.js';

let pending: Promise<UIKit.FontFamilies> | null = null;

/**
 * Generated once per page and reused across AR enter/exit cycles. The result
 * is keyed by the font's internal family name (one family, one weight).
 */
export function loadArFont(): Promise<UIKit.FontFamilies> {
  pending ??= new UIKit.TTFLoader()
    .loadAsync([
      {
        url: `${import.meta.env.BASE_URL}fonts/avmt-sc-subset.otf`,
        charset: AR_CHARSET,
        textureSize: [1024, 1024],
      },
    ])
    .catch((error: unknown) => {
      pending = null;
      throw error;
    });
  return pending;
}
