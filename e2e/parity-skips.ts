export type ParitySkip = { route: string; reason: string };

// `route` is the label `api:parity` prints, such as "/v1/heroes/list".
export const PARITY_SKIPS: readonly ParitySkip[] = [];
