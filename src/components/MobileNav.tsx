"use client";

import { useEffect, useRef, useState } from "react";
import { site } from "@/lib/site";
import { IconCalendar, IconChat, IconClipboard, IconHeart, IconPhone, IconUser } from "./Icons";
import { InstallButton } from "./InstallButton";
import { WhatsAppIcon } from "./WhatsAppIcon";

const SECCIONES = ["inicio", "servicios", "proceso", "agenda", "tania", "galeria", "preguntas"];

const svg = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
const Casa = () => (
  <svg {...svg} className="size-6">
    <path d="M4 11 12 4l8 7M6 10v9h12v-9M10 19v-5h4v5" />
  </svg>
);
const Menu = () => (
  <svg {...svg} className="size-6">
    <path d="M4 7h16M4 12h16M4 17h10" />
  </svg>
);
const Fotos = ({ className }: { className?: string }) => (
  <svg {...svg} className={className}>
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <circle cx="9" cy="10" r="1.6" />
    <path d="m5 18 5-5 3 3 3-3 3 3" />
  </svg>
);

const atajos = [
  { id: "servicios", t: "Servicios", d: "Fisio y Pilates", Icon: IconHeart },
  { id: "proceso", t: "Cómo funciona", d: "En 3 pasos", Icon: IconClipboard },
  { id: "tania", t: "Sobre mí", d: site.owner, Icon: IconUser },
  { id: "galeria", t: "Galería", d: "Así trabajamos", Icon: Fotos },
  { id: "preguntas", t: "Preguntas", d: "Resolvemos dudas", Icon: IconChat },
  { id: "agenda", t: "Agendar cita", d: "Elige día y hora", Icon: IconCalendar },
];

/** Navegación del celular: barra inferior fija y panel "Menú" que sube desde abajo. */
export function MobileNav() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("inicio");
  const tirar = useRef<number | null>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setActive(e.target.id)), { rootMargin: "-40% 0px -55% 0px" });
    SECCIONES.forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const volver = boton.current;
    const html = document.documentElement;
    html.style.overflow = "hidden";
    panel.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      html.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      volver?.focus({ preventScroll: true });
    };
  }, [open]);

  // Cierra antes de que el navegador salte a la sección (el scroll estaba bloqueado).
  const cerrar = () => {
    document.documentElement.style.overflow = "";
    setOpen(false);
  };

  const tab = (on: boolean) => `tab ${on ? "tab-on" : ""}`;

  return (
    <div className="md:hidden">
      <div aria-hidden="true" onClick={cerrar} className={`fixed inset-0 z-[57] bg-ink/45 backdrop-blur-sm transition-opacity duration-300 ${open ? "opacity-100" : "pointer-events-none opacity-0"}`} />

      <div
        ref={panel}
        id="menu-movil"
        role="dialog"
        aria-modal="true"
        aria-label="Menú"
        tabIndex={-1}
        inert={!open}
        onTouchStart={(e) => (tirar.current = e.touches[0].clientY)}
        onTouchEnd={(e) => {
          // deslizar hacia abajo desde arriba del panel lo cierra
          if (tirar.current !== null && e.changedTouches[0].clientY - tirar.current > 70 && e.currentTarget.scrollTop <= 0) cerrar();
          tirar.current = null;
        }}
        className={`sheet fixed inset-x-0 bottom-0 z-[58] max-h-[86dvh] overflow-y-auto overscroll-contain rounded-t-[2rem] bg-paper px-4 pt-3 shadow-2xl outline-none ${open ? "translate-y-0" : "invisible translate-y-full"}`}
      >
        <span aria-hidden="true" className="mx-auto block h-1.5 w-12 rounded-full bg-teal/25" />
        <div className="mt-3 flex items-center justify-between">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-horizontal-color.svg" alt="TANFIP" className="h-11 w-auto" />
          <button type="button" onClick={cerrar} aria-label="Cerrar menú" className="grid size-11 place-items-center rounded-full bg-teal/10 text-teal-deep">
            <svg {...svg} className="size-5">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <ul className="mt-4 grid grid-cols-2 gap-2.5">
          {atajos.map(({ id, t, d, Icon }) => (
            <li key={id}>
              <a
                href={`#${id}`}
                onClick={cerrar}
                aria-current={active === id ? "true" : undefined}
                className={`flex h-full flex-col gap-2 rounded-3xl border p-4 transition active:scale-95 ${
                  id === "agenda" ? "border-transparent bg-gradient-to-br from-teal to-teal-deep text-white" : "border-teal/12 bg-white text-teal-deep aria-[current]:border-leaf aria-[current]:bg-mint"
                }`}
              >
                <span className={`grid size-10 place-items-center rounded-2xl ${id === "agenda" ? "bg-white/15" : "bg-teal/10"}`}>
                  <Icon className="size-5" />
                </span>
                <span>
                  <span className="block font-semibold leading-tight">{t}</span>
                  <span className={`block text-xs ${id === "agenda" ? "text-white/80" : "text-muted"}`}>{d}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          {site.whatsapp && (
            <a href={`https://wa.me/${site.whatsapp}`} target="_blank" rel="noopener" onClick={cerrar} className="btn bg-[#1a8f4c] text-white">
              <WhatsAppIcon className="size-5" /> WhatsApp
            </a>
          )}
          {site.phone && (
            <a href={`tel:${site.phone}`} onClick={cerrar} className="btn btn-ghost">
              <IconPhone className="size-5" /> Llamar
            </a>
          )}
        </div>
        <div className="mt-2.5 grid pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          <InstallButton className="w-full" />
        </div>
      </div>

      <nav aria-label="Menú móvil" className="tabbar fixed inset-x-0 bottom-0 z-[56]">
        <a href="#inicio" className={tab(active === "inicio")} aria-current={active === "inicio" ? "true" : undefined}>
          <Casa />
          Inicio
        </a>
        <a href="#servicios" className={tab(active === "servicios")} aria-current={active === "servicios" ? "true" : undefined}>
          <IconHeart className="size-6" />
          Servicios
        </a>
        <a href="#agenda" className="tab tab-cta">
          <span>
            <IconCalendar className="size-7" />
          </span>
          Agendar
        </a>
        <button type="button" data-contacto onClick={() => window.dispatchEvent(new Event("tanfip:contacto"))} className="tab">
          <WhatsAppIcon className="size-6" />
          WhatsApp
        </button>
        <button ref={boton} type="button" aria-expanded={open} aria-controls="menu-movil" onClick={() => setOpen((o) => !o)} className={tab(open)}>
          <Menu />
          Menú
        </button>
      </nav>
    </div>
  );
}
