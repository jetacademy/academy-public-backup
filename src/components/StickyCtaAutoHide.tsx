"use client";

import { useEffect } from "react";

/**
 * Sembunyikan bar CTA lengket (mobile) saat elemen bertanda [data-sticky-hide]
 * sedang terlihat — mis. tombol hero, kartu harga, dan form daftar — supaya
 * bar tidak menutupi form dan tidak menduplikasi CTA yang sudah ada di layar.
 */
export default function StickyCtaAutoHide() {
  useEffect(() => {
    const bar = document.querySelector<HTMLElement>(".sticky-cta");
    if (!bar) return;

    let raf = 0;
    const check = () => {
      raf = 0;
      const vh = window.innerHeight;
      // Elemen dianggap "terlihat" bila minimal 120px-nya masuk layar.
      const anyVisible = Array.from(document.querySelectorAll<HTMLElement>("[data-sticky-hide]")).some((el) => {
        const r = el.getBoundingClientRect();
        return r.height > 0 && Math.min(r.bottom, vh) - Math.max(r.top, 0) >= Math.min(120, r.height);
      });
      bar.classList.toggle("is-hidden", anyVisible);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(check); };

    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return null;
}
