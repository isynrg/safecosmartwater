/* Safeco Pro — interactions, scroll effects and 3D hero */
(() => {
  // ---- Config -------------------------------------------------------------
  // Leads go to /api/lead, which forwards them to GoHighLevel (see api/lead.js).
  // If that ever fails, the form falls back to an email draft to CONTACT_EMAIL.
  const FORM_ENDPOINT = "/api/lead";
  const CONTACT_EMAIL = "service@safecopro.com";

  const doc = document.documentElement;
  doc.classList.add("js");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hasGsap = typeof window.gsap !== "undefined" && typeof window.ScrollTrigger !== "undefined";
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  $("#year").textContent = new Date().getFullYear();

  // Progress of a tall "sticky" section: 0 when its top hits the viewport top,
  // 1 when its bottom reaches the viewport bottom.
  const stickyProgress = (el) => {
    const r = el.getBoundingClientRect();
    const dist = r.height - window.innerHeight;
    return dist > 0 ? clamp(-r.top / dist) : 0;
  };

  // ---- Nav -----------------------------------------------------------------
  const nav = $("#nav");
  const toggle = $(".nav__toggle");
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", open);
  });
  $$(".nav__links a").forEach((a) => a.addEventListener("click", () => {
    nav.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
  }));
  const darkSections = $$(".hero, .panel--dark, .results, .section--dark, .footer");
  let lastY = window.scrollY;
  const progressBar = $(".progress span");

  function onScrollUI() {
    const y = window.scrollY;
    const probe = 26; // middle of the nav bar
    const overDark = darkSections.some((s) => {
      const r = s.getBoundingClientRect();
      return r.top <= probe && r.bottom >= probe;
    });
    nav.classList.toggle("is-light", !overDark);
    if (!nav.classList.contains("is-open")) {
      nav.classList.toggle("is-hidden", y > lastY && y > 400);
    }
    lastY = y;
    const max = doc.scrollHeight - window.innerHeight;
    progressBar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
  }

  // ---- Statement: words light up as you scroll -------------------------------
  const statement = $("[data-words]");
  if (statement) statement.innerHTML = statement.textContent.trim().split(/\s+/)
    .map((w) => `<span class="w">${w}</span>`).join(" ");
  const words = statement ? $$(".w", statement) : [];
  function onScrollStatement() {
    if (!statement) return;
    const r = statement.getBoundingClientRect();
    const vh = window.innerHeight;
    const p = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.35));
    const lit = p * words.length;
    words.forEach((w, i) => { w.style.opacity = clamp(0.16 + (lit - i) * 0.84, 0.16, 1); });
  }

  // ---- Zoom section ---------------------------------------------------------
  const zoom = $(".zoom");
  const zoomFrame = $(".zoom__frame");
  const zoomImg = $(".zoom__frame img");
  const zoomCap = $(".zoom__caption");
  function onScrollZoom() {
    if (!zoom) return;
    const p = stickyProgress(zoom);
    const e = 1 - Math.pow(1 - clamp(p / 0.6), 3); // ease-out over first 60%
    const small = window.innerWidth < 900 ? [82, 50] : [56, 56];
    zoomFrame.style.width = `${small[0] + (100 - small[0]) * e}vw`;
    zoomFrame.style.height = `${small[1] + (100 - small[1]) * e}vh`;
    zoomFrame.style.borderRadius = `${36 * (1 - e)}px`;
    zoomImg.style.transform = `scale(${1.25 - 0.25 * e})`;
    const c = clamp((p - 0.5) / 0.25);
    zoomCap.style.opacity = c;
    zoomCap.style.transform = `translateY(${(1 - c) * 40}px)`;
  }

  // ---- Process: vertical scroll drives horizontal track -----------------------
  const process = $(".process");
  const track = $(".process__track");
  let trackDist = 0;
  function sizeProcess() {
    if (!process) return;
    trackDist = Math.max(0, track.scrollWidth - window.innerWidth);
    process.style.height = `${window.innerHeight + trackDist}px`;
  }
  function onScrollProcess() {
    if (!process) return;
    track.style.transform = `translate3d(${-trackDist * stickyProgress(process)}px,0,0)`;
  }

  // ---- Area parallax --------------------------------------------------------
  const areaBg = $(".area__bg");
  const area = $(".area");
  function onScrollArea() {
    if (!area) return;
    const r = area.getBoundingClientRect();
    const p = clamp((window.innerHeight - r.top) / (window.innerHeight + r.height));
    areaBg.style.transform = `translate3d(0,${(p - 0.5) * -14}%,0) scale(1.05)`;
  }

  // ---- Software device: flatten as it scrolls in ------------------------------
  const device = $(".device");
  const counter = $("[data-count]");
  let counted = false;
  function onScrollDevice() {
    if (!device) return;
    const r = device.getBoundingClientRect();
    const vh = window.innerHeight;
    const p = clamp((vh - r.top) / (vh * 0.9));
    if (window.innerWidth >= 900) {
      device.style.transform = `perspective(1200px) rotateY(${-14 * (1 - p)}deg) rotateX(${8 * (1 - p)}deg) translateY(${(1 - p) * 40}px)`;
    }
    if (p > 0.5 && !counted) {
      counted = true;
      device.classList.add("is-in");
      if (!counter) return;
      const target = +counter.dataset.count;
      const t0 = performance.now();
      const tick = (t) => {
        const k = clamp((t - t0) / 1400);
        counter.textContent = Math.round(target * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }

  // ---- Hero copy ------------------------------------------------------------
  const hero = $("#hero");
  const heroCopy = $(".hero__copy");
  const cue = $(".scroll-cue");
  let heroP = 0;
  function onScrollHero() {
    heroP = stickyProgress(hero);
    const c = clamp(heroP / 0.45);
    heroCopy.style.opacity = 1 - c;
    heroCopy.style.transform = `translateY(${-c * 80}px) scale(${1 - c * 0.08})`;
    cue.style.opacity = 1 - clamp(heroP / 0.1);
  }

  // ---- Hero film (Higgsfield): fades in under the particles, scroll plays it ----
  const film = $(".hero__film");
  const shade = $(".hero__shade");
  const heroEnd = $(".hero__end");
  const smooth01 = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  if (film) {
    let filmT = 0, filmReady = false;
    // Phones get a lighter, portrait-cropped cut of the film (1.2 MB vs 3.8 MB).
    film.src = window.innerWidth < 700 ? film.dataset.srcSm : film.dataset.src;
    film.preload = "auto";
    const ready = () => { filmReady = film.duration > 0; };
    film.addEventListener("loadedmetadata", ready);
    if (film.readyState >= 1) ready();
    // iOS only decodes frames after a play() from a user gesture: prime it once.
    const prime = () => { film.play().then(() => film.pause()).catch(() => {}); window.removeEventListener("touchstart", prime); };
    window.addEventListener("touchstart", prime, { passive: true });
    const filmLoop = () => {
      const p = heroP;
      const show = reduced ? 1 : smooth01(0.04, 0.3, p);
      film.style.opacity = show;
      shade.style.opacity = show;
      film.style.transform = `scale(${1.04 - 0.04 * show})`;
      const end = reduced ? 0 : smooth01(0.72, 0.9, p);
      heroEnd.style.opacity = end;
      heroEnd.style.transform = `translateY(${(1 - end) * 30}px)`;
      if (filmReady && !reduced) {
        const target = film.duration * 0.999 * smooth01(0.08, 1, p);
        filmT += (target - filmT) * 0.12;
        if (Math.abs(film.currentTime - filmT) > 0.033) film.currentTime = filmT;
      }
      requestAnimationFrame(filmLoop);
    };
    requestAnimationFrame(filmLoop);
  }

  // ---- Scroll loop ----------------------------------------------------------
  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      onScrollUI();
      if (!reduced) {
        onScrollHero(); onScrollStatement(); onScrollZoom();
        onScrollProcess(); onScrollArea(); onScrollDevice();
      } else {
        onScrollDevice();
      }
      ticking = false;
    });
  }
  function onResize() { if (!reduced) sizeProcess(); onScroll(); }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize);
  window.addEventListener("load", onResize);
  onResize();

  // ---- Reveal-on-scroll + intro ------------------------------------------------
  if (hasGsap && !reduced) {
    gsap.registerPlugin(ScrollTrigger);
    gsap.from(".hero__title .line > span", { yPercent: 110, duration: 1.3, ease: "expo.out", stagger: 0.12, delay: 0.15 });
    gsap.to(".hero .reveal", { opacity: 1, y: 0, duration: 1.2, ease: "expo.out", stagger: 0.1, delay: 0.45 });
    // Finale: the slogan sticks while scrolling; each word sweeps from thin and faint to heavy and bright
    const fw = $$(".finale .fw");
    if (fw.length) {
      document.documentElement.classList.add("has-finale-motion");
      gsap.timeline({ scrollTrigger: { trigger: ".finale", start: "top top", end: "bottom bottom", scrub: 0.6 } })
        .fromTo(".finale__title", { scale: 1.12 }, { scale: 1, ease: "none", duration: 1 }, 0)
        .fromTo(fw, { fontWeight: 200, opacity: 0.12, yPercent: 30 },
          { fontWeight: 800, opacity: 1, yPercent: 0, ease: "power2.out", duration: 0.45, stagger: 0.14 }, 0)
        .fromTo(".finale__sub", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.25 }, 0.72);
    }
    // Footer: the slogan wipes in left to right and the turquoise rule draws under it
    if ($(".footer__tag")) {
      gsap.timeline({ scrollTrigger: { trigger: ".footer", start: "top bottom", end: "top 35%", scrub: 0.5 } })
        .fromTo(".footer__tag-text", { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", ease: "none" }, 0)
        .fromTo(".footer__line", { scaleX: 0 }, { scaleX: 1, ease: "none" }, 0.1);
    }
    $$(".panel").forEach((pn) => {
      gsap.fromTo($(".panel__img", pn), { scale: 1.14 }, { scale: 1, ease: "none",
        scrollTrigger: { trigger: pn, start: "top bottom", end: "top top", scrub: true } });
      gsap.from([$(".panel__top", pn), $(".panel__cta", pn)], { opacity: 0, y: 36, duration: 1.1, ease: "expo.out", stagger: 0.12,
        scrollTrigger: { trigger: pn, start: "top 65%" } });
    });
    ScrollTrigger.batch(".reveal:not(.hero .reveal)", {
      start: "top 88%",
      onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1.1, ease: "expo.out", stagger: 0.08, overwrite: true }),
    });
  } else {
    $$(".reveal").forEach((el) => { el.style.opacity = 1; el.style.transform = "none"; });
  }

  // ---- 3D tilt on cards (fine pointers only) ------------------------------------
  if (!reduced && window.matchMedia("(pointer: fine)").matches) {
    $$(".tilt").forEach((card) => {
      card.addEventListener("pointermove", (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transition = "transform .15s ease-out";
        card.style.transform = `perspective(1400px) rotateX(${-y * 4}deg) rotateY(${x * 5}deg) translateZ(0)`;
      });
      card.addEventListener("pointerleave", () => {
        card.style.transition = "transform .8s cubic-bezier(.22,1,.36,1)";
        card.style.transform = "";
      });
    });
  }

  // ---- Brand films: play only while on screen ---------------------------------------
  const reels = $$(".reel video");
  if (reels.length && !reduced && "IntersectionObserver" in window) {
    const vio = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        const v = en.target;
        if (en.isIntersecting) { v.preload = "auto"; v.play().catch(() => {}); }
        else v.pause();
      });
    }, { threshold: 0.35 });
    reels.forEach((v) => vio.observe(v));
  } else {
    reels.forEach((v) => { v.controls = true; });
  }

  // ---- Count-up numbers ([data-countup]) --------------------------------------------
  $$("[data-countup]").forEach((el) => {
    const target = parseFloat(el.dataset.countup);
    const dec = +(el.dataset.decimals || 0);
    if (reduced || !("IntersectionObserver" in window)) { el.textContent = target.toFixed(dec); return; }
    const io = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (t) => {
        const k = clamp((t - t0) / 1800);
        el.textContent = (target * (1 - Math.pow(1 - k, 4))).toFixed(dec);
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, { threshold: 0.6 });
    io.observe(el);
  });

  // ---- Partner buttons preselect form interest ------------------------------------
  $$("[data-interest]").forEach((b) => b.addEventListener("click", () => {
    const r = $(`.seg input[value="${b.dataset.interest}"]`);
    if (r) r.checked = true;
  }));

  // ---- Contact form ------------------------------------------------------------
  const form = $("#contact-form");
  const status = form && $(".form__status", form);
  // The contact form is now the hosted GoHighLevel form; this handler only runs
  // if the site's own <form id="contact-form"> is ever restored.
  if (form && form.tagName === "FORM") form.addEventListener("submit", async (e) => {
    e.preventDefault();
    let ok = true;
    $$("[required]", form).forEach((f) => {
      const bad = !f.value.trim() || (f.type === "email" && !/^\S+@\S+\.\S+$/.test(f.value));
      f.closest(".field").classList.toggle("is-invalid", bad);
      if (bad) ok = false;
    });
    if (!ok) { status.textContent = "Please add your name and a valid email."; return; }
    const data = Object.fromEntries(new FormData(form));
    data.source = "safecopro-website";
    data.page = location.href;
    const btn = $("button[type=submit]", form);
    btn.disabled = true;
    status.textContent = "Sending…";
    let sent = false;
    try {
      const res = await fetch(FORM_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(data),
      });
      sent = res.ok;
    } catch { sent = false; }
    btn.disabled = false;
    if (sent) {
      form.reset();
      status.textContent = "Thanks — we'll be in touch within one business day.";
    } else {
      // CRM unreachable: hand the visitor an email draft so the lead isn't lost.
      const body = `Interest: ${data.interest}\nName: ${data.name}\nPhone: ${data.phone || "-"}\nEmail: ${data.email}\n\n${data.message || ""}`;
      window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Website inquiry — ${data.interest}`)}&body=${encodeURIComponent(body)}`;
      status.innerHTML = `Opening your email app… or email us at <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>.`;
    }
  });

  (() => {
  // =====================================================================
  //  3D HERO — a living particle house
  //  Thousands of glowing particles swirl in from a vortex and assemble a
  //  home. Inside it, colored streams show the systems Safeco installs:
  //  cool air (HVAC), water (SmartWater) and sunlight feeding the solar
  //  attic fan. Mouse pushes particles away; scrolling flies you inside.
  // =====================================================================
  const canvas = $("#scene");
  if (typeof THREE === "undefined") { doc.classList.add("no-webgl"); return; }
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "high-performance" });
  } catch {
    doc.classList.add("no-webgl");
    return;
  }
  const DPR = Math.min(window.devicePixelRatio, 2);
  renderer.setPixelRatio(DPR);
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 120);
  const rand = (a, b) => a + Math.random() * (b - a);
  const isSmall = window.innerWidth < 700;
  const DENSITY = isSmall ? 0.6 : 1; // fewer particles on phones

  // ---------- Shared glowing-point shader ----------
  const pointVert = `
    attribute vec3 aStart;
    attribute vec3 aColor;
    attribute float aSize;
    attribute float aRand;
    uniform float uTime;
    uniform float uAssemble;
    uniform float uPR;
    uniform vec3 uMouse;
    uniform float uMouseOn;
    uniform float uFade;
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      // Each particle starts in a rotating vortex and flies to its spot on the house
      float a = uTime * 0.25 + aRand * 0.6;
      mat2 rot = mat2(cos(a), -sin(a), sin(a), cos(a));
      vec3 s = aStart;
      s.xz = rot * s.xz;
      float t = clamp((uAssemble - aRand * 0.38) / 0.62, 0.0, 1.0);
      t = t * t * (3.0 - 2.0 * t);
      vec3 p = mix(s, position, t);
      // Breathing shimmer
      p += 0.018 * vec3(sin(uTime * 1.7 + aRand * 41.0), cos(uTime * 1.3 + aRand * 23.0), sin(uTime * 1.1 + aRand * 17.0)) * t;
      // Mouse pushes particles aside
      vec2 d = p.xz - uMouse.xz;
      float dist = length(d) + 0.0001;
      float push = (1.0 - smoothstep(0.0, 1.7, dist)) * 0.55 * uMouseOn * t;
      p.xz += d / dist * push;
      p.y += push * 0.35;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = min(aSize * uPR * (64.0 / -mv.z), 22.0 * uPR);
      vColor = aColor;
      vAlpha = uFade * mix(0.55, 1.0, t) * smoothstep(60.0, 8.0, -mv.z) * smoothstep(0.05, 0.9, -mv.z);
    }`;
  const pointFrag = `
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float glow = smoothstep(0.5, 0.0, d);
      glow = pow(glow, 1.6);
      if (glow < 0.01) discard;
      gl_FragColor = vec4(vColor * glow, glow * vAlpha);
    }`;
  const uniforms = {
    uTime: { value: 0 },
    uAssemble: { value: reduced ? 1 : 0 },
    uPR: { value: DPR },
    uMouse: { value: new THREE.Vector3(99, 0, 99) },
    uMouseOn: { value: 0 },
    uFade: { value: 1 },
  };
  const makeMat = () => new THREE.ShaderMaterial({
    uniforms, vertexShader: pointVert, fragmentShader: pointFrag,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });

  // ---------- Build the house out of points ----------
  const pts = [], cols = [], sizes = [];
  const C = (hex) => new THREE.Color(hex);
  const cEdge = C(0xcfefff), cFace = C(0x2a7bff), cRoof = C(0x7a6bff), cGlass = C(0x56e0ff), cWarm = C(0xffc979);
  const push = (x, y, z, col, size) => { pts.push(x, y, z); cols.push(col.r, col.g, col.b); sizes.push(size); };
  const line = (a, b, per, col, size) => {
    const n = Math.max(2, Math.round(a.distanceTo(b) * per * DENSITY));
    for (let i = 0; i <= n; i++) {
      const v = a.clone().lerp(b, i / n);
      push(v.x + rand(-0.01, 0.01), v.y + rand(-0.01, 0.01), v.z + rand(-0.01, 0.01), col, size);
    }
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const W = 2, D = 1.5, H = 2.4, R = 4.0, O = 0.25; // half-width, half-depth, wall height, ridge, overhang

  // Walls: bright edges
  const corners = [V(-W, 0, -D), V(W, 0, -D), V(W, 0, D), V(-W, 0, D)];
  for (let i = 0; i < 4; i++) {
    const a = corners[i], b = corners[(i + 1) % 4];
    line(a, b, 30, cEdge, 1.4);
    line(V(a.x, H, a.z), V(b.x, H, b.z), 30, cEdge, 1.4);
    line(a, V(a.x, H, a.z), 30, cEdge, 1.4);
  }
  // Roof: gables, ridge, eaves
  [-1, 1].forEach((s) => {
    line(V(-W - O, H - 0.15, s * (D + O)), V(-W - O, R, 0), 32, cEdge, 1.5);
    line(V(W + O, H - 0.15, s * (D + O)), V(W + O, R, 0), 32, cEdge, 1.5);
    line(V(-W - O, H - 0.15, s * (D + O)), V(W + O, H - 0.15, s * (D + O)), 32, cEdge, 1.4);
  });
  line(V(-W - O, R, 0), V(W + O, R, 0), 34, cEdge, 1.7);
  // Faces: sparse shimmering fill
  const fill = (n, fn) => { for (let i = 0; i < n * DENSITY; i++) fn(); };
  fill(900, () => { // walls
    const side = Math.floor(Math.random() * 4), y = Math.random() * H;
    if (side < 2) push(rand(-W, W), y, side ? D : -D, cFace, rand(0.6, 1.1));
    else push(side === 2 ? W : -W, y, rand(-D, D), cFace, rand(0.6, 1.1));
  });
  fill(1300, () => { // roof planes
    const s = Math.random() < 0.5 ? -1 : 1, u = Math.random();
    const z = s * (D + O) * (1 - u), y = (H - 0.15) + (R - H + 0.15) * u;
    push(rand(-W - O, W + O), y, z, cRoof.clone().lerp(cEdge, u * 0.3), rand(0.7, 1.2));
  });
  fill(380, () => { // gable triangles
    const s = Math.random() < 0.5 ? -1 : 1, u = Math.random(), zz = rand(-1, 1) * (D + O) * (1 - u);
    push(s * (W + O), (H - 0.15) + (R - H + 0.15) * u, zz, cRoof, rand(0.6, 1));
  });
  // Front windows and door (glowing warm, lived-in)
  const rect = (cx, cy, w, h, z, col) => {
    line(V(cx - w, cy - h, z), V(cx + w, cy - h, z), 40, col, 1.5);
    line(V(cx - w, cy + h, z), V(cx + w, cy + h, z), 40, col, 1.5);
    line(V(cx - w, cy - h, z), V(cx - w, cy + h, z), 40, col, 1.5);
    line(V(cx + w, cy - h, z), V(cx + w, cy + h, z), 40, col, 1.5);
    fill(70, () => push(cx + rand(-w, w), cy + rand(-h, h), z, cWarm, rand(0.5, 0.9)));
  };
  rect(-1.15, 1.45, 0.42, 0.36, D + 0.01, cGlass);
  rect(1.15, 1.45, 0.42, 0.36, D + 0.01, cGlass);
  rect(0, 0.68, 0.3, 0.66, D + 0.01, cWarm);
  // HVAC condenser beside the house
  const cx = 3.25, cz = 0.7, cw = 0.48, ch = 1.0, cd = 0.4;
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sz], i, arr) => {
    const [nx, nz] = arr[(i + 1) % 4];
    line(V(cx + sx * cw, 0, cz + sz * cd), V(cx + nx * cw, 0, cz + nz * cd), 30, cEdge, 1.2);
    line(V(cx + sx * cw, ch, cz + sz * cd), V(cx + nx * cw, ch, cz + nz * cd), 30, cEdge, 1.2);
    line(V(cx + sx * cw, 0, cz + sz * cd), V(cx + sx * cw, ch, cz + sz * cd), 30, cEdge, 1.2);
  });
  // Insulation: a warm glowing blanket across the attic floor
  fill(700, () => push(rand(-W, W), H + rand(0.02, 0.22), rand(-D, D), cWarm.clone().lerp(cEdge, 0.35), rand(0.5, 0.95)));

  const N = pts.length / 3;
  const starts = new Float32Array(N * 3), rands = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    // Vortex: a wide spiral galaxy around the house
    const r = rand(3, 12), ang = Math.random() * Math.PI * 2, arm = r * 0.45;
    starts[i * 3] = Math.cos(ang + arm) * r;
    starts[i * 3 + 1] = 2 + rand(-1.5, 1.5) * (r / 6);
    starts[i * 3 + 2] = Math.sin(ang + arm) * r;
    rands[i] = Math.random();
  }
  const houseGeo = new THREE.BufferGeometry();
  houseGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  houseGeo.setAttribute("aStart", new THREE.BufferAttribute(starts, 3));
  houseGeo.setAttribute("aColor", new THREE.Float32BufferAttribute(cols, 3));
  houseGeo.setAttribute("aSize", new THREE.Float32BufferAttribute(sizes, 1));
  houseGeo.setAttribute("aRand", new THREE.BufferAttribute(rands, 1));
  const world = new THREE.Group();
  scene.add(world);
  world.add(new THREE.Points(houseGeo, makeMat()));

  // ---------- Rippling particle ground ----------
  const groundVert = `
    attribute float aRand;
    uniform float uTime;
    uniform float uAssemble;
    uniform float uPR;
    uniform float uFade;
    varying float vAlpha;
    varying float vH;
    void main() {
      vec3 p = position;
      float r = length(p.xz);
      float wave = sin(r * 1.5 - uTime * 1.6) * 0.09 * exp(-r * 0.09);
      p.y += wave;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = 1.15 * uPR * (40.0 / -mv.z);
      vH = wave * 6.0;
      vAlpha = (1.0 - smoothstep(4.0, 13.0, r)) * smoothstep(0.0, 1.0, uAssemble * 1.4) * 0.85 * uFade;
    }`;
  const groundFrag = `
    varying float vAlpha;
    varying float vH;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float g = smoothstep(0.5, 0.0, d);
      vec3 col = mix(vec3(0.10, 0.35, 0.95), vec3(0.35, 0.85, 1.0), clamp(vH + 0.5, 0.0, 1.0));
      gl_FragColor = vec4(col * g, g * vAlpha);
    }`;
  const GS = isSmall ? 70 : 100, gpos = [];
  for (let i = 0; i < GS; i++) for (let j = 0; j < GS; j++) {
    const x = (i / (GS - 1) - 0.5) * 26, z = (j / (GS - 1) - 0.5) * 26;
    if (Math.abs(x) < W + 0.1 && Math.abs(z) < D + 0.1) continue; // keep the floor clear under the house
    gpos.push(x, 0, z);
  }
  const groundGeo = new THREE.BufferGeometry();
  groundGeo.setAttribute("position", new THREE.Float32BufferAttribute(gpos, 3));
  world.add(new THREE.Points(groundGeo, new THREE.ShaderMaterial({
    uniforms, vertexShader: groundVert, fragmentShader: groundFrag,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })));

  // ---------- Systems: flowing colored streams (updated each frame) ----------
  const flowVert = `
    attribute vec3 aColor;
    attribute float aSize;
    uniform float uPR;
    uniform float uFlow;
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = min(aSize * uPR * (64.0 / -mv.z), 18.0 * uPR);
      vColor = aColor;
      vAlpha = uFlow * smoothstep(0.05, 0.9, -mv.z);
    }`;
  const flowUniforms = { uPR: uniforms.uPR, uFlow: { value: reduced ? 1 : 0 } };
  const flowMat = new THREE.ShaderMaterial({
    uniforms: flowUniforms, vertexShader: flowVert, fragmentShader: pointFrag,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const makeFlow = (count, color, size) => {
    const g = new THREE.BufferGeometry();
    const c = new Float32Array(count * 3), s = new Float32Array(count), seed = new Float32Array(count);
    const col = C(color);
    for (let i = 0; i < count; i++) {
      const tint = col.clone().lerp(C(0xffffff), Math.random() * 0.35);
      c.set([tint.r, tint.g, tint.b], i * 3); s[i] = size * rand(0.7, 1.3); seed[i] = Math.random();
    }
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(c, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(s, 1));
    world.add(new THREE.Points(g, flowMat));
    return { g, seed, count };
  };
  // Cool air: condenser → into the house → circulating through every room
  const airCurve = new THREE.CatmullRomCurve3([
    V(3.25, 0.55, 0.7), V(2.4, 0.8, 0.9), V(1.4, 1.3, 0.8), V(0.2, 1.9, 1.0),
    V(-1.3, 1.6, 0.6), V(-1.5, 0.7, -0.6), V(0.0, 0.5, -1.0), V(1.4, 1.1, -0.7),
    V(0.6, 2.0, -0.2), V(-0.9, 1.1, 0.2), V(1.8, 0.6, 0.3),
  ], true, "catmullrom", 0.5);
  const air = makeFlow(Math.round(700 * DENSITY), 0x4fd8ff, 1.5);
  // Water: from the street main → under the yard → up to the kitchen tap
  const waterCurve = new THREE.CatmullRomCurve3([
    V(-9, 0.05, 3.5), V(-5, 0.05, 2.6), V(-2.6, 0.08, 1.2), V(-1.7, 0.35, 0.6),
    V(-1.6, 1.0, 0.2), V(-1.0, 1.15, -0.5), V(-0.4, 1.0, -0.9),
  ], false, "catmullrom", 0.5);
  const water = makeFlow(Math.round(420 * DENSITY), 0x3af0d0, 1.35);
  // Sun: rays fall onto the solar attic fan on the roof
  const fanPos = V(1.05, 3.25, 0.55);
  const sun = makeFlow(Math.round(260 * DENSITY), 0xffb547, 1.6);
  const sunFrom = [];
  for (let i = 0; i < sun.count; i++) sunFrom.push(V(fanPos.x + rand(2, 7), rand(9, 14), fanPos.z + rand(-3, 3)));
  // The fan itself: a spinning ring of light
  const fan = makeFlow(48, 0xffd27a, 1.7);

  // Far starfield
  const sp = [];
  for (let i = 0; i < 1400 * DENSITY; i++) {
    const r = rand(25, 55), th = Math.random() * Math.PI * 2, ph = rand(-0.2, 1.2);
    sp.push(Math.cos(th) * r * Math.cos(ph), Math.sin(ph) * r + 2, Math.sin(th) * r * Math.cos(ph));
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0x6f8fc0, size: 0.09, transparent: true, opacity: 0.7, depthWrite: false }));
  scene.add(stars);

  // ---------- Sizing & input ----------
  function resize3D() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize3D);
  resize3D();

  const pointer = { x: 0, y: 0, tx: 0, ty: 0, ndc: new THREE.Vector2(), active: false };
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.4);
  const hit = new THREE.Vector3();
  window.addEventListener("pointermove", (e) => {
    pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
    pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    const r = canvas.getBoundingClientRect();
    pointer.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    pointer.active = e.pointerType === "mouse";
  }, { passive: true });

  let visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { threshold: 0 }).observe(hero);

  const tmp = new THREE.Vector3();
  const clock = new THREE.Clock();
  let smoothP = 0, mouseOn = 0;
  const t0 = performance.now();

  function frame() {
    const t = clock.getElapsedTime();
    uniforms.uTime.value = t;
    if (!reduced) {
      const k = clamp((performance.now() - t0 - 500) / 3600);
      const dissolve = smooth01(0.05, 0.34, smoothP);
      uniforms.uAssemble.value = (1 - Math.pow(1 - k, 3)) * (1 - dissolve);
      flowUniforms.uFlow.value = clamp((k - 0.7) / 0.3) * (1 - smooth01(0.02, 0.18, smoothP));
    }
    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;
    smoothP += (heroP - smoothP) * 0.08;

    // Camera: hovers outside, then scroll flies you in through the front window
    const narrow = camera.aspect < 0.9;
    const p = smoothP, e = p * p * (3 - 2 * p);
    const ang = 0.62 - e * 0.62 + pointer.x * 0.14 + Math.sin(t * 0.12) * 0.05;
    const radius = (narrow ? 15.5 : 11.2) - e * 2.5;
    const height = 3.6 + e * 1.5 - pointer.y * 0.35;
    camera.position.set(Math.sin(ang) * radius, height, Math.cos(ang) * radius);
    camera.lookAt(0, 1.3 + (narrow ? 4.4 : 3.9), 0);
    world.rotation.y = (1 - e) * Math.sin(t * 0.1) * 0.12;

    // Mouse repulsion target on a plane through the house
    mouseOn += ((pointer.active ? 1 : 0) - mouseOn) * 0.06;
    uniforms.uMouseOn.value = mouseOn * (1 - e);
    if (pointer.active) {
      ray.setFromCamera(pointer.ndc, camera);
      if (ray.ray.intersectPlane(plane, hit)) uniforms.uMouse.value.copy(hit);
    }

    // Flowing systems
    const ap = air.g.attributes.position.array;
    for (let i = 0; i < air.count; i++) {
      const s = air.seed[i];
      airCurve.getPointAt((s + t * 0.05) % 1, tmp);
      ap[i * 3] = tmp.x + Math.sin(s * 50 + t) * 0.11;
      ap[i * 3 + 1] = tmp.y + Math.cos(s * 37 + t * 1.2) * 0.11;
      ap[i * 3 + 2] = tmp.z + Math.sin(s * 23 + t * 0.8) * 0.11;
    }
    air.g.attributes.position.needsUpdate = true;
    const wp = water.g.attributes.position.array;
    for (let i = 0; i < water.count; i++) {
      const s = water.seed[i];
      waterCurve.getPointAt((s + t * 0.08) % 1, tmp);
      wp[i * 3] = tmp.x + Math.sin(s * 40) * 0.04;
      wp[i * 3 + 1] = tmp.y + Math.cos(s * 31) * 0.04;
      wp[i * 3 + 2] = tmp.z + Math.sin(s * 19) * 0.04;
    }
    water.g.attributes.position.needsUpdate = true;
    const spos = sun.g.attributes.position.array;
    for (let i = 0; i < sun.count; i++) {
      const u = (sun.seed[i] + t * 0.22) % 1;
      tmp.copy(sunFrom[i]).lerp(fanPos, u * u);
      spos[i * 3] = tmp.x; spos[i * 3 + 1] = tmp.y; spos[i * 3 + 2] = tmp.z;
    }
    sun.g.attributes.position.needsUpdate = true;
    const fp = fan.g.attributes.position.array;
    for (let i = 0; i < fan.count; i++) {
      const a = (i / fan.count) * Math.PI * 2 + t * 3.2, r = i % 2 ? 0.32 : 0.18;
      // Ring lies on the roof slope facing the sun
      fp[i * 3] = fanPos.x + Math.cos(a) * r;
      fp[i * 3 + 1] = fanPos.y + Math.sin(a) * r * 0.55 + 0.05;
      fp[i * 3 + 2] = fanPos.z + Math.sin(a) * r * 0.83;
    }
    fan.g.attributes.position.needsUpdate = true;

    uniforms.uFade.value = 1 - smooth01(0.22, 0.5, smoothP);
    stars.material.opacity = 0.7 * uniforms.uFade.value;
    stars.rotation.y = t * 0.008;
    renderer.render(scene, camera);
  }

  if (reduced) {
    frame();
  } else {
    renderer.setAnimationLoop(() => { if (visible) frame(); });
  }
  })();
})();
