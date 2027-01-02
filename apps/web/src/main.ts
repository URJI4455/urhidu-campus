import { api, setCsrf, refreshCsrf, imageUrl, fetchImage } from "./api";
import { escapeHtml as esc, statusLabel } from "./ui-utils";
import QRCode from "qrcode";
import { organizeAccountNavigation } from "./account-navigation";
import { helpCenterView } from "./help-center";
import { bindPasswordVisibility } from "./password-visibility";
import {
  installationSlot,
  mountInstallation,
  startInstallation,
} from "./installation";
import {
  bindFeedback,
  feedbackButton,
  feedbackContext,
  feedbackIntegrationReady,
} from "./feedback-ui";
import { bindFeedbackInbox, feedbackInbox } from "./feedback-admin";
import {
  avatar,
  feedCard,
  gallery,
  listingPrice,
  posterIdentity,
  verifiedBadge,
} from "./feed-ui";
import "./style.css";
import { landingPage, mountLanding } from "./features/landing/LandingPage";
import { maintenancePage } from "./features/maintenance/MaintenancePage";
import { initializeTheme, syncThemeControls } from "./theme";
import { landingReport, bindLandingReport } from "./landing-report";
import { brandLockup } from "./brand";
import {
  clearServiceOrderIdempotencyKey,
  mountServiceOrder,
} from "./features/services/order-form";
import { downloadReceipt } from "./features/services/receipt";
import {
  notify,
  notifyError,
  requestText as askInApp,
  alertDialog as showInApp,
  confirmDialog,
  wrapAction,
  prepareForms,
  setLoadingLabel,
  showLoadingMessage,
  mapError,
} from "./shared/ux";

type Actor = {
  id: string;
  email: string;
  username: string;
  verificationStatus: string;
  role?: string;
  mfaEnabled?: boolean;
  mfaVerified?: boolean;
};
const root = document.querySelector<HTMLDivElement>("#app")!;
let actor: Actor | null = null;
let page = "home";
let loading = false;
let renderPending = false;
let currentReportType: string | undefined;
let marketType = "";
let marketCategory = "";
let lfType = "";
let marketCampus = "";
let marketAvailable = false;
let lfCampus = "";
let lfCategory = "";
let marketQuery = "";
let lfQuery = "";
let searchVersion = 0;
let appealTargets: any[] = [];
let unmountLanding: (() => void) | undefined;
let maintenanceState: "unknown" | "off" | "on" = "unknown";
let maintenanceAdminAccess = false;
initializeTheme();

