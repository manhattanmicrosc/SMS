export function formatCurrency(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return 'PKR 0';
  return `PKR ${Math.round(num).toLocaleString('en-US')}`;
}
