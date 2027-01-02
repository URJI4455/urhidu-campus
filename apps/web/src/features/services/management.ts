import { api, fetchImage, adminServiceFileUrl } from "../../api";
import { escapeHtml as esc } from "../../ui-utils";
import { downloadReceipt, orderReceipt, receiptSummary } from "./receipt";
import { businessPhotoMarkup, bindBusinessPhotos } from "./business-photos";

const money = (n: number) => (Number(n || 0) / 100).toFixed(2) + " ETB";
const label = (s: string) =>
  String(s ?? "")
    .replaceAll("_", " ")
    .replace(/^./, (c) => c.toUpperCase());
const tabs = [
  "Overview",
  "Businesses",
  "Orders",
  "Appointments",
  "Payments",
  "Settlements",
] as const;
let tab: (typeof tabs)[number] = "Overview";
let filter = "";
const badge = (s: string) =>
  `<span class="service-status status-${esc(s)}">${esc(label(s))}</span>`;
const button = (text: string, attr: string, value = "", cls = "secondary") =>
  `<button type="button" class="button ${cls}" ${attr}="${esc(value)}">${esc(text)}</button>`;

export function businessArt(b: any, fallback: string) {
  return businessPhotoMarkup(b, fallback);
}
export function managementView(data: any) {
  const orders = data.orders ?? [],
    businesses = data.businesses ?? [];
  const pending = orders.filter(
    (o: any) => o.payment_status === "pending",
  ).length;
  const open = orders.filter(
    (o: any) =>
      !["completed", "delivered", "cancelled"].includes(o.fulfillment_status),
  ).length;
  return `<section class="service-manager" id="service-manager">
    <header class="manager-heading"><div><p class="eyebrow">Campus services</p><h2>Service management</h2><p>Manage providers, bookings, printing and payments.</p></div></header>
    <nav class="manager-tabs" aria-label="Service management sections">${tabs.map((t) => `<button type="button" data-manager-tab="${t}" aria-current="${t === tab ? "page" : "false"}">${t}</button>`).join("")}</nav>
    <div class="manager-content">${
      tab === "Overview"
        ? `<div class="manager-stats">
      <div><small>Businesses</small><strong>${businesses.length}</strong></div>
      <div><small>Open orders</small><strong>${open}</strong></div>
      <div><small>Pending payments</small><strong>${pending}</strong></div></div>
      <h3>Recent activity</h3>${orderList(orders.slice(0, 5))}<div class="button-row">${button("Manage businesses", "data-manager-tab", "Businesses")}${button("View orders", "data-manager-tab", "Orders")}</div>`
        : tab === "Businesses"
          ? `<div class="manager-title"><h3>Business profiles</h3>${button("Add business", "data-business-new", "", "primary")}</div>
        <div class="manager-businesses">${
          businesses
            .map(
              (
                b: any,
              ) => `<article class="manager-business"><div class="manager-business-art ${esc(b.category)}">${businessArt(b, b.category === "printing" ? "▧" : "✂")}</div>
        <div><h4>${esc(b.name)}</h4><p>${esc(label(b.category))} · ${esc(b.location || "Location not set")}</p>${badge(b.published ? "published" : "hidden")}
        <div class="button-row">${button("Edit profile & prices", "data-edit-business", b.id)}${b.published ? `<a class="button secondary" href="/?page=business-profile&amp;slug=${encodeURIComponent(b.slug)}" target="_blank">Preview</a>` : ""}
        ${button("Remove", "data-remove-business", b.id)}</div></div></article>`,
            )
            .join("") || "<p>No businesses yet. Add your first profile.</p>"
        }</div>`
          : tab === "Settlements"
            ? `<h3>Barbershop settlements</h3><form id="manager-settlement" class="form-grid">
        <label>Business<select name="businessId" required><option value="">Choose a business</option>${businesses
          .filter((b: any) => b.category === "barbershop")
          .map(
            (b: any) => `<option value="${esc(b.id)}">${esc(b.name)}</option>`,
          )
          .join("")}</select></label>
        <label>Settlement day<input name="settlementDay" type="date" required></label><label>Transfer reference<input name="transferReference" required></label>
        <button class="button primary">Record settlement</button></form><h3>Recorded settlements</h3>
        ${(data.settlements ?? []).map((s: any) => `<p class="history-row">${esc(s.name)} · ${esc(s.settlement_day)} · ${money(s.advance_hundredths)} · ${esc(s.transfer_reference)}</p>`).join("") || "<p>No settlements recorded.</p>"}`
            : `<h3>${tab === "Appointments" ? "Barbershop appointments" : tab === "Payments" ? "Payment review" : "Printing orders"}</h3>
        <label>Search <input id="manager-search" type="search" placeholder="Reference, business or student" value="${esc(filter)}"></label>
        <div id="manager-order-list">${orderList(filtered(orders))}</div>`
    }</div></section>`;
}
function filtered(orders: any[]) {
  return orders.filter(
    (o) =>
      (tab === "Appointments"
        ? o.form_details?.category === "barbershop"
        : tab === "Orders"
          ? o.form_details?.category === "printing"
          : true) &&
      [
        o.order_reference,
        o.student_snapshot?.fullName,
        o.business_snapshot?.name,
        o.payment_status,
      ]
        .join(" ")
        .toLowerCase()
        .includes(filter.toLowerCase()),
  );
}
function orderList(orders: any[]) {
  return `<div class="manager-order-list">${
    orders
      .map(
        (o) => `<article class="manager-order">
    <div><strong>${esc(o.order_reference)}</strong><p>${esc(o.business_snapshot?.name)} · ${esc(o.student_snapshot?.fullName)}</p>
    <small>${esc(new Date(o.created_at).toLocaleString())}</small></div>
    <div class="manager-order-actions">${badge(o.payment_status)} ${badge(o.fulfillment_status || "submitted")} ${button("View details", "data-order-detail", o.id)}</div>
    </article>`,
      )
      .join("") || "<p>No matching orders.</p>"
  }</div>`;
}
function dialog(title: string, content: string) {
  const el = document.createElement("dialog");
  el.className = "service-dialog";
  el.innerHTML = `<header class="dialog-heading"><h2>${esc(title)}</h2><button type="button" class="button secondary" data-close>Close</button></header><div class="dialog-body">${content}</div><p class="dialog-error" role="alert"></p>`;
  document.body.append(el);
  el.querySelector("[data-close]")!.addEventListener("click", () => el.close());
  el.addEventListener("close", () => el.remove(), { once: true });
  el.showModal();
  return el;
}
function showError(el: HTMLDialogElement, e: unknown) {
  el.querySelector(".dialog-error")!.textContent =
    e instanceof Error ? e.message : "Could not complete the request.";
}
async function downloadFile(id: string, name: string, orderId?: string) {
  let blob: Blob;
  if (orderId) {
    const response = await fetch(adminServiceFileUrl(orderId, name), {
      credentials: "include",
    });
    if (!response.ok) throw new Error("Could not download file.");
    blob = await response.blob();
  } else blob = await fetchImage(id);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download =
    name +
    ((
      {
        "application/pdf": ".pdf",
        "image/jpeg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp",
        "text/plain": ".txt",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
          ".docx",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation":
          ".pptx",
      } as Record<string, string>
    )[blob.type] ?? "");
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function openOrder(o: any, refresh: () => void, admin: boolean) {
  const r = orderReceipt(o),
    d = o.form_details ?? {};
  const statuses =
    d.category === "printing"
      ? [
          "submitted",
          "confirmed",
          "in_progress",
          "ready",
          d.collection === "delivery" ? "delivered" : "completed",
          "cancelled",
        ]
      : ["submitted", "confirmed", "in_progress", "completed", "cancelled"];
  const el = dialog(
    "Order " + r.reference,
    `${receiptSummary(r)}
    <dl class="manager-details"><div><dt>Business</dt><dd>${esc(r.business)}</dd></div><div><dt>Student</dt><dd>${esc(r.student)}</dd></div>
    <div><dt>Service</dt><dd>${esc(r.service)}</dd></div><div><dt>Payment</dt><dd>${esc(o.payment_method)} · ${esc(o.payment_reference)} · ${badge(o.payment_status)}</dd></div>
    <div><dt>Fulfillment</dt><dd>${badge(o.fulfillment_status || "submitted")}</dd></div>
    ${r.collectionReference ? `<div><dt>Collection / delivery ID</dt><dd>${esc(r.collectionReference)}</dd></div>` : ""}
    ${d.destination ? `<div><dt>Destination</dt><dd>${esc(d.destination)}</dd></div>` : ""}
    ${d.instructions ? `<div><dt>Instructions</dt><dd>${esc(d.instructions)}</dd></div>` : ""}</dl>
    <div class="button-row">${button("Download PDF receipt", "data-receipt", "", "primary")}
    ${o.document_media_id ? button("Download document", "data-document") : ""}${o.cover_media_id ? button("Download cover", "data-cover") : ""}</div>
    ${
      admin
        ? `<form class="form-grid" id="order-update"><label>Payment status<select name="payment">${["pending", "verified", "rejected"].map((s) => `<option ${s === o.payment_status ? "selected" : ""} value="${s}">${label(s)}</option>`).join("")}</select></label>
    <label>Fulfillment status<select name="fulfillment">${statuses.map((s) => `<option ${s === (o.fulfillment_status || "submitted") ? "selected" : ""} value="${s}">${label(s)}</option>`).join("")}</select></label>
    <button class="button primary">Save status</button></form>`
        : ""
    }`,
  );
  el.querySelector("[data-receipt]")!.addEventListener(
    "click",
    () => void downloadReceipt(r).catch((e) => showError(el, e)),
  );
  for (const [attr, id, name] of [
    ["data-document", o.document_media_id, "document"],
    ["data-cover", o.cover_media_id, "cover"],
  ])
    el.querySelector(`[${attr}]`)?.addEventListener(
      "click",
      () =>
        void downloadFile(id, name, admin ? o.id : undefined).catch((e) =>
          showError(el, e),
        ),
    );
  el.querySelector("form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget as HTMLFormElement);
    const save = el.querySelector<HTMLButtonElement>("#order-update button")!;
    save.disabled = true;
    try {
      if (f.get("payment") !== o.payment_status) {
        await api(`/admin/services/orders/${o.id}/payment`, {
          method: "PATCH",
          body: JSON.stringify({ status: f.get("payment") }),
        });
        o.payment_status = f.get("payment");
      }
      if (f.get("fulfillment") !== (o.fulfillment_status || "submitted"))
        await api(`/admin/services/orders/${o.id}/fulfillment`, {
          method: "PATCH",
          body: JSON.stringify({ status: f.get("fulfillment") }),
        });
      el.close();
      refresh();
    } catch (error) {
      showError(el, error);
    } finally {
      save.disabled = false;
    }
  });
}
async function openBusiness(b: any, refresh: () => void) {
  const el = dialog(
    b ? "Edit business profile" : "Add business profile",
    `<form id="business-editor" class="form-grid">
    <label>Business name<input name="name" required value="${esc(b?.name)}"></label>
    <label>Profile link name<input name="slug" required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value="${esc(b?.slug)}"></label>
    <label>Category<select name="category"><option value="barbershop" ${b?.category === "printing" ? "" : "selected"}>Barbershop</option><option value="printing" ${b?.category === "printing" ? "selected" : ""}>Printing</option></select></label>
    <label>Location<input name="location" value="${esc(b?.location)}"></label>
    <label class="span-2">Description<textarea name="description" maxlength="1000">${esc(b?.description)}</textarea></label>
    <label>Opening hours<input name="hours" value="${esc(b?.hours)}"></label>
    <label>Contact<input name="contact" value="${esc(b?.contact)}"></label>
    <label class="span-2">Business image (JPEG, PNG or WebP, up to 5 MB)<input name="image" type="file" accept="image/jpeg,image/png,image/webp"></label>
    <div class="image-preview span-2">${b?.image_media_id ? `${businessPhotoMarkup(b, b.category === "printing" ? "▧" : "✂", true)}` : "<small>No image selected.</small>"}</div>
    ${b?.image_media_id ? button("Remove image", "data-remove-image") : ""}
    <label><input type="checkbox" name="published" ${!b || b.published ? "checked" : ""}> Published</label>
    <label><input type="checkbox" name="directoryVisible" ${b?.directory_visible ? "checked" : ""}> Show in directory</label>
    <button class="button primary span-2">Save profile</button></form><div id="editor-prices"></div>`,
  );
  const form = el.querySelector<HTMLFormElement>("form")!;
  let id = b?.id as string | undefined,
    previewUrl = "",
    removeImage = false;
  bindBusinessPhotos(el);
  form.querySelector("[name=image]")!.addEventListener("change", () => {
    const file = (form.elements.namedItem("image") as HTMLInputElement)
      .files?.[0];
    if (!file) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(file);
    const img = document.createElement("img");
    img.src = previewUrl;
    img.alt = "Image preview";
    el.querySelector(".image-preview")!.replaceChildren(img);
  });
  el.addEventListener(
    "close",
    () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    { once: true },
  );
  el.querySelector("[data-remove-image]")?.addEventListener(
    "click",
    async () => {
      removeImage = true;
      el.querySelector(".image-preview")!.textContent =
        "Image will be removed when you save.";
      el.querySelector("[data-remove-image]")?.remove();
    },
  );
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = new FormData(form),
      save = form.querySelector<HTMLButtonElement>("button")!;
    save.disabled = true;
    try {
      const body = {
        name: f.get("name"),
        slug: f.get("slug"),
        category: f.get("category"),
        location: f.get("location"),
        description: f.get("description"),
        hours: f.get("hours"),
        contact: f.get("contact"),
        published: f.has("published"),
        directoryVisible: f.has("directoryVisible"),
      };
      const result = await api<any>(
        id ? `/admin/services/businesses/${id}` : "/admin/services/businesses",
        { method: id ? "PATCH" : "POST", body: JSON.stringify(body) },
      );
      id = result.business.id;
      const file = (form.elements.namedItem("image") as HTMLInputElement)
        .files?.[0];
      if (removeImage && !file)
        await api(`/admin/services/businesses/${id}/image`, {
          method: "DELETE",
        });
      if (file) {
        const upload = new FormData();
        upload.append("file", file);
        await api(`/admin/services/businesses/${id}/image`, {
          method: "POST",
          body: upload,
        });
      }
      el.close();
      refresh();
    } catch (error) {
      showError(el, error);
    } finally {
      save.disabled = false;
    }
  });
  if (id && b?.category === "barbershop") {
    const slotsForm = document.createElement("form");
    slotsForm.className = "form-grid";
    slotsForm.innerHTML = `<h3 class="span-2">Appointment times</h3><label class="span-2">Available times, separated by commas
      <textarea name="slots" required>${esc((b.booking_slots ?? []).join(", "))}</textarea></label><button class="button secondary">Save times</button>`;
    el.querySelector(".dialog-body")!.append(slotsForm);
    slotsForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const slots = String(new FormData(slotsForm).get("slots"))
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      try {
        await api(`/admin/services/businesses/${id}/booking-slots`, {
          method: "PATCH",
          body: JSON.stringify({ slots }),
        });
        slotsForm.querySelector("button")!.textContent = "Times saved";
        refresh();
      } catch (error) {
        showError(el, error);
      }
    });
  }
  async function loadPrices() {
    if (!id) return;
    const host = el.querySelector("#editor-prices")!;
    try {
      const { prices } = await api<any>(
        `/admin/services/businesses/${id}/prices`,
      );
      host.innerHTML = `<h3>Services & prices</h3>${prices
        .map(
          (
            p: any,
          ) => `<form class="price-editor form-grid" data-price="${esc(p.id)}">
        <label>Service name<input name="name" required value="${esc(p.name)}"></label><label>Price (ETB)<input name="amount" type="number" min="0" step="0.01" required value="${(p.price_hundredths / 100).toFixed(2)}"></label>
        <label><input type="checkbox" name="active" ${p.active ? "checked" : ""}> Active</label><button class="button secondary">Save price</button></form>`,
        )
        .join("")}
        <form id="add-price" class="form-grid"><label>New service<input name="name" required></label><label>Price (ETB)<input name="amount" type="number" min="0" step="0.01" required></label><button class="button primary">Add price</button></form>`;
      host.querySelectorAll("form").forEach((pf) =>
        pf.addEventListener("submit", async (e) => {
          e.preventDefault();
          const f = new FormData(pf as HTMLFormElement),
            price = (pf as HTMLElement).dataset.price;
          const body = {
            name: f.get("name"),
            priceHundredths: Math.round(Number(f.get("amount")) * 100),
            active: f.has("active"),
          };
          try {
            await api(
              price
                ? `/admin/services/businesses/${id}/prices/${price}`
                : `/admin/services/businesses/${id}/prices`,
              { method: price ? "PATCH" : "POST", body: JSON.stringify(body) },
            );
            await loadPrices();
            refresh();
          } catch (error) {
            showError(el, error);
          }
        }),
      );
    } catch (e) {
      showError(el, e);
    }
  }
  if (id) await loadPrices();
  else
    el.querySelector("#editor-prices")!.textContent =
      "Save the profile first to manage services and prices.";
}
export function bindManagement(data: any, refresh: () => void) {
  const host = document.querySelector<HTMLElement>("#service-manager");
  if (!host) return;
  host.addEventListener("click", (e) => {
    const target = (e.target as Element).closest<HTMLElement>("button");
    if (!target) return;
    const d = target.dataset;
    if (d.managerTab && tabs.includes(d.managerTab as any)) {
      tab = d.managerTab as typeof tab;
      filter = "";
      refresh();
    }
    if ("businessNew" in d) void openBusiness(null, refresh);
    if (d.editBusiness)
      void openBusiness(
        data.businesses.find((b: any) => b.id === d.editBusiness),
        refresh,
      );
    if (d.orderDetail) {
      const o = data.orders.find((o: any) => o.id === d.orderDetail);
      if (o) openOrder(o, refresh, true);
    }
    if (d.removeBusiness) {
      const el = dialog(
        "Remove business profile",
        "<p>Remove this profile from public listings? Existing orders will be retained.</p><button class='button danger' data-confirm-remove>Remove profile</button>",
      );
      el.querySelector("[data-confirm-remove]")!.addEventListener(
        "click",
        async () => {
          try {
            await api(`/admin/services/businesses/${d.removeBusiness}`, {
              method: "DELETE",
            });
            el.close();
            refresh();
          } catch (error) {
            showError(el, error);
          }
        },
      );
    }
  });
  host.querySelector("#manager-search")?.addEventListener("input", (e) => {
    filter = (e.target as HTMLInputElement).value;
    host.querySelector("#manager-order-list")!.innerHTML = orderList(
      filtered(data.orders),
    );
  });
  host
    .querySelector("#manager-settlement")
    ?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget as HTMLFormElement);
      const el = dialog("Record settlement", "<p>Saving settlement…</p>");
      try {
        await api("/admin/services/settlements", {
          method: "POST",
          body: JSON.stringify(Object.fromEntries(f)),
        });
        el.close();
        refresh();
      } catch (error) {
        showError(el, error);
      }
    });
}
export function studentOrdersView(orders: any[]) {
  return `<section class="panel"><h2>Service orders</h2><div id="student-service-orders">${orders.map((o:any)=>`<article class="manager-order"><div><strong>${esc(o.order_reference)}</strong><p>${esc(o.business_snapshot?.name)} · ${esc(o.student_snapshot?.fullName)}</p><small>${esc(new Date(o.created_at).toLocaleString())}</small></div><div class="manager-order-actions">${badge(o.payment_status)} ${badge(o.fulfillment_status||"submitted")} ${button("View details","data-order-detail",o.id)} ${button("Download receipt","data-order-receipt",o.id)}</div></article>`).join("")||"<p>No service orders yet.</p>"}</div></section>`;
}
export function bindStudentOrders(orders: any[]) {
  document
    .querySelector("#student-service-orders")
    ?.addEventListener("click", (e) => {
      const target=(e.target as HTMLElement).closest<HTMLElement>(
        "[data-order-detail]",
      );
      const receipt=(e.target as HTMLElement).closest<HTMLElement>("[data-order-receipt]");
      const id = target?.dataset.orderDetail ?? receipt?.dataset.orderReceipt;
      const order = orders.find((o) => o.id === id);
      if (order && receipt) void downloadReceipt(orderReceipt(order)).catch((e)=>console.error(e));
      else if (order) openOrder(order, () => {}, false);
    });
}
