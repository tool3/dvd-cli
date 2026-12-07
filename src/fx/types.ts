import type { Effect } from 'vctrfx';

export interface EffectMeta {
  readonly create: (options: Record<string, unknown>) => Effect;
  readonly options: readonly string[];
  readonly summary: string;
  readonly nested?: Readonly<Record<string, readonly string[]>>;
}

export interface EffectSpec {
  readonly name: string;
  readonly options: Record<string, unknown>;
}

export interface Motion {
  readonly all: boolean;
  readonly except: readonly string[];
}

export interface EffectArgs {
  readonly effect?: readonly (string | number)[];
  readonly preset?: readonly (string | number)[];
  readonly 'effects-config'?: string;
  readonly animate?: boolean;
  readonly 'no-animate'?: readonly string[];
  readonly clip?: string;
  readonly 'effects-seed'?: string;
}
