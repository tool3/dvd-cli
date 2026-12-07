import { EFFECTS, PRESETS } from './registry';
import { HOST } from './host';
import type { EffectMeta } from './types';

const column = (entries: Readonly<Record<string, EffectMeta>>): number =>
  Object.keys(entries).reduce((widest, name) => Math.max(widest, name.length), 0);

const render = (title: string, entries: Readonly<Record<string, EffectMeta>>): readonly string[] => {
  const width = column(entries);
  return [
    '',
    title,
    '',
    ...Object.entries(entries).flatMap(([name, meta]) => {
      const flat = meta.options.filter((option) => meta.nested?.[option] === undefined);
      const options = flat.length > 0 ? `  [${flat.join(', ')}]` : '';
      const head = `  ${name.padEnd(width)}  ${meta.summary}${options}`;
      const inner = Object.entries(meta.nested ?? {}).map(
        ([id, keys]) => `  ${' '.repeat(width)}    ${id}.[${keys.join(', ')}]`
      );
      return [head, ...inner];
    }),
  ];
};

export const describeEffects = (): string =>
  [
    ...render(`Effects (${Object.keys(EFFECTS).length})`, EFFECTS),
    ...render(`Presets (${Object.keys(PRESETS).length})`, PRESETS),
    '',
    'Options go after a colon, comma separated:',
    '',
    `  ${HOST.usage} -e "bloom:radius=8,threshold=0.5"`,
    `  ${HOST.usage} -e halftone:size=5,angle=15 -e "grain:amount=0.3"`,
    '',
    'Presets are stacks of effects. Reach inside one with a dot:',
    '',
    `  ${HOST.usage} -p "film:grain.amount=0.5"`,
    `  ${HOST.usage} -p "crt:scanlines.gap=6,vignette.amount=0.9"`,
    '',
    'Animate every effect in a preset that can move, optionally keeping some still:',
    '',
    `  ${HOST.usage} -p vhs -a`,
    `  ${HOST.usage} -p vhs -a --no-animate "scanlines,grain"`,
    `  ${HOST.usage} -e grain:animate`,
    '',
    'Colour options take any grfti colour: a CSS name, hex, rgb(), hsl(), oklch():',
    '',
    `  ${HOST.usage} -e "glow:color=rebeccapurple"`,
    `  ${HOST.usage} -e "duotone:shadow=midnightblue,highlight=hotpink"`,
    '',
  ].join('\n');
