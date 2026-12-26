export type ParitySkip = { route: string; reason: string };

// `route` is the label `api:parity` prints, such as "/v1/heroes/table?rank=glory".
export const PARITY_SKIPS: readonly ParitySkip[] = [];
