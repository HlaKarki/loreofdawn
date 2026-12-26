// The fake publishable key in e2e/site/.env.e2e decodes to this host.
export const CLERK_HOST = "clerk.e2e.invalid";
const ANALYTICS_HOST = "assets.onedollarstats.com";
const IMAGE_HOST = "akmweb.youngjoygame.com";

export type Handling = "continue" | "abort" | "empty-script" | "pixel" | "refuse";

export const handleBrowserRequest = (url: URL, resourceType: string): Handling => {
	if (url.hostname === "127.0.0.1") return "continue";
	if (url.hostname === CLERK_HOST) return "abort";
	if (url.hostname === ANALYTICS_HOST) return "empty-script";
	if (url.hostname === IMAGE_HOST && resourceType === "image") return "pixel";
	return "refuse";
};
