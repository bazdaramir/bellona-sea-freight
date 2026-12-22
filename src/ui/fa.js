export const fa = (n, pad = 0) => String(n).padStart(pad, '0').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
