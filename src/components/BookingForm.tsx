"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GRACIAS_KEY } from "./GraciasView";
import { services, site } from "@/lib/site";
import { formatoTelefono, limpiarTelefonoInput } from "@/lib/phone";
import { guardarSonido, sonar, sonidoActivo, suscribirSonido } from "@/lib/sonidos";
import {
  IconArrow,
  IconArrowLeft,
  IconCalendar,
  IconCheck,
  IconClipboard,
  IconClock,
  IconHeart,
  IconId,
  IconLock,
  IconMail,
  IconPhone,
  IconPilates,
  IconPin,
  IconShield,
  IconUser,
} from "./Icons";

type Status = "idle" | "sending" | "ok" | "error";

const MORNING = ["08:00", "09:00", "10:00", "11:00", "12:00"];
const AFTERNOON = ["15:00", "16:00", "17:00", "18:00"];

const STEPS = [
  { label: "Servicio", hint: "Elige lo que necesitas", Icon: IconHeart },
  { label: "Fecha y hora", hint: "Cuándo te acomoda", Icon: IconCalendar },
  { label: "Tus datos", hint: "Datos personales", Icon: IconUser },
  { label: "Motivo", hint: "Qué te molesta", Icon: IconClipboard },
  { label: "Antecedentes", hint: "Historial y ubicación", Icon: IconShield },
  { label: "Confirmar", hint: "Revisa y envía", Icon: IconCheck },
] as const;
const LAST = STEPS.length - 1;

const MOTIVOS = [
  "Presento dolor o molestia física",
  "Tengo una patología diagnosticada",
  "Necesito rehabilitación postoperatoria",
  "Presento una lesión deportiva",
  "Deseo prevenir lesiones o mejorar mi movilidad",
  "Otro motivo",
];
const DESDE = ["Menos de una semana", "Entre 1 y 4 semanas", "Entre 1 y 6 meses", "Más de 6 meses"];

// Zonas del cuerpo y su posición en el muñeco (viewBox 0 0 140 300)
const ZONAS: { name: string; pts: [number, number][] }[] = [
  { name: "Cuello", pts: [[70, 50]] },
  { name: "Hombro", pts: [[42, 66], [98, 66]] },
  { name: "Brazo / Codo", pts: [[30, 104], [110, 104]] },
  { name: "Muñeca / Mano", pts: [[22, 158], [118, 158]] },
  { name: "Espalda alta", pts: [[70, 88]] },
  { name: "Espalda baja / Lumbar", pts: [[70, 126]] },
  { name: "Cadera", pts: [[52, 156], [88, 156]] },
  { name: "Muslo / Rodilla", pts: [[58, 206], [82, 206]] },
  { name: "Pierna / Tobillo", pts: [[56, 248], [84, 248]] },
  { name: "Pie", pts: [[54, 283], [86, 283]] },
];

type Day = { iso: string; wd: string; num: number; mon: string; label: string };

function buildDays(count = 14): Day[] {
  const wd = new Intl.DateTimeFormat("es", { weekday: "short" });
  const mon = new Intl.DateTimeFormat("es", { month: "short" });
  const full = new Intl.DateTimeFormat("es", { weekday: "long", day: "numeric", month: "long" });
  const out: Day[] = [];
  const base = new Date();
  // Se reserva con al menos 1 día de anticipación: el primer día disponible es mañana.
  for (let i = 1; i <= count; i++) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    out.push({ iso, wd: wd.format(d).replace(".", ""), num: d.getDate(), mon: mon.format(d).replace(".", ""), label: full.format(d) });
  }
  return out;
}

const initial = {
  servicio: services[0].id as string,
  paciente: "nuevo",
  fecha: "",
  hora: "",
  nombre: "",
  dni: "",
  edad: "",
  telefono: "",
  correo: "",
  motivoConsulta: "",
  patologia: "",
  zonas: [] as string[],
  desde: "",
  antecedentes: "",
  medicamentos: "",
  direccion: "",
  adicional: "",
  consentimiento: false,
  web: "",
};

