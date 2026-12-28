// Dates without a time, as "YYYY-MM-DD". "Today" is the UTC day everywhere, so the server and the reports agree.
export const toDate = (d) => (!d ? null : d instanceof Date ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : String(d).slice(0, 10));
export const today = () => new Date().toISOString().slice(0, 10);
