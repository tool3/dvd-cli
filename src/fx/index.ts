import { existsSync, readFileSync } from 'node:fs';
import { toMotion, withMotion } from './motion';
import { build, parseSpec, readConfig } from './spec';
import type { Effect, EffectsConfig, VctrfxSettings } from 'vctrfx';
import type { EffectArgs, EffectSpec } from './types';

export { describeEffects } from './list';
export type { EffectArgs } from './types';

const splitNames = (raw: string | readonly string[]): readonly string[] =>
  [raw]
    .flat()
    .flatMap((value) => String(value).split(','))
    .map((name) => name.trim())
    .filter((name) => name.length > 0);

export const EFFECT_OPTIONS = {
  effect: {
    alias: 'e',
    type: 'array',
    nargs: 1,
    describe: 'Effect to apply, repeatable and order preserving. name or name:key=value,key=value',
  },
  preset: {
    alias: 'p',
    type: 'array',
    nargs: 1,
    describe: 'Effect preset to apply, repeatable',
  },
  'effects-config': {
    type: 'string',
    describe: 'JSON file holding the effect stack',
  },
  animate: {
    alias: 'a',
    type: 'boolean',
    describe: 'Animate every animatable effect inside the presets. Inline effects opt in with name:animate',
  },
  'no-animate': {
    type: 'string',
    describe: 'Comma separated effects to keep still, e.g. "scanlines,grain". Bare, it forces a still frame',
    coerce: splitNames,
  },
  clip: {
    type: 'string',
    choices: ['shape', 'none'],
    describe: "Trim effects to the artwork's own frame so its silhouette is untouched (default: shape)",
  },
  'effects-seed': {
    type: 'string',
    describe: 'Seed for every random decision in the effects, so output is reproducible',
  },
} as const;

export const EFFECT_OPTION_NAMES = Object.keys(EFFECT_OPTIONS);

const NO_ANIMATE = '--no-animate';

const isNoAnimateValue = (token: string | undefined): token is string =>
  token !== undefined && !token.startsWith('-') && !existsSync(token);

// yargs reads a bare --no-animate as the negation of --animate, so it is folded into --no-animate=<value> first.
export const withNoAnimateValues = (argv: readonly string[]): string[] =>
  argv.flatMap((token, index) => {
    if (token === NO_ANIMATE) {
      const next = argv[index + 1];
      return [`${NO_ANIMATE}=${isNoAnimateValue(next) ? next : ''}`];
    }
    return argv[index - 1] === NO_ANIMATE && isNoAnimateValue(token) ? [] : [token];
  });

const specsFrom = (args: EffectArgs): readonly EffectSpec[] => {
  const config = args['effects-config'];
  return [
    ...(config === undefined ? [] : readConfig(readFileSync(config, 'utf8'), config)),
    ...(args.preset ?? []).map(String).map(parseSpec),
    ...(args.effect ?? []).map(String).map(parseSpec),
  ];
};

const gather = (args: EffectArgs): readonly Effect[] =>
  withMotion(specsFrom(args), toMotion(args.animate ?? false, args['no-animate'])).map(build);

const toSettings = (args: EffectArgs): VctrfxSettings => ({
  ...(args['effects-seed'] !== undefined && { seed: args['effects-seed'] }),
  ...(args.clip !== undefined && { clip: args.clip as 'shape' | 'none' }),
  ...(args['no-animate'] !== undefined && { animate: args['no-animate'].length > 0 }),
});

export const toEffects = (args: EffectArgs): EffectsConfig | undefined => {
  const use = gather(args);
  return use.length === 0 ? undefined : { ...toSettings(args), use };
};
