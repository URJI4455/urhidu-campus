import { themeControl } from "../../theme";
import { brandLockup } from "../../brand";
import { escapeHtml as esc } from "../../ui-utils";
import { categories, faqs } from "./content";
import {
  recordLandingClick,
  recordLandingVisit,
  keepLandingVisitActive,
  type LandingButton,
} from "./analytics/landingAnalytics";
import "./landing.css";

const paths: Record<string, string> = {
  electronics:
    '<rect x="4" y="4" width="20" height="15" rx="2"/><path d="M9 24h10M14 19v5"/>',
  fashion: '<path d="M9 5l-6 4 3 6 4-2v11h8V13l4 2 3-6-6-4c-2 4-8 4-10 0z"/>',
  beauty:
    '<rect x="7" y="10" width="14" height="15" rx="3"/><path d="M11 10V6h6v4M10 4h8"/>',
  books:
    '<path d="M14 7c-3-3-7-3-11-2v17c5-1 8-1 11 2 3-3 6-3 11-2V5c-4-1-8-1-11 2v17"/>',
  home: '<path d="M3 13l11-9 11 9M6 12v12h16V12M11 24v-8h6v8"/>',
  everyday: '<path d="M5 10h18l-2 14H7zM10 10V7a4 4 0 018 0v3"/>',
  lost: '<circle cx="12" cy="12" r="7"/><path d="M17 17l7 7"/>',
};
function icon(name: string) {
  return (
    '<svg class="landing-icon" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    (paths[name] ?? "") +
    "</svg>"
  );
}
function brand() {
  return '<span class="brand">' + brandLockup() + '</span>';
}
function action(
  label: string,
  button: LandingButton,
  href: string,
  cls = "lp-button",
) {
  return (
    '<a class="' +
    cls +
    '" href="' +
    href +
    '" data-landing-button="' +
    button +
    '">' +
    label +
    "</a>"
  );
}
export function landingPage() {
  return (
    '<div class="landing">' +
    '<header class="lp-header"><a href="/" aria-label="Campus home">' +
    brand() +
    "</a>" +
    '<nav class="lp-nav" aria-label="Page navigation"><a href="#services">Services</a><a href="#categories">What to sell</a><a href="#how-it-works">How it works</a><a href="#faq">FAQ</a></nav>' +
    '<div class="lp-actions">' +
    themeControl() +
    action("Login", "login", "/?page=signin", "lp-login") +
    action("Get Started", "get_started", "/?page=register") +
    "</div></header>" +
    '<main id="main">' +
    '<section class="lp-hero lp-wrap"><div class="lp-hero-copy"><p class="lp-kicker">HARAMAYA UNIVERSITY STUDENT PLATFORM</p>' +
    "<h1>Your campus. Your community. One place.</h1><p>Discover products, buy and sell with fellow students, and find or report lost belongings — all through Campus.</p>" +
    '<div class="lp-actions">' +
    action("Explore Campus", "explore", "#services") +
    action(
      "Learn more",
      "learn_more",
      "#how-it-works",
      "lp-button lp-secondary",
    ) +
    "</div></div>" +
    '<figure class="lp-photo"><img src="/landing/haramaya-gate-1024.webp" srcset="/landing/haramaya-gate-640.webp 640w, /landing/haramaya-gate-1024.webp 1024w" sizes="(max-width: 680px) 100vw, 50vw" alt="Main gate of Haramaya University" width="1024" height="768" fetchpriority="high"><figcaption>Haramaya University · <a href="https://commons.wikimedia.org/wiki/File:Haramaya_gate.jpg">Huuniversity</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a> · resized</figcaption></figure></section>' +
    '<section class="lp-section lp-wrap" id="services"><p class="lp-kicker">CAMPUS SERVICES</p><h2>Two ways to connect.</h2><div class="lp-service-grid">' +
    '<article class="lp-card"><img class="lp-service-art" src="/landing/marketplace.svg" width="320" height="120" alt="" loading="lazy"><h3>Marketplace</h3><p>Discover products, buy and sell items, and find what you need within your student community.</p></article>' +
    '<article class="lp-card"><img class="lp-service-art" src="/landing/lost-found.svg" width="320" height="120" alt="" loading="lazy"><h3>Lost &amp; Found</h3><p>Report missing belongings and help fellow students recover their items.</p></article></div></section>' +
    '<section class="lp-section lp-tint" id="categories"><div class="lp-wrap"><p class="lp-kicker">WHAT CAN YOU SELL?</p><h2>Almost anything useful for campus life.</h2><div class="lp-category-grid">' +
    categories
      .map(
        ([title, description, im]) =>
          '<article class="lp-category">' +
          icon(im) +
          "<h3>" +
          esc(title) +
          "</h3><p>" +
          esc(description) +
          "</p></article>",
      )
      .join("") +
    "</div></div></section>" +
    '<section class="lp-section lp-wrap" id="how-it-works"><p class="lp-kicker">HOW IT WORKS</p><h2>Getting started is simple.</h2>' +
    '<div class="lp-steps"><svg viewBox="0 0 900 48" preserveAspectRatio="none" aria-hidden="true"><path d="M0 25 C130 0 190 48 300 25 S480 2 600 25 S780 48 900 25" fill="none" stroke="currentColor" stroke-width="2"/></svg>' +
    ["Create an account.", "Verify your student status.", "Start using Campus."]
      .map(
        (s, i) =>
          '<div><span class="lp-step-number">' +
          (i + 1) +
          "</span><h3>" +
          s +
          "</h3></div>",
      )
      .join("") +
    "</div></section>" +
    '<section class="lp-section lp-tint" id="faq"><div class="lp-wrap lp-faq"><p class="lp-kicker">COMMON QUESTIONS</p><h2>Frequently asked questions.</h2>' +
    faqs
      .map(
        ([q, a]) =>
          "<details><summary>" +
          esc(q) +
          "</summary><p>" +
          esc(a) +
          "</p></details>",
      )
      .join("") +
    "</div></section>" +
    '<section class="lp-section lp-wrap"><div class="lp-cta"><h2>Be part of your campus community.</h2><p>Create your account and discover what Campus has to offer.</p>' +
    action("Get Started with Campus", "final_get_started", "/?page=register") +
    "</div></section></main>" +
    '<footer class="lp-footer"><div class="lp-wrap">' +
    brand() +
    '<div><a href="https://t.me/urjii_ab4455">Telegram Support: @urjii_ab4455</a><a href="tel:+251947119038">Call Support: +251947119038</a></div><small>© Campus 2026</small></div></footer></div>'
  );
}
export function mountLanding(
  root: HTMLElement,
  navigate: (url: string) => void,
) {
  recordLandingVisit();
  const cleanup = keepLandingVisitActive();
  root
    .querySelectorAll<HTMLAnchorElement>("[data-landing-button]")
    .forEach((link) => {
      link.addEventListener("click", (event) => {
        recordLandingClick(link.dataset.landingButton as LandingButton);
        if (
          link.origin === location.origin &&
          link.pathname === "/" &&
          link.search &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.shiftKey &&
          !event.altKey
        ) {
          event.preventDefault();
          navigate(link.pathname + link.search);
        }
      });
    });
  return cleanup;
}
