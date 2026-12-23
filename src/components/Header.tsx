"use client";

import { useEffect, useState } from "react";
import { site } from "@/lib/site";
import { IconCalendar, IconPhone } from "./Icons";

// Solo lo importante. "Agendar cita" va como botón aparte.
const nav = [
  { id: "servicios", label: "Servicios" },
  { id: "tania", label: "Sobre mí" },
  { id: "galeria", label: "Galería" },
  { id: "preguntas", label: "Preguntas" },
];

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState("");

  useEffect(() => {
    // Umbral con histéresis y SIN cambiar la altura del header: evita el parpadeo al hacer scroll.
    let on = false;
    const onScroll = () => {
      const y = window.scrollY;
      if (!on && y > 24) {
        on = true;
        setScrolled(true);
      } else if (on && y < 4) {
        on = false;
        setScrolled(false);
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: "-40% 0px -55% 0px" }
    );
    [...nav.map((n) => n.id), "agenda"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => {
      window.removeEventListener("scroll", onScroll);
      io.disconnect();
    };
  }, []);

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div
        className={`mx-auto mt-[calc(0.5rem+env(safe-area-inset-top))] flex h-16 md:mt-3 md:h-[4.25rem] max-w-6xl sm:h-[4.75rem] items-center justify-between gap-4 rounded-full px-4 pr-3 transition-[background-color,box-shadow,border-color] duration-300 sm:px-6 sm:pr-4 ${
          scrolled
            ? "border border-white/80 bg-white/85 shadow-lg shadow-teal-deep/10 backdrop-blur-md"
            : "border border-transparent bg-transparent"
        }`}
        style={{ width: "min(calc(100% - 1.5rem), 72rem)" }}
      >
        <a href="#" aria-label="TANFIP, inicio" className="shrink-0 transition-transform hover:scale-[1.03]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-horizontal-color.svg" alt="TANFIP fisioterapia & pilates" width={220} height={60} className="h-10 w-auto sm:h-[3.25rem]" />
        </a>

        <nav aria-label="Principal" className="hidden items-center gap-8 text-sm font-semibold md:flex">
          {nav.map((l) => (
            <a
              key={l.id}
              href={`#${l.id}`}
              aria-current={active === l.id ? "true" : undefined}
              className="navlink uppercase tracking-wider text-teal-deep hover:text-leaf-deep"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <a href="#agenda" className="btn btn-primary !min-h-11 whitespace-nowrap !px-5 max-md:!hidden">
            <IconCalendar className="size-5" />
            <span>
              Agendar<span className="hidden sm:inline"> cita</span>
            </span>
          </a>
          {site.phone && (
            <a href={`tel:${site.phone}`} aria-label="Llamar" className="grid size-11 place-items-center rounded-full bg-white/85 text-teal-deep shadow-md ring-1 ring-teal/15 md:hidden">
              <IconPhone className="size-5" />
            </a>
          )}
        </div>
      </div>
    </header>
  );
}
