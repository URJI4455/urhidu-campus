import Fastify from "fastify";
import cors from "@fastify/cors";
import { describe, expect, it } from "vitest";
import { API_CORS_ALLOWED_HEADERS } from "./http.js";

describe("API CORS", () => {
  it("allows the custom idempotency header used by order submissions", async () => {
    const app = Fastify();
    await app.register(cors, {
      origin: "http://localhost:5173",
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: API_CORS_ALLOWED_HEADERS,
    });
    app.post("/api/v1/services/orders", async () => ({ ok: true }));
    try {
      const response = await app.inject({
        method: "OPTIONS",
        url: "/api/v1/services/orders",
        headers: {
          origin: "http://localhost:5173",
          "access-control-request-method": "POST",
          "access-control-request-headers":
            "content-type,x-csrf-token,x-idempotency-key",
        },
      });
      expect(response.statusCode).toBe(204);
      expect(response.headers["access-control-allow-headers"]?.toLowerCase())
        .toContain("x-idempotency-key");
    } finally {
      await app.close();
    }
  });
});
