function calculateItemTax(unitSellingPrice, quantity, itemDiscount = 0, customGstRate = null) {
  const grossTotal = unitSellingPrice * quantity - itemDiscount;
  const effectiveUnitPrice = grossTotal / quantity;
  const gstRate = customGstRate !== null ? customGstRate : (effectiveUnitPrice > 1000 ? 12.0 : 5.0);
  const taxableValue = Number((grossTotal / (1 + gstRate / 100)).toFixed(2));
  const totalTax = Number((grossTotal - taxableValue).toFixed(2));
  const cgstAmount = Number((totalTax / 2).toFixed(2));
  const sgstAmount = Number((totalTax - cgstAmount).toFixed(2));
  return { gstRate, taxableValue, cgstAmount, sgstAmount, totalAmount: Number(grossTotal.toFixed(2)) };
}
function generateBarcode() {
  return `${Date.now().toString().slice(-8)}${Math.floor(1000 + Math.random() * 9000)}`;
}
module.exports = { calculateItemTax, generateBarcode };
