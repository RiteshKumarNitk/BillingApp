const INR = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const INR2 = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const COMPACT = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });
const NUM = new Intl.NumberFormat("en-IN");

/** ₹1,23,456 (Indian grouping, no paise). */
export const rupees = (n: number) => INR.format(n || 0);
/** ₹1,23,456.50 */
export const rupees2 = (n: number) => INR2.format(n || 0);
/** ₹1.2L / ₹15K, for chart axes. */
export const rupeesCompact = (n: number) => `₹${COMPACT.format(n || 0)}`;
export const count = (n: number) => NUM.format(n || 0);