export function BookingForm() {
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState<"next" | "prev">("next");
  const [status, setStatus] = useState<Status>("idle");
  const [days, setDays] = useState<Day[]>([]);
  const [hoy, setHoy] = useState("");
  const [d, setD] = useState(initial);
  const heading = useRef<HTMLHeadingElement>(null);
  const router = useRouter();
  const first = useRef(true);
  const [movil, setMovil] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const sonido = useSyncExternalStore(suscribirSonido, sonidoActivo, () => true);
  const form = useRef<HTMLFormElement>(null);
  const cuerpo = useRef<HTMLDivElement>(null);
  const tira = useRef<HTMLDivElement>(null);
  const hoja = movil && abierto;

  // En celular la reserva se abre a pantalla completa.
  const abrir = (servicio?: string) => {
    if (servicio) {
      setD((p) => ({ ...p, servicio }));
      setStep(0);
    }
    setAbierto(true);
    if (!window.history.state?.reserva) window.history.pushState({ ...window.history.state, reserva: true }, "");
  };
  const cerrar = () => window.history.back();

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const onMq = () => setMovil(mq.matches);
    onMq();
    mq.addEventListener("change", onMq);
    // Todos los enlaces "Agendar" de la página abren la hoja.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.('a[href="#agenda"]');
      if (!a || !mq.matches) return;
      e.preventDefault();
      abrir(a.getAttribute("data-servicio") ?? undefined);
    };
    // El botón "atrás" del teléfono cierra la hoja sin perder lo escrito.
    const onPop = () => setAbierto(false);
    document.addEventListener("click", onClick);
    window.addEventListener("popstate", onPop);
    const porEnlace = mq.matches && window.location.hash === "#agenda" ? window.setTimeout(() => abrir()) : 0;
    return () => {
      window.clearTimeout(porEnlace);
      mq.removeEventListener("change", onMq);
      document.removeEventListener("click", onClick);
      window.removeEventListener("popstate", onPop);
    };
  }, []);

  // Mientras la hoja está abierta: sin scroll de fondo y el resto de la página inactivo.
  useEffect(() => {
    if (!hoja) return;
    const html = document.documentElement;
    html.style.overflow = "hidden";
    const resto = Array.from(document.body.children).filter((el): el is HTMLElement => el instanceof HTMLElement && el !== form.current && !el.inert);
    resto.forEach((el) => (el.inert = true));
    heading.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && window.history.back();
    window.addEventListener("keydown", onKey);
    return () => {
      html.style.overflow = "";
      resto.forEach((el) => (el.inert = false));
      window.removeEventListener("keydown", onKey);
    };
  }, [hoja]);

  // Cada paso empieza arriba; en el de fecha, el día elegido queda a la vista.
  useEffect(() => {
    cuerpo.current?.scrollTo({ top: 0 });
    const el = tira.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (el && tira.current) tira.current.scrollLeft = el.offsetLeft - tira.current.offsetLeft - 16;
  }, [step, hoja]);

  const alternarSonido = () => {
    guardarSonido(!sonido);
    if (!sonido) sonar("paso");
  };

  useEffect(() => {
    setDays(buildDays());
    setHoy(new Intl.DateTimeFormat("es", { day: "2-digit", month: "2-digit", year: "2-digit" }).format(new Date()));
  }, []);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    heading.current?.focus({ preventScroll: true });
  }, [step, status]);

  const set = <K extends keyof typeof d>(k: K, v: (typeof d)[K]) => setD((p) => ({ ...p, [k]: v }));
  const toggleZona = (z: string) => set("zonas", d.zonas.includes(z) ? d.zonas.filter((x) => x !== z) : [...d.zonas, z]);

  const phoneOk = d.telefono.replace(/\D/g, "").length >= 7;
  const emailOk = d.correo === "" || /^\S+@\S+\.\S+$/.test(d.correo);
  const edadN = Number(d.edad);
  const edadOk = Number.isInteger(edadN) && edadN >= 1 && edadN <= 110;
  const valid = useMemo(
    () => [!!d.servicio, !!d.fecha && !!d.hora, d.nombre.trim().length >= 3 && edadOk && phoneOk && emailOk, !!d.motivoConsulta, true, d.consentimiento],
    [d, phoneOk, emailOk, edadOk]
  );

  const service = services.find((s) => s.id === d.servicio)!;
  const day = days.find((x) => x.iso === d.fecha);
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  const go = (n: number) => {
    sonar(n > step ? "paso" : "atras");
    setDir(n > step ? "next" : "prev");
    setStep(n);
  };

  async function submit() {
    setStatus("sending");
    try {
      const res = await fetch("/api/solicitudes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(d),
      });
      if (!res.ok) throw new Error();
      try {
        sessionStorage.setItem(GRACIAS_KEY, JSON.stringify({ nombre: d.nombre, servicio: service.title, fecha: day?.label ?? d.fecha, hora: d.hora }));
      } catch {
        /* sin sessionStorage: la página de gracias muestra la versión genérica */
      }
      sonar("exito");
      setStatus("ok");
      // si la hoja dejó una entrada en el historial, se reemplaza
      if (window.history.state?.reserva) router.replace("/gracias");
      else router.push("/gracias");
    } catch {
      sonar("error");
      setStatus("error");
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid[step]) return;
    if (step < LAST) go(step + 1);
    else submit();
  }

  function reset() {
    setD({ ...initial, nombre: d.nombre, edad: d.edad, telefono: d.telefono, correo: d.correo });
    setStatus("idle");
    setStep(0);
  }

  const whatsappHref = site.whatsapp
    ? `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(
        `Hola, soy ${d.nombre}. Solicité una cita de ${service.title} para el ${day?.label ?? d.fecha} a las ${d.hora}.`
      )}`
    : "";

  if (status === "ok") {
    return (
      <div role="status" className="rise overflow-hidden rounded-[2rem] bg-white/90 p-10 text-center shadow-2xl ring-1 ring-white sm:p-14">
        <span className="mx-auto grid size-24 place-items-center rounded-full bg-gradient-to-br from-leaf to-leaf-deep text-white shadow-xl">
          <IconCheck className="size-12" />
        </span>
        <h3 ref={heading} tabIndex={-1} className="font-script mt-6 text-6xl text-teal-deep outline-none">
          ¡Solicitud enviada!
        </h3>
        <p className="mx-auto mt-3 max-w-lg text-lg text-muted">
          {d.nombre.split(" ")[0]}, recibimos tu ficha y tu solicitud de <strong className="text-teal-deep">{service.title}</strong> para el{" "}
          <strong className="text-teal-deep">{day?.label}</strong> a las <strong className="text-teal-deep">{d.hora}</strong>. Te contactaremos para confirmarla.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {whatsappHref && (
            <a href={whatsappHref} className="btn btn-primary" target="_blank" rel="noopener">
              <IconPhone className="size-5" /> Avisar por WhatsApp
            </a>
          )}
          <button type="button" className="btn btn-ghost" onClick={reset}>
            <IconCalendar className="size-5" /> Agendar otra cita
          </button>
        </div>
      </div>
    );
  }

  const label = "grid gap-2 text-sm font-semibold text-teal-deep";
  const cur = STEPS[step];

  const botonSonido = (
    <button type="button" onClick={alternarSonido} aria-pressed={sonido} aria-label="Sonidos de la reserva" className="grid size-10 shrink-0 place-items-center rounded-full bg-white/15 text-white transition active:scale-90">
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 9v6h4l5 4V5L8 9H4Z" />
        <path d={sonido ? "M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" : "m17 9 5 6M22 9l-5 6"} />
      </svg>
    </button>
  );

  const formulario = (
    <form
      ref={form}
      onSubmit={onSubmit}
      // un toque suave al elegir cualquier opción
      onClick={(e) => (e.target as Element).closest("[aria-pressed], .zone-dot") && !(e.target as Element).closest('[aria-label="Sonidos de la reserva"]') && sonar("toque")}
      aria-label="Solicitud de cita y ficha de registro"
      {...(hoja ? { role: "dialog", "aria-modal": true } : {})}
      className={
        hoja
          ? "reserva-hoja fixed inset-0 z-[70] flex h-dvh flex-col bg-paper"
          : "grid overflow-hidden rounded-[2rem] bg-white/90 shadow-2xl shadow-teal-deep/15 ring-1 ring-white lg:grid-cols-[18.5rem_1fr]"
      }
    >
      {/* PANEL LATERAL (escritorio) */}
      <aside className="relative hidden flex-col overflow-hidden bg-gradient-to-b from-teal to-[#0f4a55] p-8 text-white lg:flex">
        <div className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-leaf/25 blur-2xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-24 -left-10 size-64 rounded-full bg-white/10 blur-2xl" aria-hidden="true" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/isotipo-white.svg" alt="" className="relative size-14" />
        <p className="font-script relative mt-3 text-4xl text-leaf">Tu cita</p>
        <p className="relative text-sm text-white/80">Completa estos 6 pasos. Toma menos de 2 minutos.</p>
        <div className="absolute right-6 top-6">{botonSonido}</div>

        <ol className="relative mt-8 grid gap-1" aria-label="Pasos">
          {STEPS.map((s, i) => {
            const done = i < step;
            const on = i === step;
            return (
              <li key={s.label} aria-current={on ? "step" : undefined} className="relative">
                {i < LAST && (
                  <span
                    aria-hidden="true"
                    className={`absolute left-[1.35rem] top-[3.1rem] h-5 w-0.5 rounded-full transition-colors duration-500 ${done ? "bg-leaf" : "bg-white/20"}`}
                  />
                )}
                <button
                  type="button"
                  disabled={i > step}
                  onClick={() => go(i)}
                  className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition ${
                    on ? "bg-white/15 ring-1 ring-white/25" : i > step ? "opacity-55" : "hover:bg-white/10"
                  }`}
                >
                  <span
                    className={`grid size-9 shrink-0 place-items-center rounded-full transition-all duration-300 ${
                      done ? "bg-leaf text-teal-deep" : on ? "scale-110 bg-white text-teal-deep shadow-lg" : "bg-white/15 text-white"
                    }`}
                  >
                    {done ? <IconCheck className="size-4" /> : <s.Icon className="size-[1.1rem]" />}
                  </span>
                  <span>
                    <span className="block text-sm font-semibold leading-tight">{s.label}</span>
                    <span className="block text-xs text-white/65">{s.hint}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>

      </aside>

      <div className={`flex min-w-0 flex-col ${hoja ? "min-h-0 flex-1" : ""}`}>
        {/* BARRA DE PROGRESO (móvil) */}
        <div className={`bg-gradient-to-r from-teal to-teal-deep px-4 pb-4 text-white lg:hidden ${hoja ? "pt-[calc(0.75rem+env(safe-area-inset-top))]" : "pt-4"}`}>
          <div className="flex items-center gap-3">
            {hoja && (
              <button type="button" onClick={cerrar} aria-label="Cerrar reserva" className="grid size-10 shrink-0 place-items-center rounded-full bg-white/15 transition active:scale-90">
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            )}
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 font-semibold leading-tight">
                <cur.Icon className="size-5 shrink-0" /> {cur.label}
              </span>
              <span className="block text-xs text-white/75">
                Paso {step + 1} de {STEPS.length} · {cur.hint}
              </span>
            </span>
            {botonSonido}
          </div>
          <div className="mt-3 flex gap-1.5" role="progressbar" aria-label="Avance de la reserva" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1}>
            {STEPS.map((s, i) => (
              <span key={s.label} className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i <= step ? "bg-leaf" : "bg-white/25"}`} />
            ))}
          </div>
        </div>

        {/* CONTENIDO */}
        <div ref={cuerpo} className={`flex-1 p-5 sm:p-9 ${hoja ? "min-h-0 overflow-y-auto overscroll-contain" : ""}`}>
          <div key={step} className={dir === "next" ? "step-next" : "step-prev"}>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-leaf-deep max-md:hidden">
              Paso {step + 1} de {STEPS.length}
            </p>
            <h3 ref={heading} tabIndex={-1} className="mt-1 font-display text-2xl font-semibold text-teal-deep outline-none max-sm:text-center sm:text-3xl">
              {
                [
                  "¿Qué servicio necesitas?",
                  "Elige día y hora",
                  "Cuéntanos de ti",
                  "¿Cuál es el motivo de tu consulta?",
                  "Antecedentes y ubicación",
                  "Revisa y confirma",
                ][step]
              }
            </h3>

            <div className="mt-5 sm:mt-7">
              {/* 0 · SERVICIO */}
              {step === 0 && (
                <div className="grid gap-7">
                  <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
                    {services.filter((s) => s.id !== "personalizado").map((s, i) => (
                      <button
                        type="button"
                        key={s.id}
                        aria-pressed={d.servicio === s.id}
                        onClick={() => set("servicio", s.id)}
                        className="opt group/tile hov flex justify-start overflow-hidden rounded-3xl border-2 border-teal/15 bg-white text-left max-sm:items-stretch sm:flex-col"
                      >
                        <span className="relative block min-h-28 w-28 shrink-0 overflow-hidden sm:aspect-[16/10] sm:w-full">
                          <Image src={`/photos/${s.photo}.webp`} alt={s.alt} fill sizes="(min-width: 640px) 25vw, 7rem" style={{ objectPosition: s.position }} className="object-cover" />
                          <span className="tick absolute left-2 top-2 grid sm:left-auto sm:right-3 sm:top-3 size-8 place-items-center rounded-full bg-teal text-white shadow-lg">
                            <IconCheck className="size-4" />
                          </span>
                        </span>
                        <span className="block w-full self-center p-4 sm:self-auto sm:p-5">
                          <span className="flex items-center gap-2 font-display text-lg font-semibold text-teal-deep sm:text-xl">
                            {i === 0 ? <IconHeart className="size-5" /> : i === 1 ? <IconPilates className="size-5" /> : <IconClipboard className="size-5" />}
                            {s.title}
                          </span>
                          <span className="mt-1 block text-sm text-muted">{s.lead}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                  <fieldset>
                    <legend className="mb-3 text-sm font-semibold text-teal-deep">¿Es tu primera vez en TANFIP?</legend>
                    <div className="grid max-w-md grid-cols-2 gap-2 rounded-2xl bg-teal/8 p-1.5">
                      {[
                        ["nuevo", "Sí, soy nuevo/a"],
                        ["paciente", "Ya soy paciente"],
                      ].map(([v, l]) => (
                        <button
                          type="button"
                          key={v}
                          aria-pressed={d.paciente === v}
                          onClick={() => set("paciente", v)}
                          className={`rounded-xl px-4 py-3 text-sm font-semibold transition ${
                            d.paciente === v ? "bg-white text-teal-deep shadow-md" : "text-muted hover:text-teal-deep"
                          }`}
                        >
                          {l}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                </div>
              )}

              {/* 1 · FECHA Y HORA */}
              {step === 1 && (
                <div className="grid grid-cols-1 gap-7">
                  <div>
                    <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-teal-deep">
                      <IconCalendar className="size-5" /> Día
                    </p>
                    <div ref={tira} className="no-scrollbar -mx-5 flex snap-x scroll-px-5 gap-2.5 overflow-x-auto px-5 py-1 sm:mx-0 sm:grid sm:grid-cols-7 sm:overflow-visible sm:p-0" role="group" aria-label="Días disponibles">
                      {days.length === 0 && Array.from({ length: 7 }).map((_, i) => <span key={i} className="h-24 w-[4.5rem] shrink-0 animate-pulse rounded-2xl bg-teal/10 sm:w-auto" />)}
                      {days.map((x) => {
                        const on = d.fecha === x.iso;
                        return (
                          <button
                            type="button"
                            key={x.iso}
                            aria-pressed={on}
                            onClick={() => set("fecha", x.iso)}
                            className={`opt w-[4.5rem] shrink-0 snap-start rounded-2xl border-2 py-3 text-center sm:w-full ${
                              on ? "!border-transparent !bg-gradient-to-br from-teal to-teal-deep text-white" : "border-teal/15 bg-white"
                            }`}
                          >
                            <span className="block text-xs font-semibold uppercase opacity-80">{x.wd}</span>
                            <span className="block font-display text-2xl font-semibold leading-tight">{x.num}</span>
                            <span className="block text-xs opacity-80">{x.mon}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {[
                    ["Mañana", MORNING],
                    ["Tarde", AFTERNOON],
                  ].map(([title, list]) => (
                    <div key={title as string}>
                      <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-teal-deep">
                        <IconClock className="size-5" /> {title as string}
                      </p>
                      <div className="grid grid-cols-3 gap-2.5 sm:flex sm:flex-wrap" role="group" aria-label={title as string}>
                        {(list as string[]).map((h) => {
                          const on = d.hora === h;
                          return (
                            <button
                              type="button"
                              key={h}
                              aria-pressed={on}
                              onClick={() => set("hora", h)}
                              className={`opt min-h-12 rounded-full border-2 px-3 py-3 sm:min-w-[5.5rem] sm:px-5 text-sm font-semibold ${
                                on ? "!border-transparent !bg-gradient-to-br from-teal to-teal-deep text-white" : "border-teal/15 bg-white"
                              }`}
                            >
                              {h}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                  <p
                    className={`flex items-center gap-3 rounded-2xl p-4 text-sm transition-all duration-300 ${
                      d.fecha && d.hora ? "bg-leaf/15 text-teal-deep" : "bg-teal/6 text-muted"
                    }`}
                    aria-live="polite"
                  >
                    <IconCheck className={`size-5 shrink-0 ${d.fecha && d.hora ? "text-leaf-deep" : "opacity-30"}`} />
                    {d.fecha && d.hora ? (
                      <span>
                        <strong>{cap(day?.label ?? d.fecha)}</strong> a las <strong>{d.hora}</strong>. Tania confirmará la disponibilidad contigo.
                      </span>
                    ) : (
                      "Elige un día y una hora. Es una preferencia: Tania confirmará la disponibilidad real."
                    )}
                  </p>
                </div>
              )}

              {/* 2 · DATOS PERSONALES */}
              {step === 2 && (
                <div className="grid gap-5 sm:grid-cols-6">
                  <label className={`${label} sm:col-span-4`}>
                    Nombre y apellidos
                    <span className="fieldwrap">
                      <IconUser className="size-5" />
                      <input className="field" value={d.nombre} onChange={(e) => set("nombre", e.target.value)} autoComplete="name" placeholder="Tu nombre completo" required />
                    </span>
                  </label>
                  <label className={`${label} sm:col-span-2`}>
                    Edad
                    <span className="fieldwrap">
                      <IconId className="size-5" />
                      <input
                        className="field"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={110}
                        value={d.edad}
                        onChange={(e) => set("edad", e.target.value)}
                        placeholder="Años"
                        required
                        aria-invalid={d.edad !== "" && !edadOk}
                      />
                    </span>
                  </label>
                  <label className={`${label} sm:col-span-3`}>
                    Número de celular
                    <span className="fieldwrap">
                      <IconPhone className="size-5" />
                      <input
                        className="field"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        value={d.telefono}
                        onChange={(e) => set("telefono", limpiarTelefonoInput(e.target.value))}
                        placeholder="Ej. 949 809 459"
                        required
                        aria-invalid={d.telefono !== "" && !phoneOk}
                      />
                    </span>
                  </label>
                  <label className={`${label} sm:col-span-3`}>
                    <span>
                      Cédula / DNI <span className="font-normal text-muted">(opcional)</span>
                    </span>
                    <span className="fieldwrap">
                      <IconId className="size-5" />
                      <input
                        className="field"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={20}
                        value={d.dni}
                        onChange={(e) => set("dni", e.target.value.replace(/[^0-9A-Za-z-]/g, ""))}
                        placeholder="Tu número de documento"
                      />
                    </span>
                  </label>
                  <label className={`${label} sm:col-span-3`}>
                    <span>
                      Correo <span className="font-normal text-muted">(opcional)</span>
                    </span>
                    <span className="fieldwrap">
                      <IconMail className="size-5" />
                      <input
                        className="field"
                        type="email"
                        autoComplete="email"
                        value={d.correo}
                        onChange={(e) => set("correo", e.target.value)}
                        placeholder="tucorreo@ejemplo.com"
                        aria-invalid={!emailOk}
                      />
                    </span>
                    {!emailOk && <span className="text-sm font-normal text-red-700">Revisa el formato del correo.</span>}
                  </label>
                  <label className={`${label} sm:col-span-3`}>
                    Fecha de registro
                    <span className="fieldwrap">
                      <IconCalendar className="size-5" />
                      <input className="field !bg-teal/5 text-muted" value={hoy} readOnly aria-readonly="true" />
                    </span>
                  </label>
                  <input type="text" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" value={d.web} onChange={(e) => set("web", e.target.value)} />
                </div>
              )}

              {/* 3 · MOTIVO */}
              {step === 3 && (
                <div className="grid gap-8">
                  <fieldset>
                    <legend className="sr-only">Motivo de consulta</legend>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {MOTIVOS.map((m) => (
                        <button
                          type="button"
                          key={m}
                          aria-pressed={d.motivoConsulta === m}
                          onClick={() => set("motivoConsulta", m)}
                          className="opt flex items-center gap-3 rounded-2xl border-2 border-teal/15 bg-white p-4 text-left text-sm font-medium"
                        >
                          <span
                            aria-hidden="true"
                            className={`grid size-6 shrink-0 place-items-center rounded-full border-2 transition ${
                              d.motivoConsulta === m ? "border-teal bg-teal text-white" : "border-teal/30 bg-white text-transparent"
                            }`}
                          >
                            <IconCheck className="size-3.5" />
                          </span>
                          {m}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <label className={label}>
                    <span>
                      ¿Qué patología o diagnóstico tiene? <span className="font-normal text-muted">(si cuenta con uno)</span>
                    </span>
                    <span className="fieldwrap">
                      <IconClipboard className="size-5" />
                      <input className="field" value={d.patologia} onChange={(e) => set("patologia", e.target.value)} placeholder="Ej. hernia discal L4-L5" />
                    </span>
                  </label>

                  <fieldset>
                    <legend className="text-sm font-semibold text-teal-deep">¿Dónde presenta el dolor o molestia?</legend>
                    <p className="mb-4 text-sm text-muted">Toca el muñeco o elige de la lista. Puedes marcar más de una zona.</p>
                    <div className="grid items-center gap-6 sm:grid-cols-[11rem_1fr]">
                      <svg viewBox="0 0 140 300" className="mx-auto h-64 w-auto touch-manipulation drop-shadow-sm sm:h-72" role="img" aria-label="Muñeco para marcar las zonas de dolor">
                        <g fill="none" stroke="#cfe6e3" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="70" cy="26" r="17" fill="#cfe6e3" stroke="none" />
                          <path d="M70 43v14" strokeWidth="14" />
                          <path d="M44 66h52" strokeWidth="14" />
                          <rect x="46" y="60" width="48" height="104" rx="22" fill="#cfe6e3" stroke="none" />
                          <path d="M42 68 28 108 22 158 20 178M98 68l14 40 6 50 2 20" strokeWidth="13" />
                          <path d="M56 160l2 56-2 46-2 30M84 160l-2 56 2 46 2 30" strokeWidth="19" />
                        </g>
                        {ZONAS.map((z) => {
                          const on = d.zonas.includes(z.name);
                          return (
                            <g key={z.name} onClick={() => toggleZona(z.name)} className="zone-dot" aria-hidden="true">
                              {z.pts.map(([cx, cy], i) => (
                                <g key={i}>
                                  {on && <circle className="art-pulse" cx={cx} cy={cy} r="8" fill="none" stroke="#8bb93e" strokeWidth="2.5" />}
                                  <circle cx={cx} cy={cy} r={on ? 8 : 6} fill={on ? "#5f9a3a" : "#1b7f8e"} fillOpacity={on ? 0.95 : 0.28} stroke="#fff" strokeWidth="1.5" />
                                </g>
                              ))}
                            </g>
                          );
                        })}
                      </svg>
                      <div className="flex flex-wrap gap-2">
                        {ZONAS.map((z) => (
                          <button
                            type="button"
                            key={z.name}
                            aria-pressed={d.zonas.includes(z.name)}
                            onClick={() => toggleZona(z.name)}
                            className="chip rounded-full border-2 border-teal/15 bg-white px-4 py-2 text-sm font-medium"
                          >
                            {z.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  </fieldset>

                  <fieldset>
                    <legend className="mb-3 text-sm font-semibold text-teal-deep">¿Desde cuándo presenta el dolor o molestia?</legend>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {DESDE.map((m) => (
                        <button
                          type="button"
                          key={m}
                          aria-pressed={d.desde === m}
                          onClick={() => set("desde", m)}
                          className="opt rounded-2xl border-2 border-teal/15 bg-white px-3 py-3 text-center text-sm font-medium"
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                </div>
              )}

              {/* 4 · ANTECEDENTES */}
              {step === 4 && (
                <div className="grid gap-5">
                  <label className={label}>
                    ¿Tiene antecedentes de alguna enfermedad, lesión o cirugía?
                    <textarea className="field min-h-24" value={d.antecedentes} onChange={(e) => set("antecedentes", e.target.value)} placeholder="Si no tiene, puede dejarlo vacío" />
                  </label>
                  <label className={label}>
                    ¿Actualmente toma algún medicamento?
                    <textarea className="field min-h-20" value={d.medicamentos} onChange={(e) => set("medicamentos", e.target.value)} placeholder="Nombre del medicamento, si aplica" />
                  </label>
                  <label className={label}>
                    Dirección o distrito donde reside
                    <span className="fieldwrap">
                      <IconPin className="size-5" />
                      <input className="field" value={d.direccion} onChange={(e) => set("direccion", e.target.value)} autoComplete="street-address" placeholder="Ej. barrio o distrito" />
                    </span>
                  </label>
                  <label className={label}>
                    <span>
                      Información adicional <span className="font-normal text-muted">(opcional)</span>
                    </span>
                    <textarea className="field min-h-24" value={d.adicional} onChange={(e) => set("adicional", e.target.value)} placeholder="Algo más que Tania deba saber" />
                  </label>
                </div>
              )}

              {/* 5 · CONFIRMAR */}
              {step === 5 && (
                <div className="grid gap-6">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Card Icon={IconClipboard} k="Servicio" v={`${service.title} · ${d.paciente === "nuevo" ? "primera vez" : "paciente"}`} />
                    <Card Icon={IconCalendar} k="Fecha y hora" v={`${cap(day?.label ?? d.fecha)} · ${d.hora}`} />
                    <Card Icon={IconUser} k="Paciente" v={`${d.nombre} · ${d.edad} años`} sub={`${formatoTelefono(d.telefono)}${d.correo ? ` · ${d.correo}` : ""}`} />
                    <Card Icon={IconHeart} k="Motivo" v={d.motivoConsulta} sub={[d.patologia, d.desde].filter(Boolean).join(" · ")} />
                    {d.zonas.length > 0 && <Card Icon={IconShield} k="Zonas" v={d.zonas.join(", ")} wide />}
                    {d.antecedentes && <Card Icon={IconClipboard} k="Antecedentes" v={d.antecedentes} wide />}
                    {d.medicamentos && <Card Icon={IconClipboard} k="Medicamentos" v={d.medicamentos} wide />}
                    {d.direccion && <Card Icon={IconPin} k="Residencia" v={d.direccion} />}
                    {d.adicional && <Card Icon={IconClipboard} k="Adicional" v={d.adicional} wide />}
                  </div>
                  <label
                    className={`flex cursor-pointer items-start gap-4 rounded-2xl border-2 p-5 text-sm transition ${
                      d.consentimiento ? "border-teal bg-white" : "border-dashed border-teal/30 bg-teal/5"
                    } has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-leaf`}
                  >
                    <input type="checkbox" checked={d.consentimiento} onChange={(e) => set("consentimiento", e.target.checked)} className="peer sr-only" />
                    <span
                      className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-md border-2 transition ${
                        d.consentimiento ? "border-teal bg-teal text-white" : "border-teal/40 bg-white text-transparent"
                      }`}
                      aria-hidden="true"
                    >
                      <IconCheck className="size-4" />
                    </span>
                    <span className="leading-relaxed text-muted">
                      <IconLock className="mr-1 inline size-4 text-teal" />
                      La información proporcionada será utilizada exclusivamente para fines de registro y atención fisioterapéutica, manteniendo la
                      confidencialidad de mis datos personales y de salud. Acepto la{" "}
                      <Link href="/privacidad" target="_blank" className="font-semibold text-teal-deep underline underline-offset-2">política de privacidad</Link> y los{" "}
                      <Link href="/terminos" target="_blank" className="font-semibold text-teal-deep underline underline-offset-2">términos y condiciones</Link>.
                    </span>
                  </label>
                  {status === "error" && (
                    <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
                      No pudimos enviar tu solicitud. Intenta de nuevo.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* BARRA DE ACCIONES */}
        <div className={`sticky bottom-0 flex items-center justify-between gap-3 border-t border-teal/10 bg-white/95 px-4 py-3 backdrop-blur sm:px-9 sm:py-4 ${hoja ? "pb-[calc(0.75rem+env(safe-area-inset-bottom))]" : ""}`}>
          <button type="button" aria-label="Atrás" className={`btn btn-ghost max-md:size-12 max-md:shrink-0 max-md:!p-0 ${step === 0 ? "max-md:!hidden md:invisible" : ""}`} onClick={() => go(step - 1)}>
            <IconArrowLeft /> <span className="max-md:hidden">Atrás</span>
          </button>
          <button type="submit" className="btn btn-primary disabled:cursor-not-allowed disabled:opacity-50 max-md:flex-1" disabled={!valid[step] || status === "sending"}>
            {step < LAST ? (
              <>
                Continuar <IconArrow />
              </>
            ) : status === "sending" ? (
              "Enviando…"
            ) : (
              <>
                <IconCalendar className="size-5" /> Solicitar mi cita
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );

  const empezado = step > 0 || !!d.fecha;

  return (
    <>
      {/* CELULAR: tarjeta de entrada a la reserva */}
      <div className="overflow-hidden rounded-[2rem] bg-gradient-to-br from-teal to-[#0f4a55] p-5 text-white shadow-2xl shadow-teal-deep/25 md:hidden">
        <p className="font-script text-4xl leading-none text-leaf">{empezado ? "Tu cita te espera" : "Elige y agenda"}</p>
        <p className="mt-1 text-sm text-white/85">{empezado ? `Vas en el paso ${step + 1} de ${STEPS.length}.` : "Toca un servicio para empezar. Menos de 2 minutos."}</p>
        <div className="mt-4 grid gap-2.5">
          {services
            .filter((s) => s.id !== "personalizado")
            .map((s) => (
              <button key={s.id} type="button" onClick={() => { sonar("paso"); abrir(s.id); }} className="flex items-center gap-3 rounded-2xl bg-white p-2.5 text-left text-teal-deep transition active:scale-[0.97]">
                <span className="relative size-16 shrink-0 overflow-hidden rounded-xl">
                  <Image src={`/photos/${s.photo}.webp`} alt="" fill sizes="4rem" style={{ objectPosition: s.position }} className="object-cover" />
                </span>
                <span className="min-w-0 flex-1 font-display text-lg font-semibold">{s.title}</span>
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-teal/10">
                  <IconArrow />
                </span>
              </button>
            ))}
        </div>
        {empezado && (
          <button type="button" onClick={() => { sonar("paso"); abrir(); }} className="btn mt-3 w-full bg-leaf !text-ink">
            Continuar mi reserva <IconArrow />
          </button>
        )}
      </div>

      {hoja ? createPortal(formulario, document.body) : <div className="max-md:hidden">{formulario}</div>}
    </>
  );
}

function Card({
  Icon,
  k,
  v,
  sub,
  wide = false,
}: {
  Icon: typeof IconUser;
  k: string;
  v: string;
  sub?: string;
  wide?: boolean;
}) {
  return (
    <div className={`flex items-start gap-3 rounded-2xl border border-teal/10 bg-white p-4 ${wide ? "sm:col-span-2" : ""}`}>
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal/10 text-teal-deep">
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{k}</p>
        <p className="break-words font-semibold text-ink">{v}</p>
        {sub && <p className="break-words text-sm text-muted">{sub}</p>}
      </div>
    </div>
  );
}
