// Some stored quotes bring their own marks, so drop those before adding one pair.
export const quoted = (text: string) => `“${text.trim().replace(/^["“](.*)["”]$/s, "$1")}”`;
