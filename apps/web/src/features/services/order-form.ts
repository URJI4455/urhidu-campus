import { api } from "../../api";
import { bindPaymentMethod, paymentMethodField } from "../../payment-method";
import { mapError } from "../../shared/ux/errors";

export type ServiceBusiness = {
  id: string;
  name: string;
  category: "barbershop" | "printing";
  location: string;
  hours: string;
  description: string;
  contact: string;
  prices: { id: string; name: string; hundredths: number }[];
};
export type StudentDetails = {
  fullName: string;
  phone: string;
  email: string | null;
  campus: string;
};

export function serviceOrderContextPath(businessId: string) {
  return `/services/order-context?businessId=${encodeURIComponent(businessId)}`;
}

export function serviceOrderStorageKey(businessId: string) {
  return `campus-service-order-key:${businessId}`;
}

export function getServiceOrderIdempotencyKey(businessId: string) {
  const storageKey = serviceOrderStorageKey(businessId);
  const existing = sessionStorage.getItem(storageKey);
  if (existing) return existing;
  const key = crypto.randomUUID();
  sessionStorage.setItem(storageKey, key);
  return key;
}

export function clearServiceOrderIdempotencyKey(businessId: string) {
  sessionStorage.removeItem(serviceOrderStorageKey(businessId));
}

export function formatAppointmentTime(value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return value;
  const hour = Number(match[1]);
  const minute = match[2];
  if (hour > 23 || Number(minute) > 59) return value;
  return `${hour % 12 || 12}:${minute} ${hour < 12 ? "AM" : "PM"}`;
}

