import Fastify from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import multipart from "@fastify/multipart";
import { pool, query } from "./db.js";
import { registerAuthRoutes } from "./auth.js";
import { registerReferenceRoutes } from "./routes/reference.js";
import { registerVerificationRoutes } from "./routes/verification.js";
import { registerMediaRoutes } from "./routes/media.js";
import { registerMarketplaceRoutes } from "./routes/marketplace.js";
import { registerLostFoundRoutes } from "./routes/lost-found.js";
import { registerFeedbackRoutes } from "./routes/feedback.js";
import { registerLandingRoutes } from "./routes/landing.js";
import { registerAdminRoutes } from "./routes/admin.js";
import { registerNotificationRoutes } from "./routes/notifications.js";
import { registerProfileRoutes } from "./routes/profile.js";
import { startWorker } from "./worker.js";
import { storageMode } from "./storage.js";
import { validateProductionEnvironment } from "./config.js";
import { registerServiceManagementRoutes } from "./routes/service-management.js";
import { registerAffiliateRoutes } from "./routes/affiliate.js";
import { registerCampusServiceRoutes } from "./routes/campus-services.js";
import {
  isMaintenanceAdministrator,
  maintenanceRequestAllowed,
  readMaintenanceMode,
} from "./maintenance.js";
import { API_CORS_ALLOWED_HEADERS } from "./http.js";

export async function buildApp() {
  validateProductionEnvironment();
  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL ?? "info",
      redact: {
        paths: [
          "req.headers.cookie",
          "req.headers.authorization",
          "req.body.password",
          "req.body.studentId",
          "req.body.phone",
          "req.body.email",
          "res.headers.set-cookie",
        ],
        censor: "[REDACTED]",
      },
    },
    bodyLimit: 20 * 1024 * 1024,
    trustProxy: process.env.TRUST_PROXY === "true",
  });
  await app.register(cookie, {
    secret:
      process.env.COOKIE_SECRET ??
      "development-only-change-me-000000000000000000",
    hook: "onRequest",
  });
  await app.register(cors, {
    origin: process.env.WEB_ORIGIN ?? "http://localhost:5173",
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: API_CORS_ALLOWED_HEADERS,
  });
  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(rateLimit, { max: 120, timeWindow: "1 minute" });
  await app.register(multipart, {
    limits: { fileSize: 10 * 1024 * 1024, files: 2, fields: 30 },
  });
  app.get("/healthz", async (_req, reply) => {
    try {
      await pool.query("SELECT 1");
      return {
        status: "ok",
        storage: storageMode(),
        time: new Date().toISOString(),
      };
    } catch {
      return reply
        .code(503)
        .send({ status: "degraded", database: "unavailable" });
    }
  });
  app.get("/api/v1/maintenance/status", async (_req, reply) => {
    try {
      const maintenanceMode = await readMaintenanceMode();
      return {
        maintenanceMode,
        administratorAccess: maintenanceMode
          ? await isMaintenanceAdministrator(_req)
          : false,
      };
    } catch {
      return reply.code(503).send({
        error: {
          code: "MAINTENANCE_STATUS_UNAVAILABLE",
          message: "Maintenance status could not be verified.",
        },
      });
    }
  });
  app.addHook("onRequest", async (req, reply) => {
    const pathname = req.url.split("?")[0] ?? "";
    if (
      pathname === "/healthz" ||
      pathname === "/api/v1/maintenance/status" ||
      req.method === "OPTIONS"
    )
      return;
    let maintenanceMode: boolean;
    try {
      maintenanceMode = await readMaintenanceMode();
    } catch {
      return reply.code(503).send({
        error: {
          code: "MAINTENANCE_STATUS_UNAVAILABLE",
          message: "Maintenance status could not be verified.",
          requestId: req.id,
        },
      });
    }
    if (!maintenanceMode) return;
    let isAdministrator = false;
    try {
      isAdministrator = await isMaintenanceAdministrator(req);
    } catch {
      isAdministrator = false;
    }
    if (maintenanceRequestAllowed(req.url, isAdministrator)) return;
    return reply.code(503).send({
      error: {
        code: "MAINTENANCE_MODE",
        message: "Campus is temporarily unavailable while major updates are in progress.",
        requestId: req.id,
      },
    });
  });
  registerAuthRoutes(app);
  registerReferenceRoutes(app);
  registerVerificationRoutes(app);
  registerMediaRoutes(app);
  registerMarketplaceRoutes(app);
  registerLostFoundRoutes(app);
  registerAdminRoutes(app);
  registerFeedbackRoutes(app);
  registerLandingRoutes(app);
  registerNotificationRoutes(app);
  registerProfileRoutes(app);
  registerCampusServiceRoutes(app);
  registerServiceManagementRoutes(app);
  registerAffiliateRoutes(app);
  app.setNotFoundHandler((req, reply) =>
    reply.code(404).send({
      error: {
        code: "NOT_FOUND",
        message: `No route for ${req.method} ${req.url}`,
      },
    }),
  );
  app.setErrorHandler((error, req, reply) => {
    req.log.error({ err: error, requestId: req.id }, "request failed");
    const status = Number((error as any).statusCode) || 500;
    const code =
      status >= 500
        ? "INTERNAL_ERROR"
        : ((error as any).code ?? "REQUEST_ERROR");
    return reply.code(status).send({
      error: {
        code,
        message:
          status >= 500
            ? "The request could not be completed."
            : (error as Error).message,
        requestId: req.id,
      },
    });
  });
  return app;
}

const app = await buildApp();
if (process.env.NODE_ENV !== "test" && process.env.WORKER_ENABLED !== "false")
  startWorker();
const port = Number(process.env.PORT ?? 3000);
await app.listen({ host: process.env.HOST ?? "0.0.0.0", port });
app.log.info(`Campus API listening on ${port}`);
const close = async () => {
  await app.close();
  await pool.end();
  process.exit(0);
};
process.on("SIGINT", () => void close());
process.on("SIGTERM", () => void close());
