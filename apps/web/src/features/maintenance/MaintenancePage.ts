import { brandLockup } from "../../brand";
import "./maintenance.css";

/** Presentation for the Campus Major Updates announcement. */
export function maintenancePage(): string {
  return `<div class="maintenance-page">
    <header class="maintenance-header">
      <div class="brand" aria-label="URHIDU Campus">${brandLockup()}</div>
    </header>
    <main class="maintenance-main" aria-labelledby="maintenance-title">
      <section class="maintenance-card">
        <div class="maintenance-status"><span aria-hidden="true"></span>MAJOR UPDATES IN PROGRESS</div>
        <h1 id="maintenance-title">Something Bigger Is Coming to Campus!</h1>
        <p class="maintenance-lead">We're improving Campus and introducing new services.</p>
        <p>We're working on major platform improvements and adding new services designed to make student life at Haramaya University easier, more connected, and more convenient.</p>
        <section class="maintenance-details" aria-labelledby="maintenance-details-title">
          <h2 id="maintenance-details-title">What's happening?</h2>
          <ul>
            <li>Major platform improvements.</li>
            <li>New services being introduced.</li>
            <li>A better Campus experience.</li>
          </ul>
        </section>
        <div class="maintenance-closing">
          <h2>We'll be back soon!</h2>
          <p>Thank you for being part of Campus. We're building something better for our community.</p>
          <a class="button primary maintenance-link" href="https://t.me/campus_urh" target="_blank" rel="noopener noreferrer">
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 11.5 21 4l-4 16-6-5-3 3v-6l9-6-12 6z"/></svg>
            Follow updates on Telegram
          </a>
          <a class="maintenance-admin-link" href="/?page=admin-login">Administrator sign in</a>
          <p class="maintenance-signature">THE CAMPUS TEAM</p>
        </div>
      </section>
    </main>
  </div>`;
}
