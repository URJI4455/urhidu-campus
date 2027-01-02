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

const icons: Record<string, string> = {
  electronics: "laptop",
  fashion: "bag",
  beauty: "stars",
  books: "book",
  home: "house",
  everyday: "basket2",
  lost: "search",
};
function icon(name: string) {
  return `<i class="landing-icon bi bi-${icons[name] ?? "grid"}" aria-hidden="true"></i>`;
}
function brand() {
  return '<span class="brand">' + brandLockup() + "</span>";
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
    '<section class="lp-hero lp-wrap"><div class="lp-hero-copy"><p class="lp-kicker">A STUDENT COMMUNITY PLATFORM</p>' +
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
    '<aside class="lp-hero-preview" aria-label="Campus services preview"><div class="lp-preview-header"><span class="lp-preview-dot"></span><span>Campus</span><span class="lp-preview-context">Your community</span></div><div class="lp-preview-greeting"><small>EXPLORE YOUR CAMPUS</small><strong>What do you need today?</strong></div><div class="lp-preview-row"><span><i class="bi bi-shop" aria-hidden="true"></i></span><div><b>Marketplace</b><small>Buy, sell and borrow</small></div><i class="bi bi-arrow-up-right" aria-hidden="true"></i></div><div class="lp-preview-row"><span><i class="bi bi-search" aria-hidden="true"></i></span><div><b>Lost &amp; Found</b><small>Help an item get home</small></div><i class="bi bi-arrow-up-right" aria-hidden="true"></i></div><div class="lp-preview-footer"><i class="bi bi-shield-check" aria-hidden="true"></i> A trusted student community</div></aside></section>' +
    '<section class="lp-section lp-wrap" id="services"><p class="lp-kicker">CAMPUS SERVICES</p><h2>Two ways to connect.</h2><div class="lp-service-grid">' +
    '<article class="lp-card"><div class="lp-service-art" aria-hidden="true"><i class="bi bi-shop"></i></div><h3>Marketplace</h3><p>Discover products, buy and sell items, and find what you need within your student community.</p></article>' +
    '<article class="lp-card"><div class="lp-service-art" aria-hidden="true"><i class="bi bi-search"></i></div><h3>Lost &amp; Found</h3><p>Report missing belongings and help fellow students recover their items.</p></article></div></section>' +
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
    '<div class="lp-steps">' +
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
