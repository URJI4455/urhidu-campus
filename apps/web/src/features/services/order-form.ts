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

export function mountServiceOrder(
  host: HTMLElement,
  business: ServiceBusiness,
  student: StudentDetails,
  submit: (data: FormData) => Promise<void>,
) {
  const isPrinting = business.category === "printing";
  host.innerHTML = `<form class="service-order form-stack">
    <header class="service-order-banner">
      <span class="service-order-icon" aria-hidden="true">${isPrinting ? "▧" : "✂"}</span>
      <div><p class="eyebrow">${isPrinting ? "PRINTING" : "BARBERSHOP"}</p><h2 class="service-order-business-name"></h2>
      <p class="service-order-tagline"></p></div>
      <span class="service-provider-badge">${isPrinting ? "Campus provider" : "Appointments available"}</span>
    </header>
    <div class="order-prefill"><h3>Your information</h3><p class="student-details"></p></div>
    <section class="service-order-section">
      <h3>Order details</h3>
      <label>${isPrinting ? "Printing type" : "Service"} <select name="priceId" required><option value="">Select a service</option></select></label>
      ${isPrinting ? `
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
      ` : `
        <label>Appointment date <input name="appointmentDate" type="date" required></label>
        <label>Preferred time <input name="appointmentTime" type="time" required></label>
        <p class="muted">Initial payment is 30.00 ETB, including the Campus fee and barber advance.</p>
      `}
      <label>Additional instructions <textarea name="instructions" rows="3" maxlength="1000"></textarea></label>
    </section>
    ${paymentMethodField()}
    <label>Transaction reference <input name="paymentReference" required maxlength="200"></label>
    <input type="hidden" name="idempotencyKey">
    <div class="order-quote" role="status" aria-live="polite"></div>
    <button type="submit" class="button primary service-order-submit">Place order</button>
    <p role="alert" class="order-feedback"></p>
  </form>`;

  const form = host.querySelector<HTMLFormElement>("form")!;
  form.querySelector<HTMLElement>(".service-order-business-name")!.textContent =
    business.name;
  form.querySelector<HTMLElement>(".service-order-tagline")!.textContent =
    business.description || "Fast · Quality · Affordable";
  form.querySelector<HTMLElement>(".student-details")!.textContent =
    [student.fullName, student.phone, student.email, student.campus]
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

  const quote = form.querySelector<HTMLElement>(".order-quote")!;
  const updateQuote = () => {
    const selected = business.prices.find((price) => price.id === select.value);
    if (!selected) {
      quote.textContent = "Choose a service to see your estimate.";
      return;
    }
    if (!isPrinting) {
      quote.textContent =
        `Service price ${(selected.hundredths / 100).toFixed(2)} ETB. ` +
        "Your 30.00 ETB initial payment is calculated at submission.";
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
      quote.textContent = "Enter a valid page count to see the estimate.";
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
    const minimum = base + (delivery ? 800 : 0);
    const maximum = base + (delivery ? 1000 : 0);
    const range =
      minimum === maximum
        ? `${(minimum / 100).toFixed(2)} ETB`
        : `${(minimum / 100).toFixed(2)}–${(maximum / 100).toFixed(2)} ETB`;
    const upfrontMinimum = Math.ceil(minimum / 2);
    const upfrontMaximum = Math.ceil(maximum / 2);
    const upfrontRange =
      upfrontMinimum === upfrontMaximum
        ? `${(upfrontMinimum / 100).toFixed(2)} ETB`
        : `${(upfrontMinimum / 100).toFixed(2)}–${(upfrontMaximum / 100).toFixed(2)} ETB`;
    quote.textContent =
      `Estimated total: ${range}. ` +
      `Estimated 50% upfront: ${upfrontRange}.` +
      (delivery ? " Delivery fee is confirmed when the order is submitted." : "");
  };
  form
    .querySelectorAll("input, select")
    .forEach((element) => {
      element.addEventListener("input", updateQuote);
      element.addEventListener("change", updateQuote);
    });
  updateQuote();

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector<HTMLButtonElement>("[type=submit]")!;
    const status = form.querySelector<HTMLElement>(".order-feedback")!;
    button.disabled = true;
    form.setAttribute("aria-busy", "true");
    status.textContent = "";
    try {
      await submit(new FormData(form));
      status.textContent = "Order submitted.";
    } catch (error) {
      status.textContent = mapError(error).message;
    } finally {
      button.disabled = false;
      form.removeAttribute("aria-busy");
    }
  });
}
