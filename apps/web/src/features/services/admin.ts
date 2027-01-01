export type SettlementRow = { business: string; day: string; orders: number };
export function barberSettlementTotals(rows: SettlementRow[]) {
  return rows.map(row => ({ ...row, campusFee: row.orders * 1000, barberAdvance: row.orders * 2000 }));
}
export function mountServiceAdmin(host: HTMLElement, rows: SettlementRow[]) {
  const heading = document.createElement("h2");
  heading.textContent = "Barbershop settlements";
  const list = document.createElement("ul");
  for (const row of barberSettlementTotals(rows)) {
    const item = document.createElement("li");
    item.textContent = row.business + " · " + row.day + " · " + row.orders +
      " orders · Campus fees " + (row.campusFee/100).toFixed(2) +
      " ETB · Barber advances " + (row.barberAdvance/100).toFixed(2) + " ETB";
    list.append(item);
  }
  host.replaceChildren(heading, list);
}
