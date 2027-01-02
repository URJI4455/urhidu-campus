export function businessRemovalAction(references: {
  hasOrders: boolean;
  hasSettlements: boolean;
}) {
  return references.hasOrders || references.hasSettlements ? "archive" : "delete";
}
