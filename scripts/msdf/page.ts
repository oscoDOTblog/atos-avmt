// Browser half of `npm run font:msdf`: generates the AR MSDF atlas with the
// same UIKit TTFLoader and options the AR client used at runtime (ADR 0003).
import { TTFLoader } from '@pmndrs/uikit';
import { AR_CHARSET } from '../../src/clients/ar/ui/ar-charset';
import { ATLAS_OPTIONS } from '../../src/clients/ar/ui/spatial-font-options';

declare global {
  interface Window {
    msdf?: { ok: true; family: unknown; charset: string } | { ok: false; error: string };
  }
}

new TTFLoader()
  .loadAsync([{ url: '/fonts/avmt-sc-subset.otf', charset: AR_CHARSET, ...ATLAS_OPTIONS }])
  .then((family) => (window.msdf = { ok: true, family, charset: AR_CHARSET }))
  .catch((error: unknown) => (window.msdf = { ok: false, error: String(error) }));
