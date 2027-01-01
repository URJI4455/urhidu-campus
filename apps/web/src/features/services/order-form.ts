import { bindPaymentMethod, paymentMethodField } from "../../payment-method";

export type ServiceBusiness = {
  id: string; name: string; category: "barbershop" | "printing"; location: string;
  hours: string; description: string; contact: string;
  prices: { id: string; name: string; hundredths: number }[];
};
export type StudentDetails = { fullName: string; phone: string; email: string | null; campus: string };

export function mountServiceOrder(
  host: HTMLElement, business: ServiceBusiness, student: StudentDetails,
  submit: (data: FormData) => Promise<void>,
) {
  host.innerHTML = `<form class="service-order">
    <h2>Service order</h2><div class="service-summary"></div>
    <div class="order-prefill"><h3>Student details</h3><p><strong>${student.fullName}</strong> · ${student.phone}${student.email ? " · " + student.email : ""} · ${student.campus}</p></div>
    <label>Service <select name="priceId" required><option value="">Select a service</option></select></label>
    ${business.category === "barbershop" ? `
      <label>Appointment date <input name="appointmentDate" type="date" required></label>
      <label>Preferred time <input name="appointmentTime" type="time" required></label>
      <p>Initial payment 30 ETB, including 10 ETB Campus fee and 20 ETB barber advance.</p>
    ` : `
      <label>Pages <input name="pages" type="number" min="1" step="1" required></label>
      <label>Color cover pages <input name="colorCoverPages" type="number" min="0" step="1" value="0" required></label>
      <label><input name="binding" type="checkbox"> Binding (50 ETB)</label>
      <label>Completion date <input name="completionDate" type="date" required></label>
      <label>Document <input name="document" type="file" required></label>
      <label>Cover artwork <input name="cover" type="file"></label>
      <label>Collection <select name="collection" required>
        <option value="">Select collection</option><option value="self">Collect yourself</option>
        <option value="delivery">Delivery to dorm</option></select></label>
      <label class="delivery-destination" hidden>Dorm destination <input name="destination"></label>
      <p>Printing charges depend on the selected service. Delivery costs 8, 9 or 10 ETB.</p>
    `}
    <label>Additional instructions <textarea name="instructions"></textarea></label>
    ${paymentMethodField()}
    <div class="order-quote" role="status" aria-live="polite"></div>
    <label>Transaction reference <input name="paymentReference" required></label>
    <button type="submit">Submit order</button><p role="status" class="order-feedback"></p>
  </form>`;
  const form = host.querySelector("form")!;
  host.querySelector(".service-summary")!.textContent =
    [business.name, business.location, student.fullName, student.phone, student.email, student.campus].filter(Boolean).join(" · ");
  const select = form.querySelector<HTMLSelectElement>("[name=priceId]")!;
  for (const price of business.prices) {
    const option = document.createElement("option");
    option.value = price.id;
    option.textContent = price.name + " — " + (price.hundredths / 100).toFixed(2) + " ETB";
    select.append(option);
  }
  const date = form.querySelector<HTMLInputElement>("[name=appointmentDate]");
  if (date) {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    date.min = [tomorrow.getFullYear(), String(tomorrow.getMonth()+1).padStart(2,"0"), String(tomorrow.getDate()).padStart(2,"0")].join("-");
  }
  const collection = form.querySelector<HTMLSelectElement>("[name=collection]");
  const destination = form.querySelector<HTMLElement>(".delivery-destination");
  if (collection && destination) collection.addEventListener("change", () => {
    destination.hidden = collection.value !== "delivery";
    destination.querySelector("input")!.required = !destination.hidden;
  });
  bindPaymentMethod(form);
  const quote = form.querySelector<HTMLElement>(".order-quote")!;
  const updateQuote = () => {
    const selected=business.prices.find(p=>p.id===select.value);
    if (!selected) { quote.textContent="Select a service to see the amount."; return; }
    if (business.category==="barbershop") {
      quote.textContent=`Service price ${ (selected.hundredths/100).toFixed(2) } ETB · Initial payment 30.00 ETB (Campus fee 10.00 ETB + barber advance 20.00 ETB)`;
      return;
    }
    const pages=Number((form.querySelector<HTMLInputElement>("[name=pages]")?.value)||0);
    const covers=Number((form.querySelector<HTMLInputElement>("[name=colorCoverPages]")?.value)||0);
    if (!Number.isSafeInteger(pages)||pages<1||!Number.isSafeInteger(covers)||covers<0) {
      quote.textContent="Enter a valid page count to see the estimate.";
      return;
    }
    const binding=Boolean(form.querySelector<HTMLInputElement>("[name=binding]")?.checked);
    const collection=form.querySelector<HTMLSelectElement>("[name=collection]")?.value;
    const printing=pages*selected.hundredths;
    const platform=pages*100+150;
    const cover=covers*2000;
    const bindingCharge=binding?5000:0;
    const delivery=collection==="delivery"?900:0;
    const total=printing+platform+cover+bindingCharge+delivery;
    const upfront=Math.ceil(total/2);
    const remaining=total-upfront;
    quote.innerHTML=`<strong>Estimate:</strong> ${(total/100).toFixed(2)} ETB total · ${(upfront/100).toFixed(2)} ETB upfront · ${(remaining/100).toFixed(2)} ETB remaining${collection==="delivery"?" · Delivery fee shown at server submission":""}`;
  };
  if (business.category==="printing") {
    form.querySelectorAll("input,select").forEach(el=>el.addEventListener("change",updateQuote));
  } else {
    select.addEventListener("change",updateQuote);
  }
  updateQuote();
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector<HTMLButtonElement>("[type=submit]")!;
    const status = form.querySelector<HTMLElement>(".order-feedback")!;
    button.disabled = true;
    try {
      await submit(new FormData(form));
      status.textContent = "Order submitted.";
    } catch {
      status.textContent = "Order could not be submitted. Please try again.";
    } finally {
      button.disabled = false;
    }
  });
}
