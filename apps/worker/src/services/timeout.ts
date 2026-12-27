type AskStage = "SQL generation" | "SQL query" | "first answer text";

export const timeoutMessage = (stage: AskStage, limitMs: number) =>
	`${stage} timed out after ${limitMs} ms`;
