//#region Imports

import { readFileSync, statSync, writeFileSync } from 'node:fs';
import dvd, { parseCDScript } from 'dvdrw';
import type { DVDOptions } from 'dvdrw';
import { createSpinner } from '../utils/spinner';
import { formatFromPath, writeVideo } from '../video';


//#region Types

interface RenderArgs {
  file: string;
  output?: string;
  verbose?: boolean;
  loop?: boolean;
  'pause-at-end'?: number;
  'loop-pause'?: number;
  'fade-duration'?: number;
  'rewind-speed'?: number;
  fps?: number;
  'loop-style'?: 'loop' | 'reverse' | 'rewind' | 'fade';
  optimize?: boolean;
  legacy?: boolean;
  'custom-glyphs'?: boolean;
  'playback-speed'?: number;
  loops?: number;
  'font-file'?: string;
  quality?: 'low' | 'medium' | 'high';
  // CLI overrides for executor options
  width?: number;
  height?: number;
  title?: string;
  theme?: string;
  'font-size'?: number;
  'line-height'?: number;
  template?: string;
  padding?: number;
  'border-radius'?: number;
  'border-color'?: string;
  'border-width'?: number;
  'font-family'?: string;
  watermark?: string;
  seed?: string;
  'cursor-style'?: string;
  'cursor-color'?: string;
  'cursor-blink'?: boolean;
  'header-background'?: string;
  'header-height'?: number;
  'header-border'?: boolean;
  'header-border-color'?: string;
  'header-border-width'?: number;
  'footer-background'?: string;
  'footer-height'?: number;
  'footer-border'?: boolean;
  'footer-border-color'?: string;
  'footer-border-width'?: number;
  'letter-spacing'?: number;
  background?: string;
  'background-padding'?: number | string;
  'background-radius'?: number;
  effects?: DVDOptions['effects'];
}


//#region Executor Options Builder

const buildExecutorOptions = (args: RenderArgs): Partial<DVDOptions> => {
  const options: Partial<DVDOptions> = {};

  if (args.width !== undefined) options.width = args.width;
  if (args.height !== undefined) options.height = args.height;
  if (args['font-size'] !== undefined) options.fontSize = args['font-size'];
  if (args['line-height'] !== undefined) options.lineHeight = args['line-height'];
  if (args.title !== undefined) options.title = args.title;
  if (args.template !== undefined) options.template = args.template as 'macos' | 'windows' | 'minimal';
  if (args.theme !== undefined) options.theme = args.theme;
  if (args.padding !== undefined) options.padding = args.padding;
  if (args['border-radius'] !== undefined) options.borderRadius = args['border-radius'];
  if (args['border-color'] !== undefined) options.borderColor = args['border-color'];
  if (args['border-width'] !== undefined) options.borderWidth = args['border-width'];
  if (args['font-family'] !== undefined) options.fontFamily = args['font-family'];
  if (args.watermark !== undefined) options.watermark = args.watermark;
  if (args.seed !== undefined) options.seed = args.seed;
  if (args['cursor-style'] !== undefined) options.cursorStyle = args['cursor-style'];
  if (args['cursor-color'] !== undefined) options.cursorColor = args['cursor-color'];
  if (args['cursor-blink'] !== undefined) options.cursorBlink = args['cursor-blink'];
  if (args['header-background'] !== undefined) options.headerBackground = args['header-background'];
  if (args['header-height'] !== undefined) options.headerHeight = args['header-height'];
  if (args['header-border'] !== undefined) options.headerBorder = args['header-border'];
  if (args['header-border-color'] !== undefined) options.headerBorderColor = args['header-border-color'];
  if (args['header-border-width'] !== undefined) options.headerBorderWidth = args['header-border-width'];
  if (args['footer-background'] !== undefined) options.footerBackground = args['footer-background'];
  if (args['footer-height'] !== undefined) options.footerHeight = args['footer-height'];
  if (args['footer-border'] !== undefined) options.footerBorder = args['footer-border'];
  if (args['footer-border-color'] !== undefined) options.footerBorderColor = args['footer-border-color'];
  if (args['footer-border-width'] !== undefined) options.footerBorderWidth = args['footer-border-width'];
  if (args['letter-spacing'] !== undefined) options.letterSpacing = args['letter-spacing'];
  if (args.background !== undefined) options.background = args.background;
  if (args['background-padding'] !== undefined) options.backgroundPadding = args['background-padding'];
  if (args['background-radius'] !== undefined) options.backgroundRadius = args['background-radius'];
  if (args['playback-speed'] !== undefined) options.playbackSpeed = args['playback-speed'];
  if (args.effects !== undefined) options.effects = args.effects;

  return options;
};