export function mountServiceOrder(
  host: HTMLElement,
  business: ServiceBusiness,
  student: StudentDetails,
  submit: (data: FormData) => Promise<void>,
) {
  const isPrinting = business.category === "printing";
  host.innerHTML = `<form class="service-order form-stack">
    <header class="service-order-banner">
      <span class="service-order-icon" aria-hidden="true"><i class="bi bi-${isPrinting ? "printer" : "scissors"}"></i></span>
      <div><p class="eyebrow">${isPrinting ? "PRINTING" : "BARBERSHOP"}</p><h2 class="service-order-business-name"></h2>
      <p class="service-order-tagline"></p></div>
      <span class="service-provider-badge">${isPrinting ? "Campus provider" : "Appointments available"}</span>
    </header>
    <div class="order-prefill"><h3>Your information</h3><p class="student-details"></p></div>
    <section class="service-order-section">
      <h3>Order details</h3>
      <label>${isPrinting ? "Printing type" : "Service"} <select name="priceId" required><option value="">Select a service</option></select></label>
      ${
        isPrinting
          ? `
        <label>Number of pages <input name="pages" type="number" min="1" step="1" required></label>
        <label>Color cover pages <input name="colorCoverPages" type="number" min="0" step="1" value="0" required></label>
        <label class="service-check"><input name="binding" type="checkbox"> Binding</label>
        <label>Required completion date <input name="completionDate" type="date" required></label>
        <label>Collection method <select name="collection" required>
          <option value="">Choose collection method</option>
          <option value="self">Collect yourself</option>
          <option value="delivery">Delivery to dorm</option>
        </select></label>
        <label class="delivery-destination" hidden>Dorm destination <input name="destination"></label>
        <div class="service-upload-grid">
          <label>Document <input name="document" type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.rtf,.odt,image/*" required></label>
          <label>Cover artwork (optional) <input name="cover" type="file" accept="image/jpeg,image/png,image/webp"></label>
        </div>
      `
          : `
        <label>Appointment date <input name="appointmentDate" type="date" required></label>
        <label>Available time <select name="appointmentTime" required><option value="">Choose a date first</option></select></label>
        <p class="muted">Initial payment is 30.00 ETB, including the Campus fee and barber advance.</p>
      `
      }
      <label>Additional instructions <textarea name="instructions" rows="3" maxlength="1000"></textarea></label>
    </section>
    ${paymentMethodField()}
    <label>Transaction reference <input name="paymentReference" required maxlength="200"></label>
    <input type="hidden" name="idempotencyKey">
    <div class="order-quote" role="status" aria-live="polite"></div>
    <progress class="order-upload-progress" max="100" value="0" hidden aria-label="Order upload progress"></progress>
    <button type="submit" class="button primary service-order-submit">Place order</button>
    <p role="alert" class="order-feedback"></p>
  </form>`;

  const form = host.querySelector<HTMLFormElement>("form")!;
  form.querySelector<HTMLElement>(".service-order-business-name")!.textContent =
    business.name;
  form.querySelector<HTMLElement>(".service-order-tagline")!.textContent =
    business.description || "Fast · Quality · Affordable";
  form.querySelector<HTMLElement>(".student-details")!.textContent = [
    student.fullName,
    student.phone,
    student.email,
    student.campus,
  ]
    .filter(Boolean)
    .join(" · ");
  form.querySelector<HTMLInputElement>("[name=idempotencyKey]")!.value =
    getServiceOrderIdempotencyKey(business.id);

  const select = form.querySelector<HTMLSelectElement>("[name=priceId]")!;
  for (const price of business.prices) {
    const option = document.createElement("option");
    option.value = price.id;
    option.textContent =
      price.name + " — " + (price.hundredths / 100).toFixed(2) + " ETB";
    select.append(option);
  }

  const appointmentDate = form.querySelector<HTMLInputElement>(
    "[name=appointmentDate]",
  );
  if (appointmentDate) {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    appointmentDate.min = [
      tomorrow.getFullYear(),
      String(tomorrow.getMonth() + 1).padStart(2, "0"),
      String(tomorrow.getDate()).padStart(2, "0"),
    ].join("-");
  }

  const timeSelect = form.querySelector<HTMLSelectElement>(
    "[name=appointmentTime]",
  );
  let slotRequest = 0;
  if (appointmentDate && timeSelect)
    appointmentDate.addEventListener("change", async () => {
      const request = ++slotRequest;
      timeSelect.disabled = true;
      timeSelect.replaceChildren(new Option("Loading available times…", ""));
      if (!appointmentDate.value) {
        timeSelect.replaceChildren(new Option("Choose a date first", ""));
        timeSelect.disabled = false;
        return;
      }
      try {
        const result = await api<{ slots: string[] }>(
          `/services/available-slots?businessId=${encodeURIComponent(business.id)}&date=${encodeURIComponent(appointmentDate.value)}`,
        );
        if (request !== slotRequest) return;
        timeSelect.replaceChildren(
          new Option(
            result.slots.length ? "Choose a time" : "No times available",
            "",
          ),
        );
        for (const slot of result.slots)
          timeSelect.add(new Option(formatAppointmentTime(slot), slot));
      } catch {
        if (request === slotRequest)
          timeSelect.replaceChildren(
            new Option("Could not load times. Choose another date.", ""),
          );
      } finally {
        if (request === slotRequest) timeSelect.disabled = false;
      }
    });
  const collection = form.querySelector<HTMLSelectElement>("[name=collection]");
  const destination = form.querySelector<HTMLElement>(".delivery-destination");
  if (collection && destination) {
    const updateDestination = () => {
      destination.hidden = collection.value !== "delivery";
      destination.querySelector("input")!.required = !destination.hidden;
    };
    collection.addEventListener("change", updateDestination);
    updateDestination();
  }
  bindPaymentMethod(form);
  const documentInput = form.querySelector<HTMLInputElement>("[name=document]");
  const coverInput = form.querySelector<HTMLInputElement>("[name=cover]");
  if (documentInput) {
    const fileStatus = document.createElement("p");
    fileStatus.className = "upload-status";
    fileStatus.setAttribute("role", "status");
    documentInput.parentElement!.append(fileStatus);
    const preview = document.createElement("a");
    preview.textContent = "Preview document";
    preview.target = "_blank";
    preview.rel = "noopener";
    preview.hidden = true;
    documentInput.parentElement!.append(preview);
    let documentUrl = "";
    documentInput.addEventListener("change", () => {
      const file = documentInput.files?.[0];
      if (documentUrl) URL.revokeObjectURL(documentUrl);
      preview.hidden = !(
        file &&
        (file.type === "application/pdf" || file.type.startsWith("image/"))
      );
      if (file && !preview.hidden) {
        documentUrl = URL.createObjectURL(file);
        preview.href = documentUrl;
      }
      const invalid = Boolean(file && file.size > 10 * 1024 * 1024);
      documentInput.setCustomValidity(
        invalid ? "Document must be 10 MB or smaller." : "",
      );
      fileStatus.textContent = file
        ? file.name +
          " · " +
          (file.size / 1024 / 1024).toFixed(2) +
          " MB" +
          (invalid ? " · File is too large" : "")
        : "";
    });
  }
  if (coverInput) {
    const preview = document.createElement("img");
    preview.className = "cover-preview";
    preview.alt = "Cover preview";
    preview.hidden = true;
    coverInput.parentElement!.append(preview);
    let url = "";
    coverInput.addEventListener("change", () => {
      if (url) URL.revokeObjectURL(url);
      const file = coverInput.files?.[0];
      preview.hidden = !file;
      coverInput.setCustomValidity(
        file && file.size > 5 * 1024 * 1024
          ? "Cover must be 5 MB or smaller."
          : "",
      );
      if (file) {
        url = URL.createObjectURL(file);
        preview.src = url;
      }
    });
  }

  const bindingInput = form.querySelector<HTMLInputElement>("[name=binding]");
  const coverPages = form.querySelector<HTMLInputElement>(
    "[name=colorCoverPages]",
  );
  const updateCoverRequirement = () => {
    if (coverInput)
      coverInput.required = Boolean(
        bindingInput?.checked && Number(coverPages?.value) > 0,
      );
  };
  bindingInput?.addEventListener("change", updateCoverRequirement);
  coverPages?.addEventListener("input", updateCoverRequirement);
  const quote = form.querySelector<HTMLElement>(".order-quote")!;
  const quoteLines = document.createElement("dl");
  quoteLines.className = "order-quote-lines";
  quote.append(quoteLines);
  const setQuote = (lines: Array<[string, number]>, note = "") => {
    quoteLines.replaceChildren();
    for (const [name, amount] of lines) {
      const row = document.createElement("div");
      const term = document.createElement("dt");
      const value = document.createElement("dd");
      term.textContent = `${name}: `;
      value.textContent = `${(amount / 100).toFixed(2)} ETB`;
      row.append(term, value);
      quoteLines.append(row);
    }
    const message = quote.querySelector<HTMLElement>(".order-quote-message");
    if (message) message.textContent = note;
  };
  const note = document.createElement("p");
  note.className = "order-quote-message";
  quote.append(note);
  const updateQuote = () => {
    const selected = business.prices.find((price) => price.id === select.value);
    if (!selected) {
      quoteLines.replaceChildren();
      note.textContent = "Choose a service to see your estimate.";
      return;
    }
    if (!isPrinting) {
      const total = selected.hundredths + 1000;
      const upfront = Math.min(total, 3000);
      setQuote(
        [
          ["Barbershop service", selected.hundredths],
          ["Campus platform fee", 1000],
          ["Calculated total", total],
          ["Upfront payment", upfront],
          ["Remaining balance", Math.max(0, total - upfront)],
        ],
        "The upfront payment includes the platform fee and barber advance.",
      );
      return;
    }
    const pages = Number(
      form.querySelector<HTMLInputElement>("[name=pages]")?.value || 0,
    );
    const covers = Number(
      form.querySelector<HTMLInputElement>("[name=colorCoverPages]")?.value ||
        0,
    );
    if (
      !Number.isSafeInteger(pages) ||
      pages < 1 ||
      !Number.isSafeInteger(covers) ||
      covers < 0
    ) {
      quoteLines.replaceChildren();
      note.textContent = "Enter a valid page count to see the estimate.";
      return;
    }
    const binding = Boolean(
      form.querySelector<HTMLInputElement>("[name=binding]")?.checked,
    );
    const collectionMethod =
      form.querySelector<HTMLSelectElement>("[name=collection]")?.value;
    const base =
      pages * selected.hundredths +
      pages * 100 +
      150 +
      covers * 2000 +
      (binding ? 5000 : 0);
    const delivery = collectionMethod === "delivery";
    const minimum = base + (delivery ? 900 : 0);
    const upfrontMinimum = Math.ceil(minimum / 2);
    setQuote(
      [
        ["Printing service", pages * selected.hundredths],
        ["Campus platform fee", pages * 100 + 150],
        ["Color cover", covers * 2000],
        ["Binding", binding ? 5000 : 0],
        ["Delivery", delivery ? 900 : 0],
        ["Estimated total", minimum],
        ["Estimated 50% upfront", upfrontMinimum],
        ["Remaining balance", minimum - upfrontMinimum],
      ],
      "Final amounts are confirmed when the order is submitted.",
    );
  };
  form.querySelectorAll("input, select").forEach((element) => {
    element.addEventListener("input", updateQuote);
    element.addEventListener("change", updateQuote);
  });
  updateQuote();

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector<HTMLButtonElement>("[type=submit]")!;
    const status = form.querySelector<HTMLElement>(".order-feedback")!;
    button.disabled = true;
    button.textContent = "Submitting order…";
    form.setAttribute("aria-busy", "true");
    status.textContent = "";
    try {
      await submit(new FormData(form));
      status.textContent = "Order submitted.";
    } catch (error) {
      status.textContent = mapError(error).message;
    } finally {
      button.disabled = false;
      button.textContent = "Place order";
      form.removeAttribute("aria-busy");
    }
  });
}
