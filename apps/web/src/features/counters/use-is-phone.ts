import { useSyncExternalStore } from "react";

// The same width as `max-sm`, where the picker docks to the bottom.
const PHONE = "(width < 40rem)";

const subscribe = (onChange: () => void) => {
	const query = matchMedia(PHONE);
	query.addEventListener("change", onChange);
	return () => query.removeEventListener("change", onChange);
};

export const useIsPhone = () =>
	useSyncExternalStore(
		subscribe,
		() => matchMedia(PHONE).matches,
		() => false,
	);
