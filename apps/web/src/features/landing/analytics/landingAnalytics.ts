import { api } from "../../../api";

export const landingButtons = [
  "login",
  "get_started",
  "explore",
  "learn_more",
  "final_get_started",
] as const;
export type LandingButton = (typeof landingButtons)[number];
const identityKey = "campus:landing:visitor";
const sessionKey = "campus:landing:visit";
const idleMs = 30 * 60 * 1000;
type Visit = { id: string; lastActive: number };
let memoryVisitor = "";
let memoryVisit: Visit | null = null;
function uuid() {
  return crypto.randomUUID();
}
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}
function identity() {
  const existing = read(identityKey);
  if (existing) return existing;
  memoryVisitor ||= uuid();
  write(identityKey, memoryVisitor);
  return memoryVisitor;
}
function visit() {
  let saved: Visit | null = null;
  try {
    saved = JSON.parse(read(sessionKey) ?? "null");
  } catch {}
  saved ??= memoryVisit;
  if (
    !saved ||
    !Number.isFinite(saved.lastActive) ||
    Date.now() - saved.lastActive >= idleMs
  )
    saved = { id: uuid(), lastActive: Date.now() };
  saved.lastActive = Date.now();
  memoryVisit = saved;
  write(sessionKey, JSON.stringify(saved));
  return saved.id;
}
async function getIdentity() {
  const create = () => ({ visitorId: identity(), visitId: visit() });
  // Serialize first creation across tabs where Web Locks is available.
  return navigator.locks
    ? navigator.locks.request("campus-landing-identity", create)
    : create();
}
function send(data: object) {
  return api("/landing/events", {
    method: "POST",
    body: JSON.stringify(data),
    keepalive: true,
  });
}
let lastReportedVisit = "";
function reportVisit(ids: { visitorId: string; visitId: string }) {
  if (lastReportedVisit === ids.visitId) return;
  void send({ type: "visit", ...ids })
    .then(() => {
      lastReportedVisit = ids.visitId;
    })
    .catch(() => {});
}
export function recordLandingVisit() {
  void getIdentity()
    .then(reportVisit)
    .catch(() => {});
}
export function recordLandingClick(button: LandingButton) {
  const eventId = uuid();
  void getIdentity()
    .then((ids) => send({ type: "click", ...ids, eventId, button }))
    .catch(() => {});
}
let lastTouch = 0;
export function keepLandingVisitActive() {
  const touch = () => {
    if (
      document.visibilityState !== "visible" ||
      Date.now() - lastTouch < 60_000
    )
      return;
    lastTouch = Date.now();
    recordLandingVisit();
  };
  document.addEventListener("visibilitychange", touch);
  document.addEventListener("pointerdown", touch, { passive: true });
  document.addEventListener("keydown", touch);
  const timer = window.setInterval(touch, 60_000);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", touch);
    document.removeEventListener("pointerdown", touch);
    document.removeEventListener("keydown", touch);
  };
}
