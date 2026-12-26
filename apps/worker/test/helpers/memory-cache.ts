type Stored = { body: ArrayBuffer; status: number; headers: [string, string][] };

class MemoryCache {
	private readonly entries = new Map<string, Stored>();

	async match(url: string) {
		const stored = this.entries.get(url);
		if (!stored) return undefined;
		return new Response(stored.body.slice(0), stored);
	}

	async put(url: string, response: Response) {
		this.entries.set(url, {
			body: await response.arrayBuffer(),
			status: response.status,
			headers: [...response.headers],
		});
	}

	async delete(url: string) {
		return this.entries.delete(url);
	}
}

export class MemoryCacheStorage {
	private readonly caches = new Map<string, MemoryCache>();

	async open(name: string) {
		const cache = this.caches.get(name) ?? new MemoryCache();
		this.caches.set(name, cache);
		return cache;
	}

	clear() {
		this.caches.clear();
	}
}

export const cacheStorage = new MemoryCacheStorage();
