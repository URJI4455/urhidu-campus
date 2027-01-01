export type PrintingQuoteInput = {
  pages: number;
  pricePerPage: number;
  colorCoverPages: number;
  binding: boolean;
  deliveryFee: 0 | 8 | 9 | 10;
};

// Amounts are expressed in hundredths of an ETB.
export function printingQuote(input: PrintingQuoteInput) {
  const { pages, pricePerPage, colorCoverPages, binding, deliveryFee } = input;
  if (!Number.isSafeInteger(pages) || pages < 1 ||
      !Number.isSafeInteger(colorCoverPages) || colorCoverPages < 0 ||
      !Number.isFinite(pricePerPage) || pricePerPage < 0 ||
      ![0, 8, 9, 10].includes(deliveryFee)) {
    throw new RangeError("Invalid printing quote inputs");
  }
  const pagePrice = Math.round(pricePerPage * 100);
  const printing = pages * pagePrice;
  const platform = pages * 100 + 150;
  const cover = colorCoverPages * 2000;
  const bindingCharge = binding ? 5000 : 0;
  const delivery = deliveryFee * 100;
  const total = printing + platform + cover + bindingCharge + delivery;
  if (!Number.isSafeInteger(total)) throw new RangeError("Quote exceeds supported range");
  const upfront = Math.ceil(total / 2);
  return { printing, platform, cover, binding: bindingCharge, delivery, total,
    upfront, remaining: total - upfront };
}

export const barberInitialPayment = { campusFee: 1000, barberAdvance: 2000, total: 3000 } as const;
