import type sources from "../sources.json";

export type SkillName = keyof typeof sources;

export interface Clone {
  dir: string;
  commit: string;
}

export interface GitOptions {
  cwd?: string;
  stdin?: Uint8Array;
}
