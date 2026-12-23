/**
 * Celda de CSV entre comillas. Excel y Sheets ejecutan como fórmula lo que empieza por = + - @ (o tabulador / salto):
 * a esos textos se les antepone un apóstrofo. Los números (también negativos) quedan igual.
 */
export function celdaCsv(v: string | number) {
  let s = String(v);
  if (/^\s*[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
