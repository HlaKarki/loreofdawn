import { usersTable } from "@repo/database";
import { Webhook } from "svix";
import { afterEach, describe, expect, it, vi } from "vitest";
import { newUserCredits, toCreditColumns } from "../src/services/credits";
import { NEW_USER_TIER } from "../src/services/users.service";
import { createApi } from "./helpers/api";
import { withDatabase } from "./helpers/database";

const SECRET = `whsec_${Buffer.from("fake-clerk-webhook-secret").toString("base64")}`;
const NOW = Date.UTC(2027, 0, 1);

async function deliver(event: object) {
	const { request } = createApi({ CLERK_WEBHOOK_SECRET: SECRET });
	const id = "msg_test";
	const payload = JSON.stringify(event);
	return request("/webhooks/clerk", {
		method: "POST",
		body: payload,
		headers: {
			"svix-id": id,
			"svix-timestamp": String(NOW / 1000),
			"svix-signature": new Webhook(SECRET).sign(id, new Date(NOW), payload),
		},
	});
}

afterEach(async () => {
	vi.useRealTimers();
	await withDatabase((db) => db.delete(usersTable));
});

describe("POST /webhooks/clerk", () => {
	it("stores a new user with the starting credits", async () => {
		vi.useFakeTimers({ toFake: ["Date"], now: NOW });
		const response = await deliver({
			type: "user.created",
			data: {
				id: "user_new",
				email_addresses: [{ email_address: "new@example.test" }],
				image_url: "https://images.test/new.png",
				first_name: "New",
				last_name: "User",
			},
		});

		expect(response.status).toBe(200);
		expect(await withDatabase((db) => db.select().from(usersTable))).toEqual([
			expect.objectContaining({
				clerk_user_id: "user_new",
				tier: NEW_USER_TIER,
				...toCreditColumns(newUserCredits(NOW)),
				createdAt: NOW,
				updatedAt: NOW,
			}),
		]);
	});
});
