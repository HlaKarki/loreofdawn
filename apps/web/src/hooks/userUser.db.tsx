import { useAuth } from "@clerk/tanstack-react-start";
import { useQuery } from "@tanstack/react-query";
import { fetchUser, shouldRetryUserFetch } from "@/lib/fetch-user";
import { makeUrl } from "@/lib/utils.api";

export const QUERY_KEY_useUserDb = "user-auth-useUserdb";

export const useUserDb = () => {
	const { getToken } = useAuth();

	const query = useQuery({
		queryKey: [QUERY_KEY_useUserDb],
		queryFn: async () => {
			const url = makeUrl("/v1/users/me");
			const token = await getToken();
			return fetchUser(url, token);
		},
		retry: shouldRetryUserFetch,
		staleTime: 15 * 60 * 1000,
	});

	return {
		...query,
	};
};
