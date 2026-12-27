import { Hono } from "hono";
import type { AuthedEnv } from "@/types";
import { tierBasedRateLimiter } from "@/middleware/rateLimit";
import { askQuestionsHandler } from "@/handlers/askQuestions.handler";
import { requireAuth } from "@/middleware/auth";

export const aiRouter = new Hono<AuthedEnv>();

aiRouter.post("/ask", requireAuth, tierBasedRateLimiter(), askQuestionsHandler);
