/** Local calendar date as YYYY-MM-DD, so a dose taken after midnight IST counts for today. */
export const localDateKey = (d: Date = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Date key of a stored dose record: plain YYYY-MM-DD strings are kept as written. */
export const recordDateKey = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : localDateKey(new Date(value));
