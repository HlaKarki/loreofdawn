import { Hono } from "hono";
import type { Env } from "@/types";
import { clerkWebhookHandler } from "./clerk.webhook";

export const webhooksRouter = new Hono<Env>();

webhooksRouter.post("/clerk", clerkWebhookHandler);
