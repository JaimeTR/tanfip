import { describe, expect, it } from "vitest";
import { celdaCsv } from "@/lib/csv";

describe("celdas CSV", () => {
  it.each(["=1+1", "+51 999", "-2+3", "@SUM(A1)", "  =cmd", "\t=1", "\r=1"])("neutraliza %j", (t) => {
    expect(celdaCsv(t)).toBe(`"'${t}"`);
  });
  it("deja igual el texto normal y los números", () => {
    expect(celdaCsv("Sesión de fisioterapia")).toBe('"Sesión de fisioterapia"');
    expect(celdaCsv("80.00")).toBe('"80.00"');
    expect(celdaCsv("-15.50")).toBe('"-15.50"');
    expect(celdaCsv(-3)).toBe('"-3"');
  });
  it("duplica las comillas", () => {
    expect(celdaCsv('dice "hola"')).toBe('"dice ""hola"""');
  });
});
