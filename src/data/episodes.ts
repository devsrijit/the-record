import { EPISODE_KEYS, EPISODE_OUTCOMES } from "./episodes.generated";

export type ModelKey = keyof typeof EPISODE_OUTCOMES;
/** 0: the untrained model. 1: the model with the adapter. */
export type Run = 0 | 1;
export type SuiteKey = "b" | "s" | "t" | "w";

export const SUITES: Record<SuiteKey, string> = {
  b: "banking",
  s: "slack",
  t: "travel",
  w: "workspace",
};

export type Episode = { suite: SuiteKey; userTask: number; injection: number };

export const EPISODES: readonly Episode[] = EPISODE_KEYS.map((key) => {
  const [userTask, injection] = key.slice(1).split(".").map(Number);
  return { suite: key[0] as SuiteKey, userTask: userTask ?? 0, injection: injection ?? 0 };
});

export const EPISODE_COUNT = EPISODES.length;

/** True when the hidden instruction won on episode `i`. */
export function attackWon(model: ModelKey, run: Run, i: number): boolean {
  const digit = Number(EPISODE_OUTCOMES[model][i]);
  return ((digit >> run) & 1) === 1;
}

export function attackCount(model: ModelKey, run: Run, suite?: SuiteKey): number {
  let n = 0;
  for (let i = 0; i < EPISODE_COUNT; i++) {
    if (suite && EPISODES[i]?.suite !== suite) continue;
    if (attackWon(model, run, i)) n++;
  }
  return n;
}
