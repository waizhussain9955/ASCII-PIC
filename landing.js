/*
 * Lightweight live ASCII portrait preview for the landing page hero.
 * Demonstrates breathing, blinking, cursor eye-tracking, ripples, and theme toggle.
 */
(() => {
  "use strict";

  const canvas = document.getElementById("heroPreview");
  const toggleBtn = document.getElementById("previewThemeBtn");
  const navToggle = document.getElementById("navToggle");
  const mobileMenu = document.getElementById("mobileMenu");

  if (navToggle && mobileMenu) {
    const closeMenu = () => {
      mobileMenu.hidden = true;
      navToggle.setAttribute("aria-expanded", "false");
      navToggle.textContent = "☰";
    };
    navToggle.addEventListener("click", () => {
      const opening = mobileMenu.hidden;
      mobileMenu.hidden = !opening;
      navToggle.setAttribute("aria-expanded", String(opening));
      navToggle.textContent = opening ? "✕" : "☰";
    });
    mobileMenu.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));
  }

  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  const FONT = "'Courier New', ui-monospace, Menlo, monospace";
  const RAMP = "  .:-~=+*?!7%8@0";
  const COLS = 44;
  const ROWS = 46;

  let paper = false;
  let width = 0;
  let height = 0;
  let pointer = { x: 0.5, y: 0.45, active: false, sx: 0.5, sy: 0.45 };
  let ripple = null;
  const start = performance.now();

  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      paper = !paper;
      toggleBtn.textContent = paper ? "Paper Theme" : "Dark Theme";
    });
  }

  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.x = (e.clientX - r.left) / r.width;
    pointer.y = (e.clientY - r.top) / r.height;
    pointer.active = true;
  });

  canvas.addEventListener("pointerleave", () => {
    pointer.active = false;
  });

  canvas.addEventListener("pointerdown", (e) => {
    const r = canvas.getBoundingClientRect();
    ripple = {
      x: (e.clientX - r.left) / r.width,
      y: (e.clientY - r.top) / r.height,
      t: (performance.now() - start) / 1000
    };
  });

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(240, rect.width);
    height = Math.max(260, rect.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  // Procedural portrait density field (head, hair silhouette, face shading, neck & shoulders).
  function portraitField(u, v) {
    // Head oval
    const hx = (u - 0.5) / 0.21;
    const hy = (v - 0.40) / 0.25;
    const headD = Math.hypot(hx, hy);

    // Hair halo around top/sides of head
    const hairX = (u - 0.5) / 0.25;
    const hairY = (v - 0.36) / 0.26;
    const hairD = Math.hypot(hairX, hairY);

    // Shoulders
    const shX = (u - 0.5) / 0.42;
    const shY = (v - 0.94) / 0.28;
    const shD = Math.hypot(shX, shY);

    // Neck
    const inNeck = Math.abs(u - 0.5) < 0.085 && v > 0.58 && v < 0.78;

    let lum = 0;
    let isHair = false;

    if (hairD < 1.0 && v < 0.56) {
      lum = 0.26 + 0.14 * (1 - hairD);
      isHair = headD > 0.88 || v < 0.27;
    }
    if (headD < 1.0) {
      // Soft directional portrait lighting from top-left
      const shade = 0.72 - hx * 0.22 - hy * 0.16;
      const edge = smooth(1.0, 0.82, headD);
      lum = Math.max(lum, shade * edge);
      // Nose bridge & cheek highlight
      const nose = Math.exp(-Math.pow((u - 0.5) * 26, 2)) * smooth(0.37, 0.48, v) * (1 - smooth(0.48, 0.55, v));
      lum += nose * 0.2;
      // Subtle mouth line
      if (Math.abs(v - 0.55) < 0.014 && Math.abs(u - 0.5) < 0.075) lum *= 0.45;
    }
    if (inNeck) {
      lum = Math.max(lum, 0.48 * (1 - Math.abs(u - 0.5) / 0.11));
    }
    if (shD < 1.0 && v > 0.68) {
      lum = Math.max(lum, 0.42 * smooth(1.0, 0.72, shD));
    }

    return { lum: clamp(lum, 0, 1), isHair, headD };
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const t = (now - start) / 1000;

    pointer.sx += (pointer.x - pointer.sx) * 0.12;
    pointer.sy += (pointer.y - pointer.sy) * 0.12;

    ctx.fillStyle = paper ? "#f2f0ea" : "#050507";
    ctx.fillRect(0, 0, width, height);

    const cellW = width / COLS;
    const cellH = height / ROWS;
    const breathe = Math.sin(t * 1.25);

    // Periodic blink every ~4s
    const bt = t % 4.1;
    const blink = bt < 0.22 ? Math.sin((bt / 0.22) * Math.PI) : 0;

    const gazeX = pointer.active ? clamp((pointer.sx - 0.5) * 2.2, -1, 1) : Math.sin(t * 0.6) * 0.5;
    const gazeY = pointer.active ? clamp((pointer.sy - 0.4) * 2.2, -1, 1) : Math.cos(t * 0.45) * 0.3;

    ctx.font = `bold ${Math.max(8, cellH * 0.92)}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const u = (c + 0.5) / COLS;
        const v = (r + 0.5) / ROWS;

        // Faint backdrop wave outside portrait
        const { lum, isHair } = portraitField(u, v);

        // Eyes check (left & right eye ellipses)
        const leftEye = Math.hypot((u - 0.425) / 0.045, (v - 0.39) / 0.025);
        const rightEye = Math.hypot((u - 0.575) / 0.045, (v - 0.39) / 0.025);
        const inEye = leftEye < 1 || rightEye < 1;

        let x = u * width;
        let y = v * height;

        // Breathing on lower torso
        const lower = smooth(0.55, 0.95, v);
        y -= breathe * 2.5 * lower;
        x += (u - 0.5) * 4 * breathe * lower;

        // Wind sway on hair
        if (isHair) {
          const gust = Math.pow(0.5 + 0.5 * Math.sin(t * 1.4 + c * 0.4 - r * 0.15), 2);
          x += gust * 4.2;
          y -= gust * 1.1;
        }

        // Ripple on click
        if (ripple) {
          const age = t - ripple.t;
          if (age < 1.8) {
            const d = Math.hypot(u - ripple.x, v - ripple.y);
            const band = 1 - Math.abs(d - age * 0.65) / 0.12;
            if (band > 0) {
              const push = band * (1 - age / 1.8) * 8;
              x += ((u - ripple.x) / (d || 1)) * push;
              y += ((v - ripple.y) / (d || 1)) * push;
            }
          }
        }

        if (lum < 0.04) {
          const fog = Math.sin(c * 0.25 + t * 0.7) * Math.cos(r * 0.22 - t * 0.5);
          if (fog > 0.35 && v < 0.85) {
            ctx.fillStyle = paper ? "rgba(30,30,30,0.16)" : "rgba(201,168,106,0.16)";
            ctx.fillText(fog > 0.65 ? "~" : ".", x, y);
          }
          continue;
        }

        let ch = RAMP[clamp(Math.round(lum * (RAMP.length - 1)), 1, RAMP.length - 1)];
        let color = paper
          ? `rgba(24,22,20,${0.35 + lum * 0.62})`
          : `rgb(${Math.round(145 + lum * 105)},${Math.round(115 + lum * 95)},${Math.round(75 + lum * 90)})`;

        if (inEye) {
          if (blink > 0.55) {
            ch = "-";
          } else {
            const ex = leftEye < 1 ? 0.425 + gazeX * 0.015 : 0.575 + gazeX * 0.015;
            const ey = 0.39 + gazeY * 0.008;
            const pupil = Math.hypot((u - ex) / 0.018, (v - ey) / 0.016);
            ch = pupil < 1 ? "@" : ".";
            color = pupil < 1 ? (paper ? "#000" : "#fff") : color;
          }
        }

        ctx.fillStyle = color;
        ctx.fillText(ch, x, y);
      }
    }

    // Bottom signature title on preview
    ctx.save();
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = "center";
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0.24em";
    ctx.fillStyle = paper ? "rgba(24,22,20,0.78)" : "rgba(244,241,234,0.82)";
    ctx.fillText("ASCII ATELIER", width / 2, height - 18);
    ctx.restore();
  }

  resize();
  window.addEventListener("resize", resize);
  requestAnimationFrame(frame);
})();
