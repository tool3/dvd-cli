import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { toEffects, withNoAnimateValues } from './index';
import { parseSpec, readConfig } from './spec';
import { toMotion, withMotion } from './motion';

describe('parseSpec', () => {
  it('reads a bare name', () => {
    expect(parseSpec('bloom')).toEqual({ name: 'bloom', options: {} });
  });

  it('reads and coerces options after a colon', () => {
    expect(parseSpec('halftone:levels=3,keepSource=true,background=null').options).toEqual({
      levels: 3,
      keepSource: true,
      background: null,
    });
  });

  it('reaches inside a preset with a dot', () => {
    expect(parseSpec('crt:scanlines.gap=6,vignette.amount=0.9').options).toEqual({
      scanlines: { gap: 6 },
      vignette: { amount: 0.9 },
    });
  });

  it('accepts kebab-case keys', () => {
    expect(parseSpec('glitch:color-shift=4').options).toEqual({ colorShift: 4 });
  });

  it('suggests close option names', () => {
    expect(() => parseSpec('scanlines:opac=0.3')).toThrow(/Did you mean opacity/);
  });

  it('checks enumerated values', () => {
    expect(() => parseSpec('blur:axis=diagonal')).toThrow(/must be one of both, horizontal, vertical/);
  });
});

describe('readConfig', () => {
  it('takes strings and objects, bare or under effects', () => {
    const specs = readConfig('{"effects":["crt",{"effect":"grain","amount":0.4}]}', 'fx.json');
    expect(specs).toEqual([
      { name: 'crt', options: {} },
      { name: 'grain', options: { amount: 0.4 } },
    ]);
  });

  it('rejects anything that is not a list', () => {
    expect(() => readConfig('{"crt":true}', 'fx.json')).toThrow(/must contain an array/);
  });
});

describe('motion', () => {
  const apply = (raws: readonly string[], animate: boolean, noAnimate?: readonly string[]) =>
    withMotion(raws.map(parseSpec), toMotion(animate, noAnimate)).map((spec) => spec.options);

  it('animates every animatable effect inside a preset', () => {
    expect(apply(['vhs'], true)).toEqual([
      { wave: { animate: true }, grain: { animate: true }, scanlines: { animate: true } },
    ]);
  });

  it('keeps excluded effects still', () => {
    expect(apply(['vhs'], true, ['scanlines'])).toEqual([
      { wave: { animate: true }, grain: { animate: true }, scanlines: { animate: false } },
    ]);
  });

  it('needs a preset to animate', () => {
    expect(() => apply(['grain'], true)).toThrow(/-e grain:animate/);
  });

  it('rejects exclusions that cannot move', () => {
    expect(() => apply(['vhs'], false, ['bloom'])).toThrow(/--no-animate got "bloom"/);
  });
});

describe('toEffects', () => {
  it('stacks config, presets, then effects', () => {
    const config = join(tmpdir(), `fx-${process.pid}.json`);
    writeFileSync(config, '["film"]');
    const result = toEffects({ 'effects-config': config, preset: ['crt'], effect: ['grain'] });
    expect(result?.use).toMatchObject([{ name: 'film' }, { name: 'crt' }, { name: 'grain' }]);
  });

  it('freezes motion only for a bare --no-animate', () => {
    expect(toEffects({ preset: ['vhs'], 'no-animate': [] })).toMatchObject({ animate: false });
    expect(toEffects({ preset: ['vhs'], 'no-animate': ['grain'] })).toMatchObject({ animate: true });
    expect(toEffects({ preset: ['vhs'] })).not.toHaveProperty('animate');
  });
});

describe('withNoAnimateValues', () => {
  it('folds a following list into the flag', () => {
    expect(withNoAnimateValues(['-p', 'vhs', '--no-animate', 'grain,scanlines'])).toEqual([
      '-p',
      'vhs',
      '--no-animate=grain,scanlines',
    ]);
  });

  it('leaves a bare flag empty before another option or at the end', () => {
    expect(withNoAnimateValues(['--no-animate', '-a'])).toEqual(['--no-animate=', '-a']);
    expect(withNoAnimateValues(['--no-animate'])).toEqual(['--no-animate=']);
  });

  it('does not swallow an input file that follows it', () => {
    expect(withNoAnimateValues(['--no-animate', 'package.json'])).toEqual(['--no-animate=', 'package.json']);
  });

  it('keeps the explicit = form untouched', () => {
    expect(withNoAnimateValues(['--no-animate=grain'])).toEqual(['--no-animate=grain']);
  });
});
