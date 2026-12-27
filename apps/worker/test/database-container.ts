import { execFileSync, spawnSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { TEST_DATABASE } from "./helpers/database-url";

const { container, image, host, port, user, name } = TEST_DATABASE;

const docker = (args: string[]) => execFileSync("docker", args, { stdio: "inherit" });

async function up() {
	docker([
		"run",
		"-d",
		`--name=${container}`,
		"--tmpfs=/var/lib/postgresql/data",
		`--env=POSTGRES_USER=${user}`,
		"--env=POSTGRES_HOST_AUTH_METHOD=trust",
		`--env=POSTGRES_DB=${name}`,
		`--publish=${host}:${port}:5432`,
		image,
	]);
	// The image's setup server only listens on the socket, so ask over TCP to wait for the real one.
	const ready = ["exec", container, "pg_isready", "-q", "-h", "127.0.0.1", "-U", user];
	for (let attempt = 0; attempt < 60; attempt++) {
		if (spawnSync("docker", ready).status === 0) return;
		await sleep(500);
	}
	throw new Error(`${container} did not accept connections`);
}

const COMMANDS = { up, down: async () => void docker(["rm", "-f", container]) };

const command = process.argv[2];
if (command !== "up" && command !== "down") throw new Error("Pass up or down");
await COMMANDS[command]();
