export class MemoryKv {
	readonly entries = new Map<string, string>();
	readonly puts: { key: string; value: string; expirationTtl?: number }[] = [];

	async get(key: string, type?: "text" | "json") {
		const value = this.entries.get(key);
		if (value === undefined) return null;
		return type === "json" ? (JSON.parse(value) as unknown) : value;
	}

	async put(key: string, value: string, options?: { expirationTtl?: number }) {
		this.entries.set(key, value);
		this.puts.push({ key, value, expirationTtl: options?.expirationTtl });
	}

	async delete(key: string) {
		this.entries.delete(key);
	}
}
