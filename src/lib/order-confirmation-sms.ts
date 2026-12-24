export function renderOrderConfirmationMessage(template: string, orderNumber: string, total: string) {
  return template
    .replace(/\{orderNumber\}/g, orderNumber)
    .replace(/\{total\}/g, total);
}
