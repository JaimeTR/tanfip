// Sonidos cortos de la reserva, generados con Web Audio (sin archivos que descargar).
// El navegador solo permite audio tras un toque del usuario: por eso se llaman desde los clics.

type Sonido = "toque" | "paso" | "atras" | "exito" | "error";

const KEY = "tanfip:sonido";
let ctx: AudioContext | null = null;
let memoria = true; // respaldo si no hay localStorage
const oyentes = new Set<() => void>();

export function suscribirSonido(f: () => void) {
  oyentes.add(f);
  return () => void oyentes.delete(f);
}

export function sonidoActivo() {
  try {
    return localStorage.getItem(KEY) !== "0";
  } catch {
    return memoria;
  }
}

export function guardarSonido(activo: boolean) {
  memoria = activo;
  try {
    localStorage.setItem(KEY, activo ? "1" : "0");
  } catch {
    /* sin almacenamiento: la preferencia dura solo esta visita */
  }
  oyentes.forEach((f) => f());
}

// [frecuencia Hz, inicio s, duración s, volumen]
const NOTAS: Record<Sonido, [number, number, number, number][]> = {
  toque: [[880, 0, 0.07, 0.05]],
  paso: [[587, 0, 0.09, 0.06], [880, 0.07, 0.12, 0.06]],
  atras: [[660, 0, 0.08, 0.04], [494, 0.06, 0.1, 0.04]],
  exito: [[523, 0, 0.18, 0.09], [659, 0.11, 0.18, 0.09], [784, 0.22, 0.2, 0.09], [1047, 0.34, 0.6, 0.1], [1319, 0.42, 0.55, 0.05]],
  error: [[247, 0, 0.14, 0.08], [196, 0.13, 0.22, 0.08]],
};

const VIBRACION: Partial<Record<Sonido, number | number[]>> = { toque: 8, paso: 12, exito: [30, 60, 30, 60, 80], error: [60, 40, 60] };

export function sonar(tipo: Sonido) {
  if (!sonidoActivo()) return;
  try {
    const v = VIBRACION[tipo];
    if (v) navigator.vibrate?.(v);
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const ahora = ctx.currentTime;
    for (const [f, t, dur, vol] of NOTAS[tipo]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.0001, ahora + t);
      gain.gain.exponentialRampToValueAtTime(vol, ahora + t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, ahora + t + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ahora + t);
      osc.stop(ahora + t + dur + 0.02);
    }
  } catch {
    /* sin Web Audio: se reserva igual, en silencio */
  }
}
