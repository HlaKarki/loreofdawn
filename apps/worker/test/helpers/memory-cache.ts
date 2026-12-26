type Stored = { body: ArrayBuffer; status: number; headers: [string, string][] };

// workerd reads the key as a URL, so dot segments resolve and a fragment never counts.
const normalize = (url: string) => Object.assign(new URL(url), { hash: "" }).href;

class MemoryCache {
	private readonly entries = new Map<string, Stored>();

	async match(url: string) {
		const stored = this.entries.get(normalize(url));
		if (!stored) return undefined;
		return new Response(stored.body.slice(0), stored);
	}

	async put(url: string, response: Response) {
		this.entries.set(normalize(url), {
			body: await response.arrayBuffer(),
			status: response.status,
			headers: [...response.headers],
		});
	}

	async delete(url: string) {
		return this.entries.delete(normalize(url));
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
