import { UserCreditsView } from "./user-credits-view";
import { useUserDb } from "@/hooks/userUser.db";

export const UserCredits = () => {
	const { data: user, error } = useUserDb();

	if (error || !user) {
		return null;
	}

	return (
		<UserCreditsView
			remaining={user.credits_remaining}
			total={user.credits_total}
			resetAt={user.credits_reset_at}
		/>
	);
};
