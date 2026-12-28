import type { Quality } from './render/view';

/** Подбирает графику под видеокарту: без неё (программная отрисовка) высокие настройки не запускаются за разумное время. */
export function suggestQuality(): Quality {
  if (matchMedia('(pointer: coarse)').matches) return 'low';
  try {
    const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return 'low';
    const info = gl.getExtension('WEBGL_debug_renderer_info'), name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)) return 'low';
    return /nvidia|geforce|radeon rx|apple m\d|apple gpu/i.test(name) ? 'high' : 'medium';
  } catch { return 'low'; }
}
