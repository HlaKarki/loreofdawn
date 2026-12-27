import { Hono } from "hono";
import type { AuthedEnv } from "@/types";
import { askRateLimiter } from "@/middleware/rateLimit";
import { askQuestionsHandler } from "@/handlers/askQuestions.handler";
import { requireAuth } from "@/middleware/auth";

export const aiRouter = new Hono<AuthedEnv>();

aiRouter.post("/ask", requireAuth, askRateLimiter, askQuestionsHandler);
