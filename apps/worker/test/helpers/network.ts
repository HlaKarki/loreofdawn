type Route = (request: Request, signal: AbortSignal) => Response | null | Promise<Response | null>;

class FakeNetwork {
	private routes: Route[] = [];
	readonly calls: Request[] = [];
	readonly unexpected: string[] = [];

	use(route: Route) {
		this.routes.push(route);
	}

	reset() {
		this.routes = [];
		this.calls.length = 0;
		this.unexpected.length = 0;
	}

	fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
		const request = new Request(input, init);
		// The original follows the caller's abort signal, so it is the one kept.
		this.calls.push(request);
		for (const route of this.routes) {
			const response = await route(request.clone(), request.signal);
			if (response) return response;
		}
		// Code under test may swallow this error, so the URL is also recorded and checked after each test.
		this.unexpected.push(request.url);
		throw new Error(`Unexpected network call: ${request.url}`);
	};
}

export const network = new FakeNetwork();