//#region Command Coloring

const getCommandColor = (description: string): string => {
  const cmdType = description.split(/[\s\x1b]/)[0];
  const colors: Record<string, string> = {
    Type: '\x1b[36m',
    Enter: '\x1b[33m',
    Sleep: '\x1b[35m',
    Backspace: '\x1b[31m',
    Left: '\x1b[34m',
    Right: '\x1b[34m',
    Up: '\x1b[34m',
    Down: '\x1b[34m',
    Tab: '\x1b[32m',
    Space: '\x1b[32m',
    Screenshot: '\x1b[93m',
    Copy: '\x1b[96m',
    Paste: '\x1b[96m',
  };
  return colors[cmdType] || '\x1b[37m';
};


//#region Render Command

export const renderCommand = async (args: RenderArgs): Promise<void> => {
  const fileName = args.file.split('/').pop() || args.file;
  const spinner = createSpinner(`\x1b[37mExecuting\x1b[0m ${fileName}`);

  if (!args.verbose) {
    spinner.start();
  }

  try {
    // Load and parse .cd file
    let cdScript: string;
    try {
      cdScript = readFileSync(args.file, 'utf-8');
    } catch (err) {
      if (err instanceof Error && 'code' in err && (err as NodeJS.ErrnoException).code === 'ENOENT') {
        throw new Error(`CD file not found: ${args.file}`);
      }
      throw err;
    }

    const script = parseCDScript(cdScript);

    const actionCommandCount = script.commands.filter(
      (cmd) => !['Output', 'Require', 'Set', 'Env', 'Comment'].includes(cmd.type)
    ).length;

    if (args.verbose) {
      console.log(`Loaded ${actionCommandCount} commands from ${args.file}`);
    }

    let outputPath = args.output || script.output || args.file.replace(/\.cd$/, '.svg');
    // A video extension picks the video pipeline; anything else is still
    // coerced to .svg so `-o out` keeps working the way it always has.
    const videoFormat = formatFromPath(outputPath);
    if (!videoFormat && !outputPath.endsWith('.svg')) {
      outputPath += '.svg';
    }

    if (script.requirements.length > 0 && args.verbose) {
      console.log(`Requirements specified: ${script.requirements.join(', ')}`);
    }

    const executorOptions = buildExecutorOptions(args);

    // Call dvd lib's high-level API
    const result = await dvd(cdScript, {
      ...executorOptions,
      smil: args.legacy,
      optimize: args.optimize,
      customGlyphs: args['custom-glyphs'],
      fps: args.fps,
      loop: args.loop,
      loopStyle: args['loop-style'],
      loopPause: args['loop-pause'],
      pauseAtEnd: args['pause-at-end'],
      fadeDuration: args['fade-duration'],
      rewindSpeed: args['rewind-speed'],
      onProgress: (current: number, total: number, description?: string) => {
        const colorCode = description ? getCommandColor(description) : '';
        const descText = description ? ` \x1b[1m${colorCode}${description}\x1b[0m` : '';
        if (args.verbose) {
          console.log(`\x1b[37mExecuting\x1b[0m \x1b[2mcommand ${current}/${total}\x1b[0m${descText}`);
        } else {
          spinner.update(`\x1b[37mExecuting\x1b[0m \x1b[2m${fileName} (${current}/${total})\x1b[0m${descText}`);
        }
      },
    });

    const green = '\x1b[32m';
    const white = '\x1b[37m';
    const lightBlue = '\x1b[94m';
    const lightPink = '\x1b[95m';
    const lightOrange = '\x1b[38;5;215m';
    const limeGreen = '\x1b[92m';
    const dim = '\x1b[2m';
    const reset = '\x1b[0m';

    if (videoFormat) {
      if (!args.verbose) {
        spinner.update(`\x1b[37mEncoding\x1b[0m \x1b[2m${videoFormat}\x1b[0m`);
      }

      const video = await writeVideo({
        frameData: result.frameData,
        emitter: result.emitter,
        output: outputPath,
        format: videoFormat,
        fps: args.fps,
        loops: args.loops,
        // Mirrors the SVG default so a video ends on a readable final
        // frame instead of cutting the instant the animation lands.
        pauseAtEnd: args['pause-at-end'] ?? 1000,
        fontFile: args['font-file'],
        quality: args.quality,
        // From the render, not the args: a `Set Effects` line in the script
        // has to reach the video the same way it reached the SVG.
        effects: result.effects,
        onProgress: (done, total) => {
          if (args.verbose) return;
          spinner.update(
            `\x1b[37mEncoding\x1b[0m \x1b[2m${videoFormat} (${done}/${total})\x1b[0m`,
          );
        },
      });

      const videoSizeKB = (statSync(outputPath).size / 1024).toFixed(2);
      const videoDuration = (video.durationMs / 1000).toFixed(2) + 's';
      const lines = [
        `${green}✓${reset} ${white}Created${reset} ${lightBlue}${outputPath}${reset}`,
        `  ${dim}├─${reset} ${lightPink}${video.frameCount}${reset}${dim} frames @ ${video.fps}fps${reset}`,
        `  ${dim}├─${reset} ${lightOrange}${videoDuration}${reset}${dim} duration${reset}`,
        `  ${dim}├─${reset} ${white}${video.width}x${video.height}${reset}`,
        `  ${dim}└─${reset} ${limeGreen}${videoSizeKB}KB${reset}`,
      ];
      if (args.verbose) {
        console.log(`\n${lines.join('\n')}`);
      } else {
        spinner.successMultiline(lines);
      }
      return;
    }

    writeFileSync(outputPath, result.svg, 'utf-8');

    const sizeKB = (Buffer.byteLength(result.svg, 'utf-8') / 1024).toFixed(2);
    const durationStr = (result.metadata.duration / 1000).toFixed(2) + 's';

    if (args.verbose) {
      console.log(`\n${green}✓${reset} ${white}Created${reset} ${lightBlue}${outputPath}${reset}`);
      console.log(`  ${dim}├─${reset} ${lightPink}${result.metadata.frameCount}${reset}${dim} frames${reset}`);
      console.log(`  ${dim}├─${reset} ${lightOrange}${durationStr}${reset}${dim} duration${reset}`);
      console.log(`  ${dim}└─${reset} ${limeGreen}${sizeKB}KB${reset}${dim} optimized${reset}`);
    } else {
      spinner.successMultiline([
        `${green}✓${reset} ${white}Created${reset} ${lightBlue}${outputPath}${reset}`,
        `  ${dim}├─${reset} ${lightPink}${result.metadata.frameCount}${reset}${dim} frames${reset}`,
        `  ${dim}├─${reset} ${lightOrange}${durationStr}${reset}${dim} duration${reset}`,
        `  ${dim}└─${reset} ${limeGreen}${sizeKB}KB${reset}${dim} optimized${reset}`,
      ]);
    }
  } catch (err) {
    if (!args.verbose) {
      spinner.fail('Failed to render CD');
    }
    throw err;
  }
};
