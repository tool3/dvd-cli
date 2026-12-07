//#region Imports

import { Resvg, type ResvgRenderOptions } from '@resvg/resvg-js';


//#region Overview

/**
 * Rasterize the static per-frame SVGs the lib's `planVideo()` produces.
 *
 * Node has no built-in way to turn vectors into pixels, and ffmpeg ships no
 * SVG decoder unless it happened to be built against librsvg (most builds,
 * including Homebrew's, are not). resvg is a regular dependency because it
 * ships prebuilt per-platform binaries — no node-gyp, no cairo, no system
 * librsvg — so `npx dvdrw-cli` renders video with zero extra setup.
 */


//#region Font Resolution

/**
 * The emitted SVG asks for `ui-monospace, SFMono-Regular, monospace`.
 * `ui-monospace` is a CSS system keyword that no font database resolves,
 * and `SFMono-Regular` is a PostScript name that isn't installed as a
 * normal family, so in practice everything lands on the generic
 * `monospace` — which resvg only maps to something real if we tell it
 * what that is. Left unset, text silently renders in a proportional
 * fallback and the whole grid alignment falls apart.
 */
const platformMonospace = (): string => {
  switch (process.platform) {
    case 'darwin':
      return 'Menlo';
    case 'win32':
      return 'Consolas';
    default:
      return 'DejaVu Sans Mono';
  }
};

export interface RasterizerOptions {
  /** Extra font files to load (e.g. the exact face the SVG names). */
  fontFiles?: string[];
  /** Family to resolve generic `monospace` to. Defaults per platform. */
  monospaceFamily?: string;
}

export interface RasterFrame {
  /** Raw RGBA pixels. */
  pixels: Buffer;
  width: number;
  height: number;
}

export type Rasterizer = (svg: string) => RasterFrame;


//#region Rasterizer

/**
 * Build a reusable rasterizer that returns raw RGBA pixels.
 *
 * RGBA rather than PNG on purpose: these frames go straight into ffmpeg's
 * `rawvideo` demuxer, so encoding a PNG here just to have ffmpeg decode it
 * again would be pure overhead on every single frame.
 */
export const createRasterizer = (
  options: RasterizerOptions = {},
): Rasterizer => {
  const monospaceFamily = options.monospaceFamily ?? platformMonospace();

  const resvgOptions: ResvgRenderOptions = {
    // Render at the SVG's own intrinsic size. Pinning a width here would
    // rescale any frame whose real canvas differs from what the caller
    // expected — and it routinely does, because background padding and
    // watermarks grow the canvas beyond the requested terminal size.
    fitTo: { mode: 'original' },
    font: {
      loadSystemFonts: true,
      fontFiles: options.fontFiles,
      monospaceFamily,
      defaultFontFamily: monospaceFamily,
    },
    // resvg warns on every unresolved family; with one frame per 33ms that
    // would bury the progress output.
    logLevel: 'off',
  };

  return (svg: string): RasterFrame => {
    const rendered = new Resvg(svg, resvgOptions).render();
    return {
      pixels: rendered.pixels,
      width: rendered.width,
      height: rendered.height,
    };
  };
};
