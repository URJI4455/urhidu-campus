const methods = [
  ["cbe", "Commercial Bank of Ethiopia (CBE)"],
  ["telebirr", "Telebirr"],
  ["kaafi", "E-BIRR KAAFI"],
  ["coopay", "E-BIRR COOPay"],
  ["cbebirr", "CBE-BIRR"],
] as const;

export function paymentMethodField() {
  return `<div class="payment-method-field">
    <label>Payment Method
      <select name="paymentMethod" required>
        <option value="">Select a payment method</option>
        ${methods.map(([value, label]) => `<option value="${value}">${label}</option>`).join("")}
      </select>
    </label>
    <div class="payment-account" hidden>
      <p class="payment-bank" hidden></p>
      <p>Account number <strong class="payment-number"></strong>
        <button type="button" class="button secondary payment-copy">Copy</button>
      </p>
      <p>Account name <strong>Urji Abdurahman Abdo</strong></p>
    </div>
    <span class="payment-feedback" role="status" aria-live="polite"></span>
  </div>`;
}

export function bindPaymentMethod(root: ParentNode) {
  const field = root.querySelector<HTMLElement>(".payment-method-field");
  if (!field) return;
  const select = field.querySelector<HTMLSelectElement>("select")!;
  const account = field.querySelector<HTMLElement>(".payment-account")!;
  const bank = field.querySelector<HTMLElement>(".payment-bank")!;
  const number = field.querySelector<HTMLElement>(".payment-number")!;
  const feedback = field.querySelector<HTMLElement>(".payment-feedback")!;
  const copy = field.querySelector<HTMLButtonElement>(".payment-copy")!;
  const update = () => {
    const valid = methods.some(([value]) => value === select.value);
    account.hidden = !valid;
    bank.hidden = select.value !== "cbe";
    bank.textContent = select.value === "cbe" ? "Bank: Commercial Bank of Ethiopia" : "";
    number.textContent = valid ? (select.value === "cbe" ? "1000313859103" : "0989954455") : "";
    feedback.textContent = "";
  };
  select.addEventListener("change", update);
  copy.addEventListener("click", async () => {
    const value = number.textContent;
    if (!value || account.hidden) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const input = document.createElement("textarea");
        input.value = value;
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.append(input);
        input.select();
        input.setSelectionRange(0, value.length);
        try {
          if (!document.execCommand("copy")) throw new Error("Copy failed");
        } finally {
          input.remove();
          copy.focus();
        }
      }
      if (number.textContent === value) feedback.textContent = "Account number copied!";
    } catch {
      if (number.textContent === value) feedback.textContent = "Copy unavailable. Select the account number to copy it.";
    }
  });
  update();
}