async function refreshMaintenanceStatus() {
  try {
    const status = await api<{
      maintenanceMode: boolean;
      administratorAccess: boolean;
    }>("/maintenance/status");
    const nextState = status.maintenanceMode ? "on" : "off";
    const changed =
      nextState !== maintenanceState ||
      status.administratorAccess !== maintenanceAdminAccess;
    maintenanceState = nextState;
    maintenanceAdminAccess = status.administratorAccess;
    return changed;
  } catch {
    const changed = maintenanceState !== "unknown";
    maintenanceState = "unknown";
    maintenanceAdminAccess = false;
    return changed;
  }
}
function setPage(value: string) {
  searchVersion++;
  if (value.startsWith("/")) {
    history.replaceState(null, "", value);
    page = new URLSearchParams(value.split("?")[1]||"").get("page") || "home";
  } else {
    page = value;
    history.replaceState(null, "", `/?page=${encodeURIComponent(value)}`);
  }
  void render();
}
function nav() {
  const items = [
    ["home", "Home", "⌂"],
    ["marketplace", "Marketplace", "▣"],
    ["lost-found", "Lost & Found", "⌕"],
    ["notifications", "Notifications", "♧"],
    ["account", "Account", "◉"],
  ];
  return `<nav class="bottom-nav" aria-label="Main navigation">${items.map(([id, label, icon]) => `<button class="nav-item ${page === id ? "active" : ""}" data-page="${id}" aria-current="${page === id ? "page" : "false"}"><span aria-hidden="true">${icon}</span><small>${label}</small></button>`).join("")}</nav>`;
}
function shell(content: string) {
  root.innerHTML = `${import.meta.env.DEV ? '<div class="dev-banner">Local demo environment — seed records are synthetic and not official HU data.</div>' : ""}<header class="topbar"><a class="brand" href="/?page=home" data-page="home">${brandLockup()}</a><div class="top-actions">${actor ? `${actor.role ? `<button class="text-button" data-page="admin">Admin</button>` : ""}<span class="user-chip">@${esc(actor.username)}</span><button class="text-button" id="signout">Sign out</button>` : `<a href="#signin" data-page="signin">Sign in</a>`}</div></header>
  ${actor && actor.verificationStatus !== "verified" && page !== "account" && !actor.role ? `<div class="verification-banner" role="status"><span>${actor.verificationStatus === "pending" ? "Your student verification is awaiting review." : actor.verificationStatus === "info_requested" ? "The verification team requested more information." : actor.verificationStatus === "identity_conflict" ? "Your verification needs an identity review." : "Complete student verification to unlock Campus services."}</span><button class="button secondary" data-page="account" data-section="verification">${actor.verificationStatus === "info_requested" ? "Review request" : actor.verificationStatus === "unverified" ? "Complete verification" : "Check status"}</button></div>` : ""}<main id="main" class="main-content">${content}</main>${actor ? nav() : ""}`;
  const installSlot = installationSlot(page, Boolean(actor));
  if (installSlot) {
    const main = root.querySelector("#main")!;
    const heading = main.querySelector(".page-heading");
    if (page === "account" && heading)
      heading.insertAdjacentHTML("afterend", installSlot);
    else main.insertAdjacentHTML("afterbegin", installSlot);
  }
  mountInstallation(
    root.querySelector<HTMLElement>('[data-install-slot="home"]'),
    root.querySelector<HTMLElement>('[data-install-slot="account"]'),
  );
  root.querySelectorAll<HTMLElement>("[data-page]").forEach((el) =>
    el.addEventListener("click", (e) => {
      e.preventDefault();
      const p = el.dataset.page;
      if (p && el.dataset.section) {
        history.pushState(
          null,
          "",
          `/?page=${encodeURIComponent(p)}&section=${encodeURIComponent(el.dataset.section)}`,
        );
        void render();
      } else if (p) setPage(p);
    }),
  );
  root.querySelectorAll<HTMLElement>("[data-business-slug]").forEach((el) =>
    el.addEventListener("click", () => {
      const slug=el.dataset.businessSlug;
      if (slug) setPage(`/?page=business-profile&slug=${encodeURIComponent(slug)}`);
    }),
  );
  root.querySelectorAll<HTMLElement>("[data-service-order]").forEach((el) =>
    el.addEventListener("click", () => {
      const businessId=el.dataset.serviceOrder;
      if (businessId) setPage(`/?page=service-order&business=${encodeURIComponent(businessId)}`);
    }),
  );
  root.querySelector("#signout")?.addEventListener(
    "click",
    wrapAction(() => logout()),
  );
  bindImageFallbacks(root);
  bindPasswordVisibility(root);
  prepareForms(root);
  const context =
    actor && feedbackIntegrationReady
      ? feedbackContext(
          page,
          new URLSearchParams(location.search),
          currentReportType,
        )
      : null;
  if (context) {
    root.insertAdjacentHTML("beforeend", feedbackButton());
    bindFeedback(root, context);
  }
}
function heading(kicker: string, title: string, description: string = "") {
  return `<div class="page-heading"><p class="eyebrow">${esc(kicker)}</p><h1>${esc(title)}</h1>${description ? `<p>${esc(description)}</p>` : ""}</div>`;
}
function empty(title: string, body: string) {
  return `<div class="empty"><div class="empty-icon" aria-hidden="true">✦</div><h2>${esc(title)}</h2><p>${esc(body)}</p></div>`;
}
function authView() {
  return `${heading("WELCOME TO CAMPUS", "Find it. Share it. Pass it on.", "A student marketplace and Lost & Found for verified Haramaya University students.")}
  <section class="auth-grid"><div class="auth-aside"><div class="auth-brand" aria-label="URHIDU Campus">${brandLockup()}</div><h2>One campus community.</h2><p>Discover items, borrow what you need, and help a lost item find its way home.</p><div class="pill-row"><span>Marketplace</span><span>Lost & Found</span><span>Verified students</span></div></div><div class="panel auth-panel"><div class="tabs"><button class="tab active" data-auth-tab="login">Sign in</button><button class="tab" data-auth-tab="register">Create account</button></div><div id="auth-form"></div></div></section>`;
}
function adminAuthView() {
  return `${heading("ADMINISTRATOR ACCESS", "Sign in to Campus", "Use the existing administrator account and complete MFA verification.")}<section class="panel auth-panel narrow"><div id="auth-form"></div></section>`;
}
function renderAuthForm(mode: "login" | "register" = "login") {
  const host = root.querySelector<HTMLDivElement>("#auth-form");
  if (!host) return;
  root
    .querySelectorAll<HTMLElement>("[data-auth-tab]")
    .forEach((tab) =>
      tab.classList.toggle("active", tab.dataset.authTab === mode),
    );
  host.innerHTML =
    mode === "login"
      ? `<form id="login-form" class="form-stack"><h2>Welcome back</h2><label>Email or username<input name="identifier" autocomplete="username" required /></label><label>Password<input name="password" type="password" autocomplete="current-password" minlength="8" required /></label><div class="button-row"><button class="link-button" type="button" id="forgot-password">Forgot password?</button><button class="link-button" type="button" id="resend-email">Resend verification email</button></div><button class="button primary" type="submit">Sign in</button></form>`
      : `<form id="register-form" class="form-stack"><h2>Create your account</h2><p class="muted"><strong>Two steps:</strong> First confirm your email from the link we send. Then sign in; Campus will open the student verification form so you can submit your HU ID details and photos.</p><label>Email<input name="email" type="email" autocomplete="email" required /></label><label>Username<input name="username" autocomplete="username" minlength="3" maxlength="20" pattern="[A-Za-z0-9_]+" required /></label><label>Password<input name="password" type="password" autocomplete="new-password" minlength="8" required /><small>Use at least 8 characters.</small></label><button class="button primary" type="submit">Create account</button></form>`;
  bindPasswordVisibility(host);
  prepareForms(host);
  root.querySelectorAll<HTMLElement>("[data-auth-tab]").forEach(
    (btn) =>
      (btn.onclick = () => {
        const mode = btn.dataset.authTab as "login" | "register";
        page = mode === "register" ? "register" : "signin";
        history.replaceState(null, "", "/?page=" + page);
        root
          .querySelectorAll("[data-auth-tab]")
          .forEach((x) => x.classList.remove("active"));
        btn.classList.add("active");
        renderAuthForm(mode);
      }),
  );
  host.querySelector<HTMLFormElement>("#login-form")?.addEventListener(
    "submit",
    wrapAction((e) => {
      e.preventDefault();
      return login(new FormData(e.currentTarget as HTMLFormElement));
    }),
  );
  host.querySelector<HTMLFormElement>("#register-form")?.addEventListener(
    "submit",
    wrapAction((e) => {
      e.preventDefault();
      return register(new FormData(e.currentTarget as HTMLFormElement));
    }),
  );
  host.querySelector("#resend-email")?.addEventListener(
    "click",
    wrapAction(() => {
      const email =
        host.querySelector<HTMLInputElement>('[name="identifier"]')?.value ??
        "";
      return api<any>("/auth/email/resend", {
        method: "POST",
        body: JSON.stringify({ email }),
      }).then((d) => {
        notify(d.message, "info");
        if (d.devVerificationUrl) {
          history.replaceState(null, "", d.devVerificationUrl);
          void handleMagicLinks();
        }
      });
    }),
  );
  host.querySelector("#forgot-password")?.addEventListener("click", () => {
    host.innerHTML = `<form id="reset-request" class="form-stack"><h2>Reset password</h2><p class="muted">Enter the account email or username. If it exists, we’ll send a reset link.</p><label>Email or username<input name="identifier" required /></label><button class="button primary">Send reset link</button><button class="link-button" type="button" id="back-login">Back to sign in</button></form>`;
    host.querySelector<HTMLFormElement>("#reset-request")?.addEventListener(
      "submit",
      wrapAction((e) => {
        e.preventDefault();
        return requestReset(new FormData(e.currentTarget as HTMLFormElement));
      }),
    );
    prepareForms(host);
    host
      .querySelector("#back-login")
      ?.addEventListener("click", () => renderAuthForm("login"));
  });
}
async function login(form: FormData) {
  const data = await api<any>("/auth/login", {
    method: "POST",
    body: JSON.stringify({
      identifier: form.get("identifier"),
      password: form.get("password"),
    }),
  });
  actor = {
    ...data.actor,
    mfaEnabled: !data.mfaSetupRequired,
    mfaVerified: !data.mfaRequired && !data.mfaSetupRequired,
  };
  setCsrf(data.csrfToken);
  if (data.mfaSetupRequired) {
    setPage("mfa-setup");
    return;
  }
  if (data.mfaRequired) {
    setPage("mfa");
    return;
  }
  if (data.actor.verificationStatus !== "verified") {
    page = "account";
    history.replaceState(null, "", "/?page=account&section=verification");
    notify(
      "Email confirmed. Complete student verification to unlock student services.",
      "info",
    );
    await render();
    return;
  }
  const destination=sessionStorage.getItem("campus_return_to");
  sessionStorage.removeItem("campus_return_to");
  if (destination && destination.startsWith("/")) setPage(destination);
  else setPage("home");
}
async function register(form: FormData) {
  const data = await api<any>("/auth/register", {
    method: "POST",
    body: JSON.stringify({
      email: form.get("email"),
      username: form.get("username"),
      password: form.get("password"),
    }),
  });
  if (!data.devVerificationUrl) {
    page = "signin";
    history.replaceState(null, "", "/?page=signin");
  }
  notify(data.message, "info");
  if (data.devVerificationUrl) {
    history.replaceState(null, "", data.devVerificationUrl);
    await handleMagicLinks();
  } else renderAuthForm("login");
}
async function requestReset(form: FormData) {
  const data = await api<any>("/auth/password/reset/request", {
    method: "POST",
    body: JSON.stringify({ identifier: form.get("identifier") }),
  });
  notify(data.message, "info");
  if (data.devResetUrl) {
    history.replaceState(null, "", data.devResetUrl);
    await handleMagicLinks();
  }
}
async function logout() {
  await api("/auth/logout", { method: "POST" });
  actor = null;
  setCsrf("");
  setPage("signin");
}
function homeView() {
  return `${heading("HARAMAYA UNIVERSITY", "What are you looking for today?", "A simple way to find useful items and connect with other verified students.")}
  <div class="service-grid"><button class="service-card market-card" data-page="marketplace"><span class="service-icon">▣</span><span class="eyebrow">BUY · SELL · BORROW</span><h2>Marketplace</h2><p>Discover things students are selling, lending, or looking for.</p><span class="card-cta">Explore Marketplace <b>→</b></span></button><button class="service-card lost-card" data-page="lost-found"><span class="service-icon">⌕</span><span class="eyebrow">LOST · FOUND · REUNITE</span><h2>Lost & Found</h2><p>Report a lost or found item, or check for a possible match.</p><span class="card-cta">Open Lost & Found <b>→</b></span></button><button class="service-card" data-page="barbershop"><span class="service-icon">✂</span><span class="eyebrow">BOOK · PAY · ATTEND</span><h2>Barbershop</h2><p>Choose a Campus barbershop, appointment and service.</p><span class="card-cta">Find a barbershop <b>→</b></span></button><button class="service-card" data-page="printing"><span class="service-icon">▧</span><span class="eyebrow">PRINT · BIND · COLLECT</span><h2>Printing</h2><p>Upload documents and order printing from a Campus provider.</p><span class="card-cta">Find a printing business <b>→</b></span></button></div>
  <section class="info-strip"><span class="info-dot"></span><p>Campus connects students. You arrange communication, payments, and handovers directly with each other.</p></section>`;
}
async function serviceDirectoryView(category: "barbershop"|"printing") {
  const d = await api<any>(`/services/${category}`);
  const title = category === "barbershop" ? "Barbershops" : "Printing businesses";
  return `${heading(category === "barbershop" ? "BARBERSHOP" : "PRINTING", title, "Choose a published Campus provider.")}
  <div class="service-grid">${d.businesses.map((b:any)=> category === "printing" ? `
    <article class="panel printing-business-card">
      <div class="printing-card-art"><span class="printing-business-icon" aria-hidden="true">▧</span><span class="service-provider-badge">Campus provider</span></div>
      <div class="printing-card-content"><h2>${esc(b.name)}</h2><p class="printing-tagline">${esc(b.tagline || "Fast · Quality · Affordable")}</p>
        <div class="printing-card-meta"><span>⌖ ${esc(b.location || "Location to be confirmed")}</span><span>◷ ${esc(b.hours || "Hours not provided")}</span></div>
        <p>${esc(b.description || "")}</p><div class="button-row">
          <button class="button secondary" data-page="business-profile" data-business-slug="${esc(b.slug)}">View profile</button>
          <button class="button primary" data-service-order="${esc(b.id)}">Order</button>
        </div>
      </div>
    </article>` : `
    <article class="panel service-card"><h2>${esc(b.name)}</h2><p>${esc(b.location || "Location to be confirmed")}</p><p>${esc(b.description || "")}</p>
    <div class="button-row"><button class="button secondary" data-page="business-profile" data-business-slug="${esc(b.slug)}">View profile</button><button class="button primary" data-service-order="${esc(b.id)}">Order</button></div></article>`).join("") || empty("No businesses published", "Campus has not published any providers in this service yet.")}</div>`;
}
async function businessProfileView(slug: string) {
  const d = await api<any>(`/services/business/${encodeURIComponent(slug)}`);
  const b=d.business;
  if (b.category !== "printing") {
    return `${heading("BARBERSHOP", b.name, b.location)}
    <section class="panel"><p>${esc(b.description || "")}</p><dl><dt>Location</dt><dd>${esc(b.location || "Not provided")}</dd><dt>Business hours</dt><dd>${esc(b.hours || "Not provided")}</dd><dt>Contact</dt><dd>${esc(b.contact || "Not provided")}</dd></dl>
    <h3>Services & prices</h3><div class="table-wrap"><table><thead><tr><th>Service</th><th>Price</th></tr></thead><tbody>${b.prices.map((p:any)=>`<tr><td>${esc(p.name)}</td><td>${(p.hundredths/100).toFixed(2)} ETB</td></tr>`).join("")}</tbody></table></div>
    <button class="button primary" data-service-order="${esc(b.id)}">Order</button></section>`;
  }
  return `${heading("PRINTING", "Business profile", "Published Campus provider")}
    <button class="link-button printing-back" data-page="printing">← Back to Printing</button>
    <section class="printing-profile">
      <header class="printing-profile-hero"><span class="printing-business-icon" aria-hidden="true">▧</span>
        <div><h2>${esc(b.name)}</h2><p>${esc(b.tagline || "Fast · Quality · Affordable")}</p></div>
        <span class="service-provider-badge">Available for orders</span>
      </header>
      <div class="printing-profile-sections">
        <section class="printing-detail-card"><h3><span aria-hidden="true">●</span> About Business</h3><p>${esc(b.description || "Printing services for Campus students.")}</p></section>
        <section class="printing-detail-card"><h3><span aria-hidden="true">▦</span> Business Details</h3>
          <dl><div><dt>⌖ Location</dt><dd>${esc(b.location || "Not provided")}</dd></div><div><dt>◷ Business hours</dt><dd>${esc(b.hours || "Not provided")}</dd></div><div><dt>☎ Contact</dt><dd>${esc(b.contact || "Not provided")}</dd></div></dl>
        </section>
        <section class="printing-detail-card"><h3><span aria-hidden="true">▦</span> Services & Prices</h3>
          ${b.prices.length ? `<ul class="printing-price-list">${b.prices.map((p:any)=>`<li><span>${esc(p.name)}</span><strong>${(p.hundredths/100).toFixed(2)} ETB</strong></li>`).join("")}</ul>` : `<p>Prices have not been added yet.</p>`}
        </section>
        <button class="button primary printing-profile-order" data-service-order="${esc(b.id)}">▣ &nbsp; Order from this Business</button>
      </div>
    </section>`;
}
async function serviceOrderView(businessId: string) {
  const d=await api<any>(`/order-context?businessId=${encodeURIComponent(businessId)}`);
  const hostId="service-order-host";
  const content=`<a class="link-button service-order-back" href="/?page=business-profile&amp;slug=${encodeURIComponent(d.business.slug)}">← Back to Business</a>${heading(d.business.category==="barbershop"?"BARBERSHOP":"PRINTING",d.business.category==="printing"?"Printing Order":"Place an order",d.business.name)}
  <section class="panel" id="${hostId}"></section>`;
  return { content, mount: () => {
    const host=document.querySelector<HTMLElement>(`#${hostId}`);
    if (!host) return;
    mountServiceOrder(host,d.business,d.student,(formData)=>{
      formData.set("businessId",d.business.id);
      return api<any>("/services/orders",{method:"POST",body:formData,headers:{"X-Idempotency-Key":String(formData.get("idempotencyKey"))}})
        .then((result)=>{
          const order=result.order;
          clearServiceOrderIdempotencyKey(d.business.id);
          const pricing=order.pricing_snapshot as any;
          const lines=d.business.category==="barbershop"
            ? [{label:"Campus order fee",amount:pricing.campusFee},{label:"Barber advance",amount:pricing.barberAdvance}]
            : [{label:"Printing cost",amount:pricing.printing},{label:"Campus platform fee",amount:pricing.platform},{label:"Color cover",amount:pricing.cover},{label:"Binding",amount:pricing.binding},{label:"Delivery",amount:pricing.delivery}];
          const total=pricing.total ?? 3000;
          const upfront=pricing.upfront ?? total;
          const remaining=pricing.remaining ?? 0;
          const collectionId=order.collection_id||order.delivery_id;
          const details=order.form_details as any;
          const collectionMethod=d.business.category==="barbershop"
            ? "Appointment"
            : details.collection==="delivery"?"Delivery to dorm":"Collect yourself";
          const upfrontLabel=d.business.category==="printing"?"Initial payment (50%)":"Initial payment";
          const serviceDescription=d.business.category==="printing"
            ? `${order.business_snapshot?.service_name||d.business.name} · ${details.pages} pages${details.binding?" · Binding":""}`
            : `${order.business_snapshot?.service_name||d.business.name} · ${details.appointmentDate} at ${details.appointmentTime}`;
          host.innerHTML=`<section class="service-order-success">
            <div class="service-order-success-heading"><span class="service-success-check" aria-hidden="true">✓</span><h2>Order submitted successfully!</h2><p>Your ${d.business.category==="printing"?"printing":"service"} order has been placed.</p></div>
            ${collectionId?`<div class="service-collection-code"><strong>${order.delivery_id?"Your Delivery ID":"Your Collection ID"}</strong><b>${esc(collectionId)}</b><span>Keep this code and present it when receiving your order.</span></div>`:""}
            <section class="service-order-receipt"><h3>Order summary</h3><dl>
              <div><dt>Order reference</dt><dd>${esc(order.order_reference)}</dd></div>
              <div><dt>Business</dt><dd>${esc(d.business.name)}</dd></div>
              <div><dt>Service</dt><dd>${esc(serviceDescription)}</dd></div>
              ${lines.map((line:any)=>`<div><dt>${esc(line.label)}</dt><dd>${(line.amount/100).toFixed(2)} ETB</dd></div>`).join("")}
              <div class="service-order-total"><dt>Total order cost</dt><dd>${(total/100).toFixed(2)} ETB</dd></div>
              <div><dt>${upfrontLabel}</dt><dd>${(upfront/100).toFixed(2)} ETB</dd></div>
              <div><dt>Remaining balance</dt><dd>${(remaining/100).toFixed(2)} ETB</dd></div>
              <div><dt>${d.business.category==="printing"?"Collection method":"Appointment"}</dt><dd>${collectionMethod}</dd></div>
              <div><dt>Payment status</dt><dd>${esc(order.payment_status)}</dd></div>
            </dl></section>
            <div class="button-row"><button type="button" class="button primary" id="download-service-receipt">Download receipt</button><button type="button" class="button secondary" data-page="home">Go to Home</button></div>
            <p class="service-receipt-saved" role="status">Your receipt is ready to download or save from this page.</p>
          </section>`;
          host.querySelector<HTMLElement>('[data-page="home"]')?.addEventListener("click",()=>setPage("home"));
          host.querySelector("#download-service-receipt")?.addEventListener("click",()=>downloadReceipt({
            reference:order.order_reference,business:d.business.name,student:d.student.fullName,date:new Date(order.created_at).toLocaleString(),
            lines,total,upfront,remaining,collectionReference:collectionId,
            studentPhone:d.student.phone,studentEmail:d.student.email,studentCampus:d.student.campus,
            paymentStatus:order.payment_status,service:serviceDescription,
            businessLocation:d.business.location,businessContact:d.business.contact,
            collectionMethod
          }));
        });
    });
  }};
}
async function marketView() {
  const params = new URLSearchParams();
  if (marketType) params.set("type", marketType);
  if (marketCategory) params.set("category", marketCategory);
  if (marketCampus) params.set("campus", marketCampus);
  if (marketAvailable) params.set("available", "true");
  const q = marketQuery.trim();
  if (q) params.set("q", q);
  const [data, cats, campuses] = await Promise.all([
    api<any>(`/marketplace/listings?${params}`),
    api<any>("/categories?module=marketplace"),
    api<any>("/reference/universities"),
  ]);
  const campusRows = campuses.universities.length
    ? await api<any>(
        `/reference/universities/${campuses.universities[0].id}/campuses`,
      )
    : { campuses: [] };
  const cards = data.listings.map((l: any) => feedCard(l, "listing")).join("");
  return `${heading("STUDENT MARKETPLACE", "Find something useful", "Browse sale, wanted, and borrowing posts from verified students.")}
  <section class="toolbar"><label class="search-label">Search Marketplace<span class="search-control"><input id="market-search" value="${esc(marketQuery)}" placeholder="Search items" /><button type="button" data-clear-search="market" aria-label="Clear marketplace search">Clear</button></span></label><label>Listing type<select id="market-type"><option value="">All types</option>${[
    ["for_sale", "For sale"],
    ["wanted_buy", "Wanted to buy"],
    ["for_borrow", "For borrow"],
    ["wanted_borrow", "Wanted to borrow"],
  ]
    .map(
      ([v, l]) =>
        `<option value="${v}" ${marketType === v ? "selected" : ""}>${l}</option>`,
    )
    .join(
      "",
    )}</select></label><label>Campus<select id="market-campus"><option value="">All campuses</option>${campusRows.campuses.map((c: any) => `<option value="${c.id}" ${marketCampus === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label><label class="check-label"><input type="checkbox" id="market-available" ${marketAvailable ? "checked" : ""}/> Available only</label><button class="button primary" data-page="create-listing">Create listing</button></section>
  <div class="chip-row"><button class="chip ${marketCategory ? "" : "selected"}" data-category="">All categories</button>${cats.categories.map((c: any) => `<button class="chip ${marketCategory === c.id ? "selected" : ""}" data-category="${c.id}">${esc(c.name)}</button>`).join("")}</div>
  <div class="listing-grid">${cards || empty("No matching listings", "Try another search or check back later.")}</div>`;
}
async function lostFoundView() {
  const params = new URLSearchParams();
  if (lfType) params.set("type", lfType);
  if (lfCampus) params.set("campus", lfCampus);
  if (lfCategory) params.set("category", lfCategory);
  const q = lfQuery.trim();
  if (q) params.set("q", q);
  const [data, cats, matches, universities] = await Promise.all([
    api<any>(`/lost-found/reports?${params}`),
    api<any>("/categories?module=lost_found"),
    api<any>("/lost-found/matches"),
    api<any>("/reference/universities"),
  ]);
  const campusRows = universities.universities.length
    ? await api<any>(
        `/reference/universities/${universities.universities[0].id}/campuses`,
      )
    : { campuses: [] };
  const cards = data.reports.map((r: any) => feedCard(r, "report")).join("");
  return `${heading("LOST & FOUND", "Help an item find its way home", "Browse reports or tell the campus community what you lost or found.")}
  <div class="callout"><strong>Possible matches are suggestions only.</strong> A match does not prove ownership. Verify an item privately with its finder.</div>
  <section class="toolbar"><div class="segmented"><button data-lf-type="" class="${lfType === "" ? "selected" : ""}">All</button><button data-lf-type="lost" class="${lfType === "lost" ? "selected" : ""}">Lost</button><button data-lf-type="found" class="${lfType === "found" ? "selected" : ""}">Found</button></div><label class="search-label">Search reports<span class="search-control"><input id="lf-search" value="${esc(lfQuery)}" placeholder="Search item or place" /><button type="button" data-clear-search="lf" aria-label="Clear report search">Clear</button></span></label><label>Campus<select id="lf-campus"><option value="">All campuses</option>${campusRows.campuses.map((c: any) => `<option value="${c.id}" ${lfCampus === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label><button class="button primary" data-page="create-report">Report an item</button></section>
  <div class="chip-row"><button class="chip ${lfCategory ? "" : "selected"}" data-lf-category="">All categories</button>${cats.categories.map((c: any) => `<button class="chip ${lfCategory === c.id ? "selected" : ""}" data-lf-category="${c.id}">${esc(c.name)}</button>`).join("")}<button class="chip" data-page="matches">${matches.matches.length} possible matches</button></div>
  <div class="listing-grid">${cards || empty("No matching reports", "Try another search or post a report.")}</div>`;
}
async function accountView() {
  // The verification form is the primary purpose of this page for new
  // students. Keep it available even if an unrelated account panel fails.
  const [data, apps] = await Promise.all([
    api<any>("/me"),
    api<any>("/me/verification"),
  ]);
  const [sessions, prefs, restrictions] = await Promise.all(
    [
      api<any>("/me/sessions"),
      api<any>("/me/notification-preferences"),
      api<any>("/me/restrictions"),
    ].map((request) => request.catch(() => null as any)),
  );
  const safeSessions = sessions?.sessions ?? [];
  const safePreferences = prefs?.preferences ?? {
    email_lf_matches: false,
    email_expirations: false,
  };
  const safeRestrictions = restrictions?.restrictions ?? [];
  const previous = apps.applications[0];
  appealTargets = restrictions?.appealTargets ?? [];
  const awaitingReview = ["pending", "identity_conflict"].includes(
    previous?.status,
  );
  const attemptsExhausted =
    previous?.status === "rejected" && previous?.attempt_number >= 2;
  const form =
    data.actor.verificationStatus === "verified"
      ? `<div class="success-box">Your student account is verified. Student services are available.</div>`
      : awaitingReview
        ? `<div class="callout"><strong>Your application is with the verification team.</strong> You do not need to submit it again. Check this page for updates or a request for more information.</div>`
        : attemptsExhausted
          ? `<div class="callout"><strong>Your available submission attempts have been used.</strong> Your application history is shown above. No further submission is currently available.</div>`
          : `<div class="callout"><strong>Step 2: Verify that you are a Haramaya University student.</strong> Email verification only confirms access to your email. Complete this form with the details on your HU ID card and upload clear photos of both sides. Accepted image formats: JPEG, PNG, or WebP; maximum 5 MB each.</div>
    <form id="verification-form" class="form-grid"><label>University<select name="universityId" id="uni-select" required></select></label><label>Campus<select name="campusId" id="campus-select" required></select></label><label>Department / academic unit<select name="academicUnitId" id="unit-select" required disabled><option value="">Choose a campus first</option></select></label><label>Batch<select name="batch" required>${["1st Year", "2nd Year", "3rd Year", "4th Year", "5th Year", "6th Year", "GC"].map((x) => `<option ${previous?.batch === x ? "selected" : ""}>${x}</option>`).join("")}</select></label><label>Full name on your ID card<input name="fullName" value="${esc(previous?.full_name_private ?? "")}" required /></label><label>Student ID number<input name="studentId" value="${esc(previous?.student_id_normalized ?? "")}" required /></label><label>Phone number (+251...)<input name="phone" value="${esc(previous?.phone_e164_private ?? "")}" placeholder="+2519XXXXXXXX" pattern="\\+251[0-9]{9}" required /></label><label>ID card front<input name="idFront" type="file" accept="image/jpeg,image/png,image/webp" required /></label><label>ID card back<input name="idBack" type="file" accept="image/jpeg,image/png,image/webp" required /></label><button class="button primary span-2" type="submit">Submit for review</button></form>`;
  return `${heading("YOUR ACCOUNT", "Account & verification", `Signed in as ${data.actor.email}`)}<section class="panel"><h2>Restrictions & appeals</h2>${safeRestrictions.map((r: any) => `<div class="history-row"><div><strong>${esc(r.restriction_code.replaceAll("_", " "))}</strong><p>${esc(r.reason_code)}${r.reason_text ? ` · ${esc(r.reason_text)}` : ""}</p><small>${r.expires_at ? `Expires ${new Date(r.expires_at).toLocaleString()}` : "No expiry set"}</small></div>${r.appealPending ? `<span>Appeal pending</span>` : `<button class="button secondary" data-appeal-target="${r.id}">Appeal</button>`}</div>`).join("") || `<p>No active account restrictions.</p>`}<form id="student-appeal-form" class="form-stack" hidden><input type="hidden" name="targetId"/><input type="hidden" name="targetType" value="account_restriction"/><label>Explain your appeal<textarea name="message" maxlength="2000" required></textarea></label><button class="button primary">Submit appeal</button></form></section><div class="account-grid"><section class="panel"><h2>Student verification</h2><p class="muted">Current status: <strong class="status">${esc(statusLabel(data.actor.verificationStatus))}</strong></p>${apps.applications.map((a: any) => `<div class="history-row"><span>${esc(statusLabel(a.status))}</span><small>${new Date(a.created_at).toLocaleDateString()}</small><p>${esc(a.decision_reason_code ?? "")}${a.additional_info ? ` · ${esc(a.additional_info)}` : ""}</p></div>`).join("")}${form}</section><section class="panel"><h2>Profile</h2>${data.actor.avatar_media_id ? `<img class="profile-avatar" data-media-id="${esc(data.actor.avatar_media_id)}" alt="Profile avatar"/>` : ""}<form id="profile-form" class="form-stack"><label>Username<input name="username" value="${esc(data.actor.username_display)}" minlength="3" maxlength="20" /></label><label>Short bio<textarea name="bio" maxlength="100" rows="3">${esc(data.actor.bio ?? "")}</textarea><small>100 characters maximum.</small></label><label>Profile photo<input name="avatar" type="file" accept="image/jpeg,image/png,image/webp" /></label><button class="button secondary">Save profile</button></form><hr/><h3>Notification email settings</h3><form id="notification-preferences" class="form-stack"><label><input type="checkbox" name="emailLfMatches" ${safePreferences.email_lf_matches ? "checked" : ""}/> Email me about possible Lost & Found matches</label><label><input type="checkbox" name="emailExpirations" ${safePreferences.email_expirations ? "checked" : ""}/> Email me about content expiration</label><button class="button secondary">Save notification settings</button></form><hr/><h3>Change password</h3><form id="change-password" class="form-stack"><label>Current password<input type="password" name="currentPassword" autocomplete="current-password" required/></label><label>New password<input type="password" name="password" minlength="8" autocomplete="new-password" required/></label><button class="button secondary">Change password</button></form><hr/><h3>Active sessions</h3><button class="button secondary" id="revoke-other-sessions">Sign out other devices</button>${safeSessions.map((s: any) => `<div class="history-row"><span>${esc(s.browser ?? "Browser")} · ${esc(s.os ?? "Unknown OS")} (${esc(s.device_type)})</span><small>Active ${new Date(s.last_active_at).toLocaleString()}</small>${s.id !== data.actor.current_session_id ? `<button class="link-button" data-revoke-session="${s.id}">Sign out</button>` : ""}</div>`).join("")}<hr/><button class="button secondary" data-page="my-activity">My activity</button><button class="button secondary" data-page="notifications">Notifications</button><button class="button danger-outline" data-page="delete-account">Delete account</button></section></div>`;
}
async function createListingView() {
  const cats = await api<any>("/categories?module=marketplace");
  return `${heading("MARKETPLACE", "Create a listing", "Required details depend on the listing type. Your verified campus is shown automatically.")}
 <form id="listing-form" class="panel form-grid"><label>Listing type<select name="listingType" id="listing-type" required><option value="for_sale">For sale</option><option value="wanted_buy">Wanted to buy</option><option value="for_borrow">For borrow</option><option value="wanted_borrow">Wanted to borrow</option></select></label><label>Category<select name="categoryId" required>${cats.categories.map((c: any) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select></label><label class="span-2">Item name<input name="title" maxlength="120" required /></label><label class="span-2">Description (30–500 characters)<textarea name="description" minlength="30" maxlength="500" rows="6" required></textarea><small id="description-count">0 / 500 characters</small></label><label>Price / maximum budget (ETB)<input name="price" type="number" min="0.01" step="0.01" required /></label><label id="borrow-days-wrap" hidden>Borrow duration (days)<input name="borrowDays" type="number" min="1" max="30" /></label><label class="span-2">Photos (1–4 for sale/borrow, optional for Wanted)<input name="images" type="file" accept="image/jpeg,image/png,image/webp" multiple /><small>Each image up to 5 MB. Photos are re-encoded and location metadata removed.</small></label><label>Phone (+251...)<input name="phone" placeholder="+2519XXXXXXXX" pattern="\\+251[0-9]{9}" /></label><label>Telegram handle<input name="telegram" placeholder="@username" /></label><div class="span-2 callout">At least one contact method is required. It is revealed only to verified students and is shared outside Campus.</div><div class="span-2 button-row"><button class="button primary">Publish listing</button><button class="button secondary" type="button" data-page="marketplace">Cancel</button></div></form>`;
}
async function createReportView() {
  const cats = await api<any>("/categories?module=lost_found");
  return `${heading("LOST & FOUND", "Report an item", "Found reports require one photo. Do not include unique secret details in your description.")}
 <form id="report-form" class="panel form-grid"><label>Report type<select name="reportType" id="report-type"><option value="lost">Lost</option><option value="found">Found</option></select></label><label>Category<select name="categoryId" required>${cats.categories.map((c: any) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select></label><label class="span-2">Item name<input name="itemName" maxlength="120" required /></label><label class="span-2">Description (30–500 characters)<textarea name="description" minlength="30" maxlength="500" rows="6" required></textarea><small id="description-count">0 / 500 characters</small></label><div class="span-2 callout">Your campus is taken from your verified student profile. Add the specific place below.</div><label>Location in/near campus<input name="location" maxlength="180" required /></label><label>Date last seen / found<input name="eventDate" type="date" max="${new Date().toISOString().slice(0, 10)}" required /></label><label id="report-image-label">Photo<input name="image" type="file" accept="image/jpeg,image/png,image/webp" /></label><label>Phone (+251...)<input name="phone" placeholder="+2519XXXXXXXX" pattern="\\+251[0-9]{9}" /></label><label>Telegram handle<input name="telegram" placeholder="@username" /></label><div class="span-2 callout">At least one contact method is required. You arrange custody and ownership confirmation privately.</div><div class="span-2 button-row"><button class="button primary">Publish report</button><button class="button secondary" type="button" data-page="lost-found">Cancel</button></div></form>`;
}
async function myActivityView() {
  const [a, b] = await Promise.all([
    api<any>("/me/listings"),
    api<any>("/me/reports"),
  ]);
  return `${heading("YOUR ACTIVITY", "My listings & reports", "Manage content you have published.")}
 <div class="account-grid"><section class="panel"><h2>My Listings</h2>${a.listings.map((x: any) => `<div class="activity-row"><div><strong>${esc(x.title)}</strong><small>${esc(statusLabel(x.status))} · ${esc(x.listing_type)}</small></div><button data-listing-status="${x.id}" data-status="${x.status === "active" ? "unavailable" : "active"}">${x.status === "active" ? "Mark unavailable" : "Mark available"}</button><button class="link-button" data-delete-listing="${x.id}">Delete</button></div>`).join("") || empty("No listings yet", "Your listings will appear here.")}</section><section class="panel"><h2>My Reports</h2>${b.reports.map((x: any) => `<div class="activity-row"><div><strong>${esc(x.item_name)}</strong><small>${esc(statusLabel(x.status))} · ${esc(x.report_type)}</small></div><button class="link-button" data-delete-report="${x.id}">Delete</button></div>`).join("") || empty("No reports yet", "Your Lost & Found reports will appear here.")}</section></div>`;
}
async function notificationsView() {
  const data = await api<any>("/me/notifications");
  return `${heading("UPDATES", "Notifications", "Important account messages and service updates.")}${data.notifications.map((n: any) => `<article class="notice ${n.read_at ? "read" : ""}"><div><strong>${esc(n.title)}</strong><p>${esc(n.body)}</p><small>${new Date(n.created_at).toLocaleString()}</small></div>${n.read_at ? "" : `<button class="link-button" data-read="${n.id}">Mark read</button>`}</article>`).join("") || empty("You are all caught up", "New notifications will appear here.")}`;
}
async function publicProfileView() {
  const username = new URLSearchParams(location.search).get("u") ?? "";
  const d = await api<any>(`/profiles/${encodeURIComponent(username)}`);
  const p = d.profile;
  return `${heading("STUDENT PROFILE", `@${p.username_display}`)}
    <section class="panel narrow profile-panel">${avatar(p.username_display, p.avatar_media_id)} ${verifiedBadge(p.verification_status === "verified")}<p>${esc(p.bio ?? "")}</p><dl><dt>University</dt><dd>${esc(p.university ?? "—")}</dd><dt>Campus</dt><dd>${esc(p.campus ?? "—")}</dd><dt>Academic unit</dt><dd>${esc(p.academic_unit ?? "—")}</dd><dt>Batch</dt><dd>${esc(p.batch ?? "—")}</dd></dl><button class="button secondary" data-page="${new URLSearchParams(location.search).get("from") === "account" ? "account" : "marketplace"}">${new URLSearchParams(location.search).get("from") === "account" ? "Back to Account" : "Back to Marketplace"}</button></section>`;
}
async function detailView(kind: "listing" | "report") {
  const id = new URLSearchParams(location.search).get("id") ?? "";
  const d = await api<any>(
    kind === "listing"
      ? `/marketplace/listings/${encodeURIComponent(id)}`
      : `/lost-found/reports/${encodeURIComponent(id)}`,
  );
  const item = kind === "listing" ? d.listing : d.report;
  if (kind === "report") currentReportType = item.report_type;
  const photos =
    kind === "listing"
      ? item.media.map((m: any) => m.id)
      : [item.image_id].filter(Boolean);
  const title = kind === "listing" ? item.title : item.item_name;
  const type = String(
    kind === "listing" ? item.listing_type : item.report_type,
  ).replaceAll("_", " ");
  return `${heading(kind === "listing" ? "MARKETPLACE" : "LOST & FOUND", title, `${item.category} · ${item.campus}`)}
    <section class="panel detail-layout">${gallery(photos, title)}
      <div class="detail-info"><span class="tag">${esc(type)}</span>
      ${kind === "listing" ? `<p class="price">${esc(listingPrice(item.listing_type, item.price_etb))}</p>${item.borrow_days_max ? `<p>Maximum duration · ${esc(item.borrow_days_max)} days</p>` : ""}` : `<p>${esc(item.location_text)} · ${esc(item.event_date)}</p>`}
      <p class="detail-description">${esc(item.description)}</p>
      ${posterIdentity(item)}
      <div class="button-row"><button class="button primary" ${kind === "listing" ? `data-contact="${esc(item.id)}"` : `data-lf-contact="${esc(item.id)}"`}>Reveal contact</button><button class="link-button" data-report="${kind === "listing" ? "listing" : "lf_report"}:${esc(item.id)}">Report</button></div>
      </div></section><button class="button secondary" data-page="${kind === "listing" ? "marketplace" : "lost-found"}">Back to feed</button>`;
}
async function matchesView() {
  const data = await api<any>("/lost-found/matches");
  return `${heading("LOST & FOUND", "Possible matches", "Suggestions are based on item details and campus. Ownership must be verified privately.")}<div class="callout"><strong>${esc(data.disclaimer)}</strong></div>${data.matches.map((m: any) => `<article class="notice"><div><strong>${esc(m.lost_item)} ↔ ${esc(m.found_item)}</strong><p>Possible match score ${m.score}. Please verify the details with the other student.</p></div></article>`).join("") || empty("No possible matches", "We will show a suggestion if a report looks similar.")}`;
}
async function deleteAccountView() {
  return `${heading("ACCOUNT", "Delete account", "Permanent deletion removes your active profile and service posts. Your account cannot be reactivated.")}
 <form id="delete-account-form" class="panel form-stack narrow"><div class="callout warning"><strong>Before you continue</strong><p>Eligible student identity reuse is blocked for 30 days after deletion. Active identity-protection holds may continue to block reuse.</p></div><label>Current password<input type="password" name="password" required /></label><label>Type DELETE to confirm<input name="confirm" autocomplete="off" required /></label><button class="button danger">Permanently delete account</button><button class="button secondary" type="button" data-page="account">Cancel</button></form>`;
}
async function adminView() {
  const requestedPanel = location.hash.replace("#", "") || "overview";
  const panel =
    requestedPanel === "feedback" && !feedbackIntegrationReady
      ? "overview"
      : requestedPanel;
  const menu = [
    ["overview", "Overview"],
    ...(feedbackIntegrationReady ? [["feedback", "Feedback"]] : []),
    ["verifications", "Accounts & Verification"],
    ["verification-history", "Verification History"],
    ["identity-conflicts", "Identity Conflicts"],
    ["users", "User Management"],
    ["restrictions", "Restrictions"],
    ["reports", "Moderation & Reports"],
    ["appeals", "Appeals"],
    ["identity-reviews", "Identity Hold Reviews"],
    ["reference", "Reference Catalogue"],
    ["platform-settings", "Platform Settings"],
    ["service-management", "Service Management"],
    ["marketplace", "Marketplace"],
    ["lost-found", "Lost & Found"],
    ["analytics", "Analytics"],
    ["audit", "Audit Logs"],
  ];
  let content = "";
  if (panel === "feedback") {
    content = await feedbackInbox();
  } else if (panel === "overview") {
    const d = await api<any>("/admin/overview");
    content = `<div class="metric-grid">${Object.entries(d.metrics)
      .map(
        ([k, v]) =>
          `<div class="metric"><small>${esc(k.replace(/[A-Z]/g, (m) => " " + m).replace(/^./, (s) => s.toUpperCase()))}</small><strong>${esc(v)}</strong></div>`,
      )
      .join("")}</div>`;
  } else if (panel === "verifications") {
    const d = await api<any>("/admin/verifications");
    content =
      d.applications
        .map(
          (v: any) =>
            `<article class="admin-row"><div><strong>@${esc(v.username_display)} · ${esc(v.full_name_private)}</strong><p>${esc(v.student_id_normalized)} · ${esc(v.university)} / ${esc(v.campus)} / ${esc(v.academic_unit)} · ${esc(v.batch)}</p><p>Attempt ${v.attempt_number}</p><img class="evidence-thumb" src="${imageUrl(v.id_front_media_id)}" alt="Front of student ID card" /><img class="evidence-thumb" src="${imageUrl(v.id_back_media_id)}" alt="Back of student ID card" /></div><div class="button-row"><button class="button primary" data-verification="${v.id}" data-decision="verified">Approve</button><button class="button secondary" data-verification="${v.id}" data-decision="info_requested">Request info</button><button class="button danger-outline" data-verification="${v.id}" data-decision="rejected">Reject</button></div></article>`,
        )
        .join("") ||
      empty(
        "No applications waiting",
        "New student verification submissions appear here.",
      );
  } else if (panel === "verification-history") {
    const d = await api<any>("/admin/verifications/history");
    content =
      d.history
        .map(
          (v: any) =>
            `<article class="admin-row"><div><strong>@${esc(v.username_display)} · ${esc(statusLabel(v.status))}</strong><p>${esc(v.university ?? "")} / ${esc(v.campus ?? "")} / ${esc(v.academic_unit ?? "")} · ${esc(v.batch ?? "")}</p><p>${esc(v.decision_reason_code ?? "")}${v.additional_info ? ` · ${esc(v.additional_info)}` : ""}</p><small>Attempt ${v.attempt_number} · ${v.reviewer_username ? `Reviewed by @${esc(v.reviewer_username)} · ` : ""}${new Date(v.reviewed_at ?? v.created_at).toLocaleString()}</small></div></article>`,
        )
        .join("") ||
      empty(
        "No verification history",
        "Completed and superseded applications appear here.",
      );
  } else if (panel === "identity-conflicts") {
    const d = await api<any>("/admin/identity-conflicts");
    content =
      d.conflicts
        .map(
          (c: any) =>
            `<article class="admin-row"><div><strong>@${esc(c.candidate_username)} ↔ @${esc(c.existing_username)}</strong><p>${esc(c.university)} · Possible duplicate student identity</p><p>${esc(c.full_name_private)} · ID ${esc(c.student_id_normalized)} · ${esc(c.phone_e164_private)} · ${esc(c.batch)}</p><img class="evidence-thumb" src="${imageUrl(c.id_front_media_id)}" alt="Candidate student ID front"/><img class="evidence-thumb" src="${imageUrl(c.id_back_media_id)}" alt="Candidate student ID back"/><small>Flagged ${new Date(c.created_at).toLocaleString()}. Compare evidence privately before deciding.</small></div><div class="button-row"><button class="button primary" data-identity-conflict="${c.id}" data-decision="duplicate_confirmed">Confirm duplicate</button><button class="button secondary" data-identity-conflict="${c.id}" data-decision="identity_not_duplicate">Not a duplicate</button></div></article>`,
        )
        .join("") ||
      empty(
        "No identity conflicts",
        "No duplicate-identity cases are waiting.",
      );
  } else if (panel === "reports") {
    const d = await api<any>("/admin/reports?status=open");
    content =
      d.reports
        .map(
          (r: any) =>
            `<article class="admin-row"><div><strong>${esc(r.target_type)} · ${esc(r.violation_code)}</strong><p>${esc(r.description ?? "No additional detail provided.")}</p><small>Reported by @${esc(r.reporter_username)} · ${new Date(r.created_at).toLocaleString()}</small></div><div class="button-row"><button class="button secondary" data-triage="${r.id}" data-status="under_review">Review</button><button class="link-button" data-triage="${r.id}" data-status="dismissed">Dismiss</button></div></article>`,
        )
        .join("") || empty("No open reports", "The report queue is clear.");
  } else if (panel === "appeals") {
    const d = await api<any>("/admin/appeals");
    content =
      d.appeals
        .map(
          (a: any) =>
            `<article class="admin-row"><div><strong>${esc(a.target_type)}</strong><p>${esc(a.message)}</p><small>${new Date(a.created_at).toLocaleString()}</small></div><div class="button-row"><button class="button primary" data-appeal="${a.id}" data-decision="upheld">Uphold</button><button class="button secondary" data-appeal="${a.id}" data-decision="overturned">Overturn</button></div></article>`,
        )
        .join("") ||
      empty(
        "No pending appeals",
        "Appeals awaiting a Founder decision appear here.",
      );
  } else if (panel === "users") {
    const d = await api<any>("/admin/users");
    content = `<div class="table-wrap"><table><thead><tr><th>Username</th><th>Verification</th><th>Campus</th><th>Joined</th></tr></thead><tbody>${d.users.map((u: any) => `<tr><td>@${esc(u.username_display)}</td><td>${esc(statusLabel(u.verification_status ?? "unverified"))}</td><td>${esc(u.campus ?? "—")}</td><td>${new Date(u.created_at).toLocaleDateString()}</td></tr>`).join("")}</tbody></table></div>`;
  } else if (panel === "identity-reviews") {
    const d = await api<any>("/admin/identity-hold-reviews");
    content =
      d.reviews
        .map(
          (h: any) =>
            `<article class="admin-row"><div><strong>${esc(h.hold_type)} · ${esc(h.reason_code)}</strong><p>${esc(h.reason_text ?? "No note")} · ${esc(h.university ?? "University unavailable")}</p><small>Review due ${new Date(h.next_review_at).toLocaleDateString()}</small></div><button class="button primary" data-hold-review="${h.id}" data-outcome="retained">Retain 24 months</button><button class="button danger-outline" data-hold-review="${h.id}" data-outcome="cleared">Clear hold</button></article>`,
        )
        .join("") ||
      empty(
        "No due reviews",
        "Identity protection holds are not due for review.",
      );
  } else if (panel === "restrictions") {
    const d = await api<any>("/admin/restrictions");
    const codes = [
      "block_platform_access",
      "block_marketplace_access",
      "block_marketplace_publish",
      "hide_marketplace_posts",
      "block_lost_found_access",
      "block_lost_found_publish",
      "hide_lost_found_posts",
      "hide_public_profile",
      "block_contact_view",
      "hide_own_contact",
      "restrict_account_login",
    ];
    content = `<form id="restriction-form" class="form-grid"><label>User ID<input name="userId" required/></label><label>Restriction<select name="restrictionCode">${codes.map((c) => `<option value="${c}">${c.replaceAll("_", " ")}</option>`).join("")}</select></label><label>Reason code<input name="reasonCode" required/></label><label>Expires at (optional)<input name="expiresAt" type="datetime-local"/></label><label class="span-2">Reason note<textarea name="reasonText" maxlength="500"></textarea></label><button class="button primary span-2">Apply restriction</button></form><h3>Active restrictions</h3>${d.restrictions.map((r: any) => `<article class="admin-row"><div><strong>@${esc(r.username_display)} · ${esc(r.restriction_code)}</strong><p>${esc(r.reason_code)} ${esc(r.reason_text ?? "")}</p><small>${r.expires_at ? `Expires ${new Date(r.expires_at).toLocaleString()}` : "No expiry"}</small></div><button class="button secondary" data-lift-restriction="${r.id}">Lift</button></article>`).join("") || empty("No active restrictions", "")}`;
  } else if (panel === "reference") {
    const ref = await api<any>("/admin/reference");
    const toggle = (kind: string, row: any, label: string) =>
      `<div class="history-row"><span>${esc(label)} · ${row.is_active ? "Active" : "Inactive"}</span><button class="link-button" data-reference-kind="${kind}" data-reference-id="${row.id}" data-active="${!row.is_active}">${row.is_active ? "Deactivate" : "Activate"}</button></div>`;
    content = `${ref.universities.map((r: any) => toggle("universities", r, r.name)).join("")}${ref.campuses.map((r: any) => toggle("campuses", r, r.name)).join("")}${ref.academicUnits.map((r: any) => toggle("academic_units", r, r.name)).join("")}${ref.categories.map((r: any) => toggle("categories", r, `${r.module}: ${r.name}`)).join("")}<hr/><form id="create-university" class="form-grid"><h3 class="span-2">Add university</h3><label>Name<input name="name" required/></label><label>Code<input name="code" required/></label><button class="button primary span-2">Add university</button></form><hr/><form id="create-campus" class="form-grid"><h3 class="span-2">Add campus</h3><label>University ID<input name="universityId" required/></label><label>Campus name<input name="name" required/></label><button class="button primary span-2">Add campus</button></form><hr/><form id="create-unit" class="form-grid"><h3 class="span-2">Add academic unit</h3><label>University ID<input name="universityId" required/></label><label>Campus ID<input name="campusId" required/></label><label>Unit name<input name="name" required/></label><label>Classification<input name="classification"/></label><button class="button primary span-2">Add unit</button></form><hr/><form id="create-category" class="form-grid"><h3 class="span-2">Add category</h3><label>Service<select name="module"><option value="marketplace">Marketplace</option><option value="lost_found">Lost & Found</option></select></label><label>Name<input name="name" required/></label><button class="button primary span-2">Add category</button></form><p class="muted">Only activate institution-approved catalogue entries.</p>`;
  } else if (panel === "service-management") {
    const d=await api<any>("/admin/services");
    content=`<form id="service-business-form" class="form-grid">
      <h3 class="span-2">Business profile</h3>
      <input type="hidden" name="businessId"/>
      <label>Business name<input name="name" required/></label><label>Shareable slug<input name="slug" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" required/></label>
      <label>Category<select name="category"><option value="barbershop">Barbershop</option><option value="printing">Printing</option></select></label>
      <label>Location<input name="location"/></label><label class="span-2">Description<textarea name="description" maxlength="1000"></textarea></label>
      <label>Business hours<input name="hours"/></label><label>Contact<input name="contact"/></label>
      <label class="span-2"><input type="checkbox" name="published" checked/> Published</label>
      <label class="span-2"><input type="checkbox" name="directoryVisible"/> Directory visible</label>
      <p class="span-2 muted">Campus administrators manage profiles and prices. Business owners do not get separate accounts or dashboards.</p>
      <div class="span-2 button-row"><button class="button primary" id="service-business-save">Save business profile</button><button type="button" class="button secondary" id="service-business-cancel" hidden>Cancel edit</button></div></form>
      <p id="service-save-feedback" role="status" aria-live="polite"></p>
      <h3>Business profiles & prices</h3>${d.businesses.map((b:any)=>`<article class="admin-row service-business-row"><div><strong>${esc(b.name)}</strong><p>${esc(b.category)} · ${esc(b.location||"No location")} · ${b.published?"Published":"Hidden"} · ${b.directory_visible?"Directory visible":"Direct link only"}</p>
      ${b.published?`<p><strong>Direct link:</strong> <a href="/?page=business-profile&slug=${encodeURIComponent(b.slug)}" target="_blank">campus.urhidu.com/?page=business-profile&amp;slug=${esc(b.slug)}</a></p>`:""}
      <div class="button-row"><button type="button" class="button secondary" data-business-edit="${esc(b.id)}" data-business-name="${esc(b.name)}" data-business-slug="${esc(b.slug)}" data-business-category="${esc(b.category)}" data-business-location="${esc(b.location||"")}" data-business-description="${esc(b.description||"")}" data-business-hours="${esc(b.hours||"")}" data-business-contact="${esc(b.contact||"")}" data-business-published="${b.published}" data-business-directory-visible="${b.directory_visible}">Edit profile</button><button type="button" class="button danger-outline" data-business-remove="${esc(b.id)}">Delete profile</button></div>
      ${b.published?`<form class="form-grid service-price-form" data-business-id="${esc(b.id)}"><label>Service name<input name="name" required/></label><label>Price (hundredths)<input name="priceHundredths" type="number" min="0" step="1" required/></label><button class="button secondary">Add price</button></form>`:""}</div></article>`).join("") || empty("No business profiles yet","Create a Campus-admin-managed profile to publish a service.")}
      <h3>Submitted orders</h3><div class="table-wrap"><table><thead><tr><th>Reference</th><th>Student</th><th>Business</th><th>Payment</th><th>Collection / delivery</th><th>Action</th></tr></thead><tbody>${d.orders.map((o:any)=>`<tr><td>${esc(o.order_reference)}</td><td>${esc(o.student_snapshot?.fullName||"Student")}</td><td>${esc(o.business_snapshot?.name||"Business")}</td><td>${esc(o.payment_status)}</td><td>${esc(o.collection_id||o.delivery_id||"—")}</td><td><select data-order-payment="${esc(o.id)}"><option value="pending" ${o.payment_status==="pending"?"selected":""}>Pending</option><option value="verified" ${o.payment_status==="verified"?"selected":""}>Verified</option><option value="rejected" ${o.payment_status==="rejected"?"selected":""}>Rejected</option></select></td></tr>`).join("")}</tbody></table></div>
      <h3>Barbershop settlements</h3><form id="settlement-form" class="form-grid"><label>Business<select name="businessId">${d.businesses.filter((b:any)=>b.category==="barbershop").map((b:any)=>`<option value="${esc(b.id)}">${esc(b.name)}</option>`).join("")}</select></label><label>Settlement day<input name="settlementDay" type="date" required/></label><label class="span-2">Transfer reference<input name="transferReference" required/></label><button class="button primary span-2">Record settlement</button></form>${d.settlements.map((s:any)=>`<div class="history-row"><div><strong>${esc(s.name)} · ${esc(s.settlement_day)}</strong><p>${(Number(s.advance_hundredths)/100).toFixed(2)} ETB · ${esc(s.transfer_reference)}</p></div></div>`).join("")}`;
  } else if (panel === "platform-settings") {
    const d = await api<any>("/admin/platform-settings");
    const cooldown =
      d.settings.find((s: any) => s.setting_key === "username_cooldown_days")
        ?.setting_value ?? 30;
    const maintenanceSetting =
      d.settings.find((s: any) => s.setting_key === "maintenance_mode")
        ?.setting_value ?? false;
    const maintenanceOn = maintenanceSetting === true;
    content = `<form id="platform-settings-form" class="form-stack">
      <section class="panel form-stack">
        <h3>Maintenance Mode</h3>
        <p class="muted" id="maintenance-status">Status: <strong>${maintenanceOn ? "Enabled" : "Disabled"}</strong></p>
        <p class="muted">Public access: <strong>${maintenanceOn ? "Restricted" : "Available"}</strong><br/>Administrator access: <strong>Available</strong></p>
        <label><input type="checkbox" name="maintenanceMode" ${maintenanceOn ? "checked" : ""}/> ${maintenanceOn ? "Maintenance Mode is enabled" : "Enable Maintenance Mode"}</label>
        <small class="muted">When ON, public and ordinary account access is replaced by the Major Updates announcement. Authorized administrators retain access.</small>
      </section>
      <label>Username change cooldown (days)<input type="number" name="usernameCooldownDays" min="0" max="365" value="${esc(cooldown)}" required/></label>
      <button class="button primary">Save settings</button>
    </form><div class="callout">Geofence configuration is stored per service, but GPS enforcement remains disabled until an approved policy defines coordinates and user consent.</div>`;
  } else if (panel === "marketplace" || panel === "lost-found") {
    const d = await api<any>(
      panel === "marketplace"
        ? "/admin/marketplace/listings"
        : "/admin/lost-found/reports",
    );
    const rows = panel === "marketplace" ? d.listings : d.reports;
    content =
      rows
        .map(
          (x: any) =>
            `<article class="admin-row"><div><strong>${esc(x.title ?? x.item_name)}</strong><p>${esc(statusLabel(x.status))} · @${esc(x.owner_user_id)}</p></div>${["active", "unavailable"].includes(x.status) ? `<button class="button danger-outline" data-admin-remove="${panel === "marketplace" ? "listing" : "lost_found"}:${x.id}">Remove content</button>` : ""}</article>`,
        )
        .join("") ||
      empty(
        "No service records",
        "Records appear here as students publish content.",
      );
  } else if (panel === "analytics") {
    const d = await api<any>("/admin/analytics/summary");
    content = `<p class="muted">${d.days} days · ${esc(d.timezone)}</p><div class="table-wrap"><table><thead><tr><th>Day</th><th>Event</th><th>Count</th><th>Unique students</th></tr></thead><tbody>${d.metrics.map((m: any) => `<tr><td>${esc(m.day)}</td><td>${esc(m.event_name)}</td><td>${m.count}</td><td>${m.unique_actors}</td></tr>`).join("")}</tbody></table></div>${await landingReport()}`;
  } else if (panel === "audit") {
    const d = await api<any>("/admin/audit");
    content = `<div class="table-wrap"><table><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Target</th><th>Reason</th></tr></thead><tbody>${d.entries.map((e: any) => `<tr><td>${new Date(e.created_at).toLocaleString()}</td><td>${esc(e.actor ?? "System")}</td><td>${esc(e.action)}</td><td>${esc(e.target_type)} ${esc(e.target_id)}</td><td>${esc(e.reason_code ?? "—")}</td></tr>`).join("")}</tbody></table></div>`;
  }
  return `${heading("ADMINISTRATION", "Campus dashboard", "Sensitive actions are permission-checked and recorded.")}
    <div class="button-row"><button class="button secondary" data-page="landing-preview">Preview public landing</button><button class="button secondary" data-page="auth-preview-login">Preview public login</button><button class="button secondary" data-page="auth-preview-register">Preview registration</button></div>
    <div class="admin-layout"><aside class="admin-sidebar" aria-label="Administrator navigation">${menu.map(([id, label]) => `<button data-admin-panel="${id}" class="${panel === id ? "selected" : ""}">${esc(label)}</button>`).join("")}</aside><section class="panel admin-main"><h2>${esc(menu.find(([id]) => id === panel)?.[1] ?? "Overview")}</h2>${content}</section></div>`;
}
async function mfaView(setup: boolean) {
  return setup
    ? `${heading("SECURITY", "Set up administrator MFA", "Use an authenticator app to protect student identity records and administrative actions.")}<section class="panel narrow"><button class="button primary" id="mfa-setup">Generate setup secret</button><div id="mfa-secret"></div><form id="mfa-confirm" class="form-stack" hidden><label>Six-digit authenticator code<input name="code" inputmode="numeric" pattern="[0-9]{6}" required /></label><button class="button primary">Confirm MFA</button></form></section>`
    : `${heading("SECURITY", "Administrator sign-in", "Enter the current six-digit code from your authenticator app.")}<form id="mfa-login" class="panel form-stack narrow"><label>Authenticator code<input name="code" inputmode="numeric" pattern="[0-9]{6}" required /></label><button class="button primary">Continue</button></form>`;
}
async function render() {
  if (loading) {
    renderPending = true;
    return;
  }
  loading = true;
  const stopLoading = showLoadingMessage("Loading Campus...", [
    { after: 3000, message: "Connecting to Campus..." },
    {
      after: 8000,
      message: "This is taking longer than usual. Please wait...",
    },
  ]);
  try {
    const params = new URLSearchParams(location.search);
    page = params.get("page") ?? "home";
    await refreshMaintenanceStatus();
    if (maintenanceState === "unknown") {
      unmountLanding?.();
      unmountLanding = undefined;
      root.innerHTML = maintenancePage();
      return;
    }
    if (
      maintenanceState === "on" &&
      !maintenanceAdminAccess &&
      !(
        (page === "admin-login" && !actor) ||
        ["mfa", "mfa-setup"].includes(page)
      )
    ) {
      unmountLanding?.();
      unmountLanding = undefined;
      root.innerHTML = maintenancePage();
      return;
    }
    if (
      maintenanceState === "on" &&
      !maintenanceAdminAccess &&
      !actor &&
      page === "admin-login"
    ) {
      unmountLanding?.();
      unmountLanding = undefined;
      shell(adminAuthView());
      renderAuthForm("login");
      return;
    }
    if (!actor) {
      try {
        await refreshCsrf();
        const data = await api<any>("/me");
        actor = {
          id: data.actor.id,
          email: data.actor.email,
          username: data.actor.username_display,
          role: data.actor.role,
          verificationStatus: data.actor.verificationStatus,
          mfaEnabled: data.actor.mfa_enabled,
          mfaVerified: data.actor.mfa_verified,
        };
      } catch {
        actor = null;
      }
    }
    if (!actor) {
      unmountLanding?.();
      unmountLanding = undefined;
      if (page === "home") {
        root.innerHTML = landingPage();
        syncThemeControls();
        unmountLanding = mountLanding(root, (url) => {
          history.pushState(null, "", url);
          void render();
        });
        return;
      }
      if (["barbershop","printing","business-profile"].includes(page)) {
        try {
          let content="";
          if (page==="barbershop") content=await serviceDirectoryView("barbershop");
          else if (page==="printing") content=await serviceDirectoryView("printing");
          else content=await businessProfileView(new URLSearchParams(location.search).get("slug")||"");
          shell(content);
          return;
        } catch (e) {
          shell(`${heading("SERVICE UNAVAILABLE","We could not load this page",mapError(e).message)}<button class="button secondary" data-page="home">Go home</button>`);
          return;
        }
      }
      if (page === "service-order") {
        const returnUrl=location.pathname+location.search;
        sessionStorage.setItem("campus_return_to",returnUrl);
        history.replaceState(null,"","/?page=signin");
        page="signin";
      }
      shell(authView());
      renderAuthForm(page === "register" ? "register" : "login");
      return;
    }
    unmountLanding?.();
    unmountLanding = undefined;
    if (
      maintenanceState === "on" &&
      maintenanceAdminAccess &&
      page === "landing-preview"
    ) {
      root.innerHTML = landingPage();
      syncThemeControls();
      unmountLanding = mountLanding(root, (url) => {
        history.pushState(null, "", url);
        void render();
      });
      return;
    }
    if (
      maintenanceState === "on" &&
      maintenanceAdminAccess &&
      page === "auth-preview-login"
    ) {
      shell(authView());
      renderAuthForm("login");
      return;
    }
    if (
      maintenanceState === "on" &&
      maintenanceAdminAccess &&
      page === "auth-preview-register"
    ) {
      shell(authView());
      renderAuthForm("register");
      return;
    }
    if (page === "signin") page = "home";
    if (
      !actor.role &&
      actor.verificationStatus !== "verified" &&
      page === "home"
    ) {
      page = "account";
      history.replaceState(null, "", "/?page=account&section=verification");
    }
    if (actor.role && !actor.mfaEnabled && page !== "mfa-setup") {
      page = "mfa-setup";
      history.replaceState(null, "", "/?page=mfa-setup");
    } else if (
      actor.role &&
      actor.mfaEnabled &&
      !actor.mfaVerified &&
      page !== "mfa"
    ) {
      page = "mfa";
      history.replaceState(null, "", "/?page=mfa");
    }
    if (
      ![
        "home",
        "admin-login",
        "landing-preview",
        "auth-preview-login",
        "auth-preview-register",
        "marketplace",
        "lost-found",
        "notifications",
        "account",
        "help",
        "create-listing",
        "create-report",
        "my-activity",
        "matches",
        "delete-account",
        "admin",
        "mfa",
        "mfa-setup",
        "profile",
        "listing",
        "report-detail",
        "barbershop",
        "printing",
        "business-profile",
        "service-order",
      ].includes(page)
    )
      page = "home";
    try {
      let content = "";
      let serviceOrderMount: (()=>void)|undefined;
      if (page === "home") content = homeView();
      else if (page === "marketplace") content = await marketView();
      else if (page === "lost-found") content = await lostFoundView();
      else if (page === "barbershop") content = await serviceDirectoryView("barbershop");
      else if (page === "printing") content = await serviceDirectoryView("printing");
      else if (page === "business-profile") content = await businessProfileView(new URLSearchParams(location.search).get("slug")||"");
      else if (page === "service-order") {
        const businessId=new URLSearchParams(location.search).get("business")||"";
        const view=await serviceOrderView(businessId);
        content=view.content;
        serviceOrderMount=view.mount;
      }
      else if (page === "account") content = await accountView();
      else if (page === "help")
        content = helpCenterView(
          new URLSearchParams(location.search).get("category"),
        );
      else if (page === "profile") content = await publicProfileView();
      else if (page === "listing") content = await detailView("listing");
      else if (page === "report-detail") content = await detailView("report");
      else if (page === "create-listing") content = await createListingView();
      else if (page === "create-report") content = await createReportView();
      else if (page === "my-activity") content = await myActivityView();
      else if (page === "notifications") content = await notificationsView();
      else if (page === "matches") content = await matchesView();
      else if (page === "delete-account") content = await deleteAccountView();
      else if (page === "admin") content = await adminView();
      else if (page === "mfa" || page === "mfa-setup")
        content = await mfaView(page === "mfa-setup");
      shell(content);
      bindPage();
      serviceOrderMount?.();
    } catch (e) {
      shell(
        `${heading("SOMETHING WENT WRONG", "We could not load this page", mapError(e).message)}<button class="button secondary" data-page="home">Go home</button>`,
      );
    }
  } finally {
    stopLoading();
    loading = false;
    if (renderPending) {
      renderPending = false;
      queueMicrotask(() => void render());
    }
  }
}

async function upload(file: File, context: string) {
  const fd = new FormData();
  fd.append("context", context);
  fd.append("file", file);
  const result = await api<any>("/media/uploads", { method: "POST", body: fd });
  return result.media.id as string;
}
function bindPage() {
  bindLandingReport(root);
  bindFeedbackInbox(root, () => void render());
  if (page==="admin" && location.hash==="#service-management") {
    const businessForm=root.querySelector<HTMLFormElement>("#service-business-form");
    businessForm?.addEventListener("submit",wrapAction(async e=>{
      e.preventDefault();
      const fd=new FormData(e.currentTarget as HTMLFormElement);
      const businessId=String(fd.get("businessId")??"");
      const saved=await api<any>(businessId?`/admin/services/businesses/${encodeURIComponent(businessId)}`:"/admin/services/businesses",{method:businessId?"PATCH":"POST",body:JSON.stringify({
        name:fd.get("name"),slug:fd.get("slug"),category:fd.get("category"),location:fd.get("location"),
        description:fd.get("description"),hours:fd.get("hours"),contact:fd.get("contact"),
        published:fd.get("published")==="on",directoryVisible:fd.get("directoryVisible")==="on"
      })});
      const b=saved.business;
      const feedback=root.querySelector<HTMLElement>("#service-save-feedback");
      if (feedback) {
        feedback.textContent=b.published
          ? `Published successfully: ${b.name}. Direct link: /?page=business-profile&slug=${b.slug}`
          : `Saved ${b.name} as hidden. Enable Published and save again to make it public.`;
      }
      notify(b.published?"Business published successfully.":"Business saved as hidden.","success");
      void render();
    }));
    root.querySelector("#service-business-cancel")?.addEventListener("click",()=>{
      businessForm?.reset();
      if (businessForm) (businessForm.elements.namedItem("businessId") as HTMLInputElement).value="";
      const saveButton=root.querySelector<HTMLButtonElement>("#service-business-save");
      if(saveButton) saveButton.textContent="Save business profile";
      const cancelButton=root.querySelector<HTMLButtonElement>("#service-business-cancel");
      if(cancelButton) cancelButton.hidden=true;
    });
    root.querySelectorAll<HTMLButtonElement>("[data-business-edit]").forEach(button=>{
      button.addEventListener("click",()=>{
        if(!businessForm) return;
        (businessForm.elements.namedItem("businessId") as HTMLInputElement).value=button.dataset.businessEdit||"";
        (businessForm.elements.namedItem("name") as HTMLInputElement).value=button.dataset.businessName||"";
        (businessForm.elements.namedItem("slug") as HTMLInputElement).value=button.dataset.businessSlug||"";
        (businessForm.elements.namedItem("category") as HTMLSelectElement).value=button.dataset.businessCategory||"printing";
        (businessForm.elements.namedItem("location") as HTMLInputElement).value=button.dataset.businessLocation||"";
        (businessForm.elements.namedItem("description") as HTMLTextAreaElement).value=button.dataset.businessDescription||"";
        (businessForm.elements.namedItem("hours") as HTMLInputElement).value=button.dataset.businessHours||"";
        (businessForm.elements.namedItem("contact") as HTMLInputElement).value=button.dataset.businessContact||"";
        (businessForm.elements.namedItem("published") as HTMLInputElement).checked=button.dataset.businessPublished==="true";
        (businessForm.elements.namedItem("directoryVisible") as HTMLInputElement).checked=button.dataset.businessDirectoryVisible==="true";
        const saveButton=root.querySelector<HTMLButtonElement>("#service-business-save");
        if(saveButton) saveButton.textContent="Update business profile";
        const cancelButton=root.querySelector<HTMLButtonElement>("#service-business-cancel");
        if(cancelButton) cancelButton.hidden=false;
        (businessForm.elements.namedItem("name") as HTMLInputElement).focus();
      });
    });
    root.querySelectorAll<HTMLButtonElement>("[data-business-remove]").forEach(button=>{
      button.addEventListener("click",wrapAction(async()=>{
        if(!(await confirmDialog("Delete business profile","Remove this profile from Campus? If orders or settlements exist, the profile will be hidden while its history is retained.",true))) return;
        const result=await api<any>(`/admin/services/businesses/${encodeURIComponent(button.dataset.businessRemove!)}`,{method:"DELETE"});
        notify(result.archived
          ?"Profile removed from public listings; its order and settlement history was retained."
          :"Business profile deleted.","success");
        void render();
      }));
    });
    root.querySelectorAll<HTMLFormElement>(".service-price-form").forEach(form=>{
      form.addEventListener("submit",wrapAction(async e=>{
        e.preventDefault();
        const fd=new FormData(e.currentTarget as HTMLFormElement);
        await api(`/admin/services/businesses/${form.dataset.businessId}/prices`,{method:"POST",body:JSON.stringify({
          name:fd.get("name"),priceHundredths:Number(fd.get("priceHundredths"))
        })});
        notify("Service price saved.","success"); void render();
      }));
    });
    root.querySelectorAll<HTMLSelectElement>("[data-order-payment]").forEach(select=>{
      select.addEventListener("change",wrapAction(async ()=>{
        await api(`/admin/services/orders/${select.dataset.orderPayment}/payment`,{method:"PATCH",body:JSON.stringify({status:select.value})});
        notify("Payment status updated.","success"); void render();
      }));
    });
    const settlementForm=root.querySelector<HTMLFormElement>("#settlement-form");
    settlementForm?.addEventListener("submit",wrapAction(async e=>{
      e.preventDefault();
      const fd=new FormData(e.currentTarget as HTMLFormElement);
      await api("/admin/services/settlements",{method:"POST",body:JSON.stringify({
        businessId:fd.get("businessId"),settlementDay:fd.get("settlementDay"),transferReference:fd.get("transferReference")
      })});
      notify("Settlement recorded.","success"); void render();
    }));
  }
  const restrictionsPanel =
    page === "account"
      ? root.querySelector<HTMLElement>("#main > section.panel")
      : null;
  if (restrictionsPanel && appealTargets.length) {
    const appealOptions = document.createElement("div");
    appealOptions.className = "appeal-options";
    appealOptions.innerHTML = `<h3>Other appealable decisions</h3>${appealTargets.map((t: any) => `<div class="history-row"><span>${esc(t.target_type.replaceAll("_", " "))}: ${esc(t.label)}</span>${t.appealPending ? `<span>Appeal pending</span>` : `<button class="link-button" data-appeal-target="${esc(t.id)}" data-appeal-type="${esc(t.target_type)}">Appeal</button>`}</div>`).join("")}`;
    restrictionsPanel.insertBefore(
      appealOptions,
      restrictionsPanel.querySelector("#student-appeal-form"),
    );
  }
  if (page === "account")
    organizeAccountNavigation(
      root,
      new URLSearchParams(location.search).get("section"),
      (section) => {
        history.pushState(
          null,
          "",
          section
            ? `/?page=account&section=${encodeURIComponent(section)}`
            : "/?page=account",
        );
        void render();
      },
      setPage,
      actor
        ? {
            username: actor.username,
            verified: actor.verificationStatus === "verified",
          }
        : undefined,
    );
  if (page === "help")
    root.querySelectorAll<HTMLElement>("[data-help-category]").forEach((el) =>
      el.addEventListener("click", (event) => {
        event.preventDefault();
        history.pushState(
          null,
          "",
          `/?page=help&category=${encodeURIComponent(el.dataset.helpCategory!)}`,
        );
        void render();
      }),
    );
  bindSearch("market");
  bindSearch("lf");
  root
    .querySelectorAll<HTMLButtonElement>("[data-clear-search]")
    .forEach((button) =>
      button.addEventListener("click", () => {
        const input = root.querySelector<HTMLInputElement>(
          button.dataset.clearSearch === "market"
            ? "#market-search"
            : "#lf-search",
        );
        if (input) {
          input.value = "";
          input.dispatchEvent(new Event("input"));
          input.focus();
        }
      }),
    );
  root
    .querySelector<HTMLSelectElement>("#market-type")
    ?.addEventListener("change", (e) => {
      marketType = (e.currentTarget as HTMLSelectElement).value;
      void refreshSection();
    });
  root
    .querySelector<HTMLSelectElement>("#market-campus")
    ?.addEventListener("change", (e) => {
      marketCampus = (e.currentTarget as HTMLSelectElement).value;
      void refreshSection();
    });
  root
    .querySelector<HTMLInputElement>("#market-available")
    ?.addEventListener("change", (e) => {
      marketAvailable = (e.currentTarget as HTMLInputElement).checked;
      void refreshSection();
    });
  root.querySelectorAll<HTMLElement>("[data-lf-type]").forEach((x) =>
    x.addEventListener("click", async () => {
      lfType = x.dataset.lfType ?? "lost";
      void refreshSection();
    }),
  );
  root
    .querySelector<HTMLSelectElement>("#lf-campus")
    ?.addEventListener("change", (e) => {
      lfCampus = (e.currentTarget as HTMLSelectElement).value;
      void refreshSection();
    });
  root.querySelectorAll<HTMLElement>("[data-category]").forEach((x) =>
    x.addEventListener("click", async () => {
      marketCategory = x.dataset.category ?? "";
      void refreshSection();
    }),
  );
  root.querySelectorAll<HTMLElement>("[data-lf-category]").forEach((x) =>
    x.addEventListener("click", () => {
      lfCategory = x.dataset.lfCategory ?? "";
      void refreshSection();
    }),
  );
  bindCardNavigation(root);
  bindGallery();
  bindContactButtons();
  root.querySelectorAll<HTMLElement>("[data-report]").forEach((x) =>
    x.addEventListener(
      "click",
      wrapAction(() => reportContent(x.dataset.report!)),
    ),
  );
  root.querySelector<HTMLFormElement>("#listing-form")?.addEventListener(
    "submit",
    wrapAction((e) => {
      e.preventDefault();
      return publishListing(e.currentTarget as HTMLFormElement);
    }),
  );
  root.querySelector<HTMLFormElement>("#report-form")?.addEventListener(
    "submit",
    wrapAction((e) => {
      e.preventDefault();
      return publishReport(e.currentTarget as HTMLFormElement);
    }),
  );
  for (const form of root.querySelectorAll<HTMLTextAreaElement>(
    'textarea[name="description"]',
  ))
    form.addEventListener("input", () => {
      const target = root.querySelector("#description-count");
      if (target) target.textContent = `${form.value.length} / 500 characters`;
    });
  root
    .querySelector<HTMLSelectElement>("#listing-type")
    ?.addEventListener("change", (e) => {
      const type = (e.currentTarget as HTMLSelectElement).value;
      const wrap = root.querySelector<HTMLElement>("#borrow-days-wrap");
      if (wrap) {
        wrap.hidden = !type.includes("borrow");
        const input = wrap.querySelector("input");
        if (input) input.required = !wrap.hidden;
      }
    });
  root
    .querySelector<HTMLSelectElement>("#report-type")
    ?.addEventListener("change", (e) => {
      const found = (e.currentTarget as HTMLSelectElement).value === "found";
      const file = root.querySelector<HTMLInputElement>(
        '#report-form input[name="image"]',
      );
      if (file) file.required = found;
      const label = root.querySelector("#report-image-label small");
      if (label)
        label.textContent = found
          ? "Exactly one photo is required."
          : "One photo is optional.";
    });
  if (root.querySelector("#verification-form")) void loadCatalogs();
  root.querySelector<HTMLFormElement>("#profile-form")?.addEventListener(
    "submit",
    wrapAction((e) => {
      e.preventDefault();
      const f = e.currentTarget as HTMLFormElement;
      return (async () => {
        const avatar = f.querySelector<HTMLInputElement>('input[name="avatar"]')
          ?.files?.[0];
        const avatarMediaId = avatar
          ? await upload(avatar, "profile_avatar")
          : undefined;
        await api("/me/profile", {
          method: "PATCH",
          body: JSON.stringify({
            username: new FormData(f).get("username"),
            bio: new FormData(f).get("bio"),
            ...(avatarMediaId ? { avatarMediaId } : {}),
          }),
        });
        notify("Profile updated.");
        await render();
      })();
    }),
  );
  root.querySelectorAll<HTMLElement>("[data-appeal-target]").forEach((x) =>
    x.addEventListener("click", () => {
      const form = root.querySelector<HTMLFormElement>("#student-appeal-form");
      if (!form) return;
      (form.elements.namedItem("targetId") as HTMLInputElement).value =
        x.dataset.appealTarget!;
      (form.elements.namedItem("targetType") as HTMLInputElement).value =
        x.dataset.appealType ?? "account_restriction";
      form.hidden = false;
      form.scrollIntoView({ behavior: "smooth", block: "center" });
    }),
  );
  root.querySelector<HTMLFormElement>("#student-appeal-form")?.addEventListener(
    "submit",
    wrapAction((e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget as HTMLFormElement);
      return api("/me/appeals", {
        method: "POST",
        body: JSON.stringify({
          targetType: f.get("targetType"),
          targetId: f.get("targetId"),
          message: f.get("message"),
        }),
      }).then(() => {
        notify("Appeal submitted for Founder review.");
        void render();
      });
    }),
  );
  root
    .querySelector<HTMLFormElement>("#notification-preferences")
    ?.addEventListener(
      "submit",
      wrapAction((e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget as HTMLFormElement);
        return api("/me/notification-preferences", {
          method: "PATCH",
          body: JSON.stringify({
            emailLfMatches: f.has("emailLfMatches"),
            emailExpirations: f.has("emailExpirations"),
          }),
        }).then(() => notify("Notification settings saved."));
      }),
    );
  root.querySelector<HTMLFormElement>("#change-password")?.addEventListener(
    "submit",
    wrapAction((e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget as HTMLFormElement);
      return api("/auth/password/change", {
        method: "POST",
        body: JSON.stringify({
          currentPassword: f.get("currentPassword"),
          password: f.get("password"),
        }),
      }).then(() => {
        actor = null;
        setCsrf("");
        setPage("signin");
        notify("Password changed. Sign in again.");
      });
    }),
  );
  root.querySelector("#revoke-other-sessions")?.addEventListener(
    "click",
    wrapAction(() =>
      api("/me/sessions/revoke-others", { method: "POST", body: "{}" }).then(
        () => {
          notify("Other devices signed out.");
          void render();
        },
      ),
    ),
  );
  root.querySelectorAll<HTMLElement>("[data-revoke-session]").forEach((x) =>
    x.addEventListener(
      "click",
      wrapAction(() =>
        api(`/me/sessions/${x.dataset.revokeSession}`, {
          method: "DELETE",
        }).then(() => {
          notify("Session signed out.");
          void render();
        }),
      ),
    ),
  );
  root.querySelector<HTMLFormElement>("#verification-form")?.addEventListener(
    "submit",
    wrapAction((e) => {
      e.preventDefault();
      return submitVerification(e.currentTarget as HTMLFormElement);
    }),
  );
  root.querySelector<HTMLFormElement>("#delete-account-form")?.addEventListener(
    "submit",
    wrapAction((e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget as HTMLFormElement);
      return (async () => {
        if (
          !(await confirmDialog(
            "Delete account",
            "Permanently delete your Campus account?",
            true,
          ))
        )
          return;
        await api("/me/account", {
          method: "DELETE",
          body: JSON.stringify({
            password: f.get("password"),
            confirm: f.get("confirm"),
          }),
        });
        actor = null;
        setCsrf("");
        setPage("signin");
        notify("Account deleted.");
      })();
    }),
  );
  root.querySelectorAll<HTMLElement>('[data-page="admin"]');
  root.querySelectorAll<HTMLElement>("[data-admin-panel]").forEach((x) =>
    x.addEventListener("click", () => {
      location.hash = x.dataset.adminPanel ?? "";
      void render();
    }),
  );
  root
    .querySelectorAll<HTMLFormElement>(
      "#create-university,#create-campus,#create-unit,#create-category",
    )
    .forEach((form) =>
      form.addEventListener(
        "submit",
        wrapAction((e) => {
          e.preventDefault();
          const f = new FormData(form);
          const [route, body] =
            form.id === "create-university"
              ? [
                  "/admin/universities",
                  { name: f.get("name"), code: f.get("code") },
                ]
              : form.id === "create-campus"
                ? [
                    "/admin/campuses",
                    {
                      universityId: f.get("universityId"),
                      name: f.get("name"),
                    },
                  ]
                : form.id === "create-unit"
                  ? [
                      "/admin/academic-units",
                      {
                        universityId: f.get("universityId"),
                        campusId: f.get("campusId"),
                        name: f.get("name"),
                        classification: f.get("classification"),
                      },
                    ]
                  : [
                      "/admin/categories",
                      { module: f.get("module"), name: f.get("name") },
                    ];
          return api(route, {
            method: "POST",
            body: JSON.stringify(body),
          }).then(() => {
            notify("Reference record added.");
            void render();
          });
        }),
      ),
    );
  root.querySelector<HTMLFormElement>("#restriction-form")?.addEventListener(
    "submit",
    wrapAction((e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget as HTMLFormElement);
      return api("/admin/restrictions", {
        method: "POST",
        body: JSON.stringify({
          userId: f.get("userId"),
          restrictionCode: f.get("restrictionCode"),
          reasonCode: f.get("reasonCode"),
          reasonText: f.get("reasonText"),
          expiresAt: f.get("expiresAt") || null,
        }),
      }).then(() => {
        notify("Restriction applied.");
        void render();
      });
    }),
  );
  root.querySelectorAll<HTMLElement>("[data-lift-restriction]").forEach((x) =>
    x.addEventListener(
      "click",
      wrapAction(async () => {
        const reasonCode = await askInApp("Lift restriction", "Reason code:");
        if (!reasonCode) return;
        return api(`/admin/restrictions/${x.dataset.liftRestriction}/lift`, {
          method: "POST",
          body: JSON.stringify({ reasonCode }),
        }).then(() => {
          notify("Restriction lifted.");
          void render();
        });
      }),
    ),
  );
  root.querySelector<HTMLFormElement>("#maintenance-settings-form")?.addEventListener(
    "submit",
    wrapAction(async (e) => {
      e.preventDefault();
      const enabled = new FormData(e.currentTarget as HTMLFormElement).has("maintenanceMode");
      if (!(await confirmDialog(
        enabled ? "Enable maintenance announcement?" : "Disable maintenance announcement?",
        "This saves the announcement setting. API access restrictions are not implemented yet.",
      ))) return;
      await api("/admin/platform-settings", {
        method: "PATCH",
        body: JSON.stringify({ maintenanceMode: enabled }),
      });
      notify("Maintenance setting saved.");
      void render();
    }),
  );
  root
    .querySelector<HTMLFormElement>("#platform-settings-form")
    ?.addEventListener(
      "submit",
      wrapAction(async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget as HTMLFormElement);
        const maintenanceMode = f.has("maintenanceMode");
        const statusText = root.querySelector<HTMLElement>(
          "#maintenance-status",
        )?.textContent;
        const currentlyOn =
          statusText?.includes("ON") === true ||
          statusText?.includes("Enabled") === true;
        if (maintenanceMode !== currentlyOn) {
          const confirmed = await confirmDialog(
            maintenanceMode
              ? "Enable Maintenance Mode?"
              : "Disable Maintenance Mode?",
            maintenanceMode
              ? "Campus will immediately show the Major Updates announcement to public visitors and ordinary accounts."
              : "Campus will immediately reopen to public visitors and ordinary accounts.",
            maintenanceMode,
          );
          if (!confirmed) return;
        }
        await api("/admin/platform-settings", {
          method: "PATCH",
          body: JSON.stringify({
            usernameCooldownDays: Number(f.get("usernameCooldownDays")),
            maintenanceMode,
          }),
        });
        notify("Platform settings saved.");
        await refreshMaintenanceStatus();
        void render();
      }),
    );
  root.querySelectorAll<HTMLElement>("[data-hold-review]").forEach((x) =>
    x.addEventListener(
      "click",
      wrapAction(async () => {
        const reasonCode = await askInApp(
          "Review identity hold",
          "Review reason code:",
        );
        if (!reasonCode) return;
        return api(`/admin/identity-holds/${x.dataset.holdReview}/review`, {
          method: "POST",
          body: JSON.stringify({ outcome: x.dataset.outcome, reasonCode }),
        }).then(() => {
          notify("Hold review recorded.");
          void render();
        });
      }),
    ),
  );
  root.querySelectorAll<HTMLElement>("[data-identity-conflict]").forEach((x) =>
    x.addEventListener(
      "click",
      wrapAction(async () => {
        const note = await askInApp(
          "Resolve identity conflict",
          "Explain the evidence and decision:",
          true,
        );
        if (!note) return;
        return api(
          `/admin/identity-conflicts/${x.dataset.identityConflict}/decision`,
          {
            method: "POST",
            body: JSON.stringify({ decision: x.dataset.decision, note }),
          },
        ).then(() => {
          notify("Identity conflict decision recorded.");
          void render();
        });
      }),
    ),
  );
  root.querySelectorAll<HTMLElement>("[data-reference-kind]").forEach((x) =>
    x.addEventListener(
      "click",
      wrapAction(() => {
        return api(
          `/admin/reference/${x.dataset.referenceKind}/${x.dataset.referenceId}/status`,
          {
            method: "PATCH",
            body: JSON.stringify({ active: x.dataset.active === "true" }),
          },
        ).then(() => {
          notify("Reference status updated.");
          void render();
        });
      }),
    ),
  );
  root.querySelectorAll<HTMLElement>("[data-verification]").forEach((x) =>
    x.addEventListener(
      "click",
      wrapAction(() =>
        decideVerification(x.dataset.verification!, x.dataset.decision!),
      ),
    ),
  );
  root.querySelectorAll<HTMLElement>("[data-triage]").forEach((x) =>
    x.addEventListener(
      "click",
      wrapAction(() =>
        api(`/admin/reports/${x.dataset.triage}/triage`, {
          method: "POST",
          body: JSON.stringify({ status: x.dataset.status }),
        }).then(() => render()),
      ),
    ),
  );
  root.querySelectorAll<HTMLElement>("[data-appeal]").forEach((x) =>
    x.addEventListener(
      "click",
      wrapAction(() => decideAppeal(x.dataset.appeal!, x.dataset.decision!)),
    ),
  );
  root.querySelectorAll<HTMLElement>("[data-admin-remove]").forEach((x) =>
    x.addEventListener(
      "click",
      wrapAction(() => removeContent(x.dataset.adminRemove!)),
    ),
  );
  root.querySelectorAll<HTMLElement>("[data-listing-status]").forEach((x) =>
    x.addEventListener(
      "click",
      wrapAction(() =>
        api(`/marketplace/listings/${x.dataset.listingStatus}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status: x.dataset.status }),
        }).then(() => render()),
      ),
    ),
  );
  root.querySelectorAll<HTMLElement>("[data-delete-listing]").forEach((x) =>
    x.addEventListener(
      "click",
      wrapAction(async () => {
        if (
          !(await confirmDialog(
            "Delete listing",
            "Delete this listing? This cannot be undone.",
            true,
          ))
        )
          return;
        await api(`/marketplace/listings/${x.dataset.deleteListing}`, {
          method: "DELETE",
        });
        notify("Listing deleted.");
        await render();
      }),
    ),
  );
  root.querySelectorAll<HTMLElement>("[data-delete-report]").forEach((x) =>
    x.addEventListener(
      "click",
      wrapAction(async () => {
        if (
          !(await confirmDialog(
            "Delete report",
            "Delete this report? This cannot be undone.",
            true,
          ))
        )
          return;
        await api(`/lost-found/reports/${x.dataset.deleteReport}`, {
          method: "DELETE",
        });
        notify("Report deleted.");
        await render();
      }),
    ),
  );
  root.querySelectorAll<HTMLElement>("[data-read]").forEach((x) =>
    x.addEventListener(
      "click",
      wrapAction(() =>
        api(`/me/notifications/${x.dataset.read}/read`, {
          method: "POST",
        }).then(() => render()),
      ),
    ),
  );
  const uni = root.querySelector<HTMLSelectElement>("#uni-select");
  if (uni) void loadUniversities(uni);
  root.querySelector("#mfa-setup")?.addEventListener(
    "click",
    wrapAction(() => setupMfa()),
  );
  root.querySelector<HTMLFormElement>("#mfa-confirm")?.addEventListener(
    "submit",
    wrapAction((e) => {
      e.preventDefault();
      return confirmMfa(new FormData(e.currentTarget as HTMLFormElement));
    }),
  );
  root.querySelector<HTMLFormElement>("#mfa-login")?.addEventListener(
    "submit",
    wrapAction((e) => {
      e.preventDefault();
      return completeMfaLogin(new FormData(e.currentTarget as HTMLFormElement));
    }),
  );
}
async function refreshSection() {
  searchVersion++;
  const y = window.scrollY;
  await render();
  window.scrollTo(0, y);
}
function bindCardNavigation(scope: ParentNode) {
  scope.querySelectorAll<HTMLElement>(".listing-card").forEach((card) => {
    card.addEventListener("click", (event) => {
      if (event.target instanceof Element && !event.target.closest("button, a"))
        card.querySelector<HTMLButtonElement>(".card-title")?.click();
    });
  });
  for (const [selector, target, key] of [
    ["[data-detail-listing]", "listing", "detailListing"],
    ["[data-detail-report]", "report-detail", "detailReport"],
    ["[data-profile]", "profile", "profile"],
  ]) {
    scope.querySelectorAll<HTMLElement>(selector).forEach((el) =>
      el.addEventListener("click", () => {
        const value = el.dataset[key] ?? "";
        searchVersion++;
        history.pushState(
          null,
          "",
          `/?page=${target}&${target === "profile" ? "u" : "id"}=${encodeURIComponent(value)}`,
        );
        page = target;
        void render();
      }),
    );
  }
}
function bindSearch(kind: "market" | "lf") {
  const input = root.querySelector<HTMLInputElement>(
    kind === "market" ? "#market-search" : "#lf-search",
  );
  const grid = root.querySelector<HTMLElement>(".listing-grid");
  if (!input || !grid) return;
  const status = document.createElement("p");
  status.className = "search-status";
  status.setAttribute("role", "status");
  grid.before(status);
  let timer = 0;
  input.addEventListener("input", () => {
    if (kind === "market") marketQuery = input.value;
    else lfQuery = input.value;
    const version = ++searchVersion;
    clearTimeout(timer);
    status.textContent = "Searching…";
    grid.setAttribute("aria-busy", "true");
    timer = window.setTimeout(async () => {
      const params = new URLSearchParams();
      const q = input.value.trim();
      if (q) params.set("q", q);
      if (kind === "market") {
        if (marketType) params.set("type", marketType);
        if (marketCategory) params.set("category", marketCategory);
        if (marketCampus) params.set("campus", marketCampus);
        if (marketAvailable) params.set("available", "true");
      } else {
        if (lfType) params.set("type", lfType);
        if (lfCategory) params.set("category", lfCategory);
        if (lfCampus) params.set("campus", lfCampus);
      }
      try {
        const data = await api<any>(
          `${kind === "market" ? "/marketplace/listings" : "/lost-found/reports"}?${params}`,
        );
        if (version !== searchVersion || !grid.isConnected) return;
        const items = kind === "market" ? data.listings : data.reports;
        grid.innerHTML =
          items
            .map((item: any) =>
              feedCard(item, kind === "market" ? "listing" : "report"),
            )
            .join("") ||
          empty(
            "No matches found",
            "Try a different search or adjust your filters.",
          );
        bindCardNavigation(grid);
        bindImageFallbacks(grid);
        status.textContent = q ? `${items.length} results` : "";
      } catch {
        if (version !== searchVersion || !grid.isConnected) return;
        grid.innerHTML = empty("Search unavailable", "Try searching again.");
        status.textContent = "Could not load results.";
      } finally {
        if (version === searchVersion) grid.removeAttribute("aria-busy");
      }
    }, 350);
  });
}
function bindImageFallbacks(scope: ParentNode) {
  scope.querySelectorAll<HTMLImageElement>("img").forEach((img) => {
    if (img.dataset.mediaId && img.dataset.mediaBound !== "true") {
      img.dataset.mediaBound = "true";
      img.hidden = true;
      void fetchImage(img.dataset.mediaId)
        .then((blob) => {
          if (!img.isConnected) return;
          const url = URL.createObjectURL(blob);
          const release = () => URL.revokeObjectURL(url);
          img.addEventListener(
            "load",
            () => {
              img.hidden = false;
              release();
            },
            { once: true },
          );
          img.addEventListener("error", release, { once: true });
          img.src = url;
        })
        .catch(() => img.classList.add("image-unavailable"));
    }
    const fallback = () => {
      img.hidden = true;
      img.classList.add("image-unavailable");
    };
    img.addEventListener("error", fallback, { once: true });
    if (!img.dataset.mediaId && img.complete && img.naturalWidth === 0)
      fallback();
  });
}
function bindGallery() {
  const track = root.querySelector<HTMLElement>(".detail-gallery");
  if (!track) return;
  const count = track.children.length;
  const label = root.querySelector<HTMLElement>(".gallery-count");
  const buttons = root.querySelectorAll<HTMLButtonElement>(
    "[data-gallery-step]",
  );
  const index = () =>
    Math.min(
      count - 1,
      Math.max(0, Math.round(track.scrollLeft / (track.clientWidth || 1))),
    );
  const update = () => {
    const current = index();
    if (label) label.textContent = `${current + 1} / ${count}`;
    buttons.forEach((button) => {
      const step = Number(button.dataset.galleryStep);
      button.disabled = step < 0 ? current === 0 : current === count - 1;
    });
  };
  buttons.forEach((button) =>
    button.addEventListener("click", () => {
      track.scrollTo({
        left:
          (index() + Number(button.dataset.galleryStep)) * track.clientWidth,
        behavior: "smooth",
      });
    }),
  );
  track.addEventListener("scroll", update, { passive: true });
  update();
}
function bindContactButtons() {
  for (const [selector, path] of [
    ["[data-contact]", "/marketplace/listings/"],
    ["[data-lf-contact]", "/lost-found/reports/"],
  ]) {
    root.querySelectorAll<HTMLElement>(selector).forEach((button) => {
      button.addEventListener(
        "click",
        wrapAction(async () => {
          const id = button.dataset.contact ?? button.dataset.lfContact;
          const data = await api<any>(path + id + "/contact-reveal", {
            method: "POST",
          });
          await showInApp(
            "Contact details",
            [data.contact.phone, data.contact.telegram]
              .filter(Boolean)
              .join(" · ") +
              "\n\n" +
              data.warning,
          );
        }),
      );
    });
  }
}
async function publishListing(form: HTMLFormElement) {
  const f = new FormData(form);
  const type = String(f.get("listingType"));
  const files = Array.from(
    form.querySelector<HTMLInputElement>('input[name="images"]')?.files ?? [],
  );
  const mediaIds = [];
  if (files.length) setLoadingLabel(form, "Uploading images...");
  for (const file of files)
    mediaIds.push(await upload(file, "marketplace_listing"));
  setLoadingLabel(form, "Publishing your listing...");
  await api("/marketplace/listings", {
    method: "POST",
    body: JSON.stringify({
      listingType: type,
      title: f.get("title"),
      description: f.get("description"),
      categoryId: f.get("categoryId"),
      price: Number(f.get("price")),
      borrowDays: f.get("borrowDays") ? Number(f.get("borrowDays")) : null,
      mediaIds,
      phone: f.get("phone") || null,
      telegram: f.get("telegram") || null,
    }),
  });
  setPage("marketplace");
  notify("Listing published.");
}
async function publishReport(form: HTMLFormElement) {
  const f = new FormData(form);
  const file = form.querySelector<HTMLInputElement>('input[name="image"]')
    ?.files?.[0];
  if (file) setLoadingLabel(form, "Uploading image...");
  const mediaIds = file ? [await upload(file, "lost_found_report")] : [];
  setLoadingLabel(form, "Submitting report...");
  await api("/lost-found/reports", {
    method: "POST",
    body: JSON.stringify({
      reportType: f.get("reportType"),
      itemName: f.get("itemName"),
      description: f.get("description"),
      categoryId: f.get("categoryId"),
      location: f.get("location"),
      eventDate: f.get("eventDate"),
      mediaIds,
      phone: f.get("phone") || null,
      telegram: f.get("telegram") || null,
    }),
  });
  setPage("lost-found");
  notify("Report published.");
}
async function reportContent(value: string) {
  const [targetType, targetId] = value.split(":");
  const violationCode = await askInApp(
    "Report content",
    "Reason code (spam, scam, harassment, stolen_property, other):",
  );
  if (!violationCode) return;
  try {
    await api("/reports", {
      method: "POST",
      body: JSON.stringify({
        targetType,
        targetId,
        violationCode,
        description: "",
      }),
    });
    notify("Report submitted for review.");
  } catch (e) {
    notifyError(e);
  }
}
async function loadUniversities(select: HTMLSelectElement) {
  try {
    const d = await api<any>("/reference/universities");
    select.innerHTML = d.universities
      .map((u: any) => `<option value="${u.id}">${esc(u.name)}</option>`)
      .join("");
    const campus = root.querySelector<HTMLSelectElement>("#campus-select");
    if (campus) await loadCampuses(campus, select.value);
  } catch (e) {
    notifyError(e);
  }
}
async function loadCampuses(select: HTMLSelectElement, uniId?: string) {
  try {
    if (!uniId) {
      const u = await api<any>("/reference/universities");
      uniId = u.universities[0]?.id;
    }
    if (!uniId) return;
    const d = await api<any>(`/reference/universities/${uniId}/campuses`);
    select.innerHTML =
      `<option value="">Choose campus</option>` +
      d.campuses
        .map((c: any) => `<option value="${c.id}">${esc(c.name)}</option>`)
        .join("");
    select.addEventListener("change", () => void loadUnits(select.value));
    if (select.value) await loadUnits(select.value);
  } catch (e) {
    notifyError(e);
  }
}
async function loadUnits(campusId: string) {
  const select = root.querySelector<HTMLSelectElement>("#unit-select");
  if (!select) return;
  if (!campusId) {
    select.disabled = true;
    select.innerHTML = '<option value="">Choose a campus first</option>';
    return;
  }
  select.disabled = true;
  select.innerHTML = '<option value="">Loading academic units…</option>';
  try {
    const d = await api<any>(`/reference/campuses/${campusId}/academic-units`);
    select.disabled = false;
    select.innerHTML =
      `<option value="">Choose academic unit</option>` +
      d.academicUnits
        .map((u: any) => `<option value="${u.id}">${esc(u.name)}</option>`)
        .join("");
    if (!d.academicUnits.length) {
      select.disabled = true;
      select.innerHTML =
        '<option value="">No active units for this campus</option>';
    }
  } catch (e) {
    select.innerHTML =
      '<option value="">Could not load units. Retry by changing campus.</option>';
    notifyError(e);
  }
}
async function loadCatalogs() {
  const uni = root.querySelector<HTMLSelectElement>("#uni-select");
  if (!uni) return;
  await loadUniversities(uni);
  uni.addEventListener("change", () => {
    const c = root.querySelector<HTMLSelectElement>("#campus-select");
    if (c) void loadCampuses(c, uni.value);
  });
}
async function submitVerification(form: HTMLFormElement) {
  const progress = form.querySelector<HTMLElement>("#verification-progress");
  try {
    const f = new FormData(form);
    const front = form.querySelector<HTMLInputElement>('input[name="idFront"]')
      ?.files?.[0];
    const back = form.querySelector<HTMLInputElement>('input[name="idBack"]')
      ?.files?.[0];
    if (!front || !back)
      throw new Error("Both sides of your ID card are required.");
    for (const file of [front, back]) {
      if (file.size > 5 * 1024 * 1024)
        throw new Error("Each ID image must be 5 MB or smaller.");
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
        throw new Error("Use JPEG, PNG, or WebP images for your ID card.");
    }
    setLoadingLabel(form, "Uploading ID images...");
    if (progress) progress.textContent = "Uploading the front of your ID card…";
    const frontId = await upload(front, "verification_id_front");
    if (progress) progress.textContent = "Uploading the back of your ID card…";
    const backId = await upload(back, "verification_id_back");
    if (progress) progress.textContent = "Submitting your application…";
    setLoadingLabel(form, "Submitting for review...");
    await api("/me/verification", {
      method: "POST",
      body: JSON.stringify({
        universityId: f.get("universityId"),
        campusId: f.get("campusId"),
        academicUnitId: f.get("academicUnitId"),
        batch: f.get("batch"),
        fullName: f.get("fullName"),
        studentId: f.get("studentId"),
        phone: f.get("phone"),
        idFrontMediaId: frontId,
        idBackMediaId: backId,
      }),
    });
    if (actor) actor.verificationStatus = "pending";
    notify("Verification submitted. The Founder will review it.");
    await render();
  } catch (e) {
    throw e;
  } finally {
    if (progress) progress.textContent = "";
  }
}
async function decideVerification(id: string, decision: string) {
  let reasonCode: string | undefined;
  if (decision === "rejected" || decision === "info_requested")
    reasonCode =
      (await askInApp(
        "Verification decision",
        decision === "info_requested"
          ? "What additional information is needed?"
          : "Rejection reason code:",
      )) ?? undefined;
  if ((decision === "rejected" || decision === "info_requested") && !reasonCode)
    return;

  await api(`/admin/verifications/${id}/decision`, {
    method: "POST",
    body: JSON.stringify({
      decision,
      reasonCode,
      additionalInfo: reasonCode,
    }),
  });
  notify("Decision recorded.");
  await render();
}
async function decideAppeal(id: string, decision: string) {
  const reasonCode = await askInApp("Decide appeal", "Decision reason code:");
  if (!reasonCode) return;

  await api(`/admin/appeals/${id}/decision`, {
    method: "POST",
    body: JSON.stringify({ decision, reasonCode }),
  });
  await render();
}
async function removeContent(value: string) {
  const [type, id] = value.split(":");
  const reasonCode = await askInApp(
    "Remove content",
    "Moderation reason code:",
  );
  if (!reasonCode) return;
  const routeType = type === "lost_found" ? "lost-found" : type;

  await api(`/admin/content/${routeType}/${id}/remove`, {
    method: "POST",
    body: JSON.stringify({ reasonCode }),
  });
  await render();
}
async function setupMfa() {
  const button = root.querySelector<HTMLButtonElement>("#mfa-setup");
  if (!button) return;

  const d = await api<any>("/auth/mfa/setup", { method: "POST", body: "{}" });
  const host = root.querySelector<HTMLDivElement>("#mfa-secret");
  if (host) {
    const instructions = document.createElement("p");
    let qr: HTMLImageElement | undefined;
    try {
      qr = document.createElement("img");
      qr.className = "mfa-qr";
      qr.alt = "Private authenticator setup QR code";
      qr.src = await QRCode.toDataURL(d.otpauthUrl, {
        errorCorrectionLevel: "M",
        margin: 2,
        width: 240,
      });
      instructions.textContent =
        "Scan this code with your authenticator app. Keep it private.";
    } catch {
      instructions.textContent =
        "QR generation failed. Open the manual setup key below in your authenticator app.";
      qr = undefined;
    }

    const manual = document.createElement("details");
    manual.className = "mfa-manual-key";
    const summary = document.createElement("summary");
    summary.textContent = "Can't scan? Enter the setup key manually";
    const label = document.createElement("p");
    label.textContent = "Authenticator setup key (keep private):";
    const secret = document.createElement("code");
    secret.textContent = d.secret;
    manual.append(summary, label, secret);
    host.replaceChildren(instructions, ...(qr ? [qr] : []), manual);
  }
  const f = root.querySelector<HTMLFormElement>("#mfa-confirm");
  if (f) f.hidden = false;
}
async function confirmMfa(form: FormData) {
  await api("/auth/mfa/confirm-setup", {
    method: "POST",
    body: JSON.stringify({ code: form.get("code") }),
  });
  if (actor) {
    actor.mfaEnabled = true;
    actor.mfaVerified = true;
  }
  setPage("admin");
}
async function completeMfaLogin(form: FormData) {
  await api("/auth/mfa/verify", {
    method: "POST",
    body: JSON.stringify({ code: form.get("code") }),
  });
  if (actor) actor.mfaVerified = true;
  setPage("admin");
}
async function handleMagicLinks() {
  const params = new URLSearchParams(location.search);
  const verify = params.get("verify");
  const reset = params.get("reset");
  if (verify) {
    const stop = notify("Verifying your email...", "info", true);
    if (!root.childElementCount)
      root.innerHTML =
        '<main class="main-content"><p role="status">Verifying your email...</p></main>';
    try {
      await api("/auth/email/verify", {
        method: "POST",
        body: JSON.stringify({ token: verify }),
      });
      history.replaceState(null, "", "/?page=signin");
      notify("Email verified. Sign in to submit student verification.");
    } catch (e) {
      notifyError(e);
    } finally {
      stop();
    }
  }
  if (reset) {
    shell(
      `${heading("ACCOUNT SECURITY", "Choose a new password")}<form id="complete-reset" class="panel form-stack narrow"><label>New password<input type="password" name="password" minlength="8" required /></label><button class="button primary">Reset password</button></form>`,
    );
    root.querySelector<HTMLFormElement>("#complete-reset")?.addEventListener(
      "submit",
      wrapAction((e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget as HTMLFormElement);
        return api("/auth/password/reset/complete", {
          method: "POST",
          body: JSON.stringify({ token: reset, password: f.get("password") }),
        }).then(() => {
          history.replaceState(null, "", "/");
          setPage("signin");
          notify("Password reset. Sign in.");
        });
      }),
    );
  }
}
window.addEventListener("popstate", () => void render());
startInstallation();
if ("serviceWorker" in navigator)
  void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
window.setInterval(() => {
  void refreshMaintenanceStatus().then((changed) => {
    if (changed) void render();
  });
}, 15_000);
await handleMagicLinks();
if (!new URLSearchParams(location.search).has("reset")) await render();
