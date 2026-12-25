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
  const darkSections = $$(".hero, .panel--dark, .results, .owner, .section--dark, .footer");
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

  // ---- Hero film (Higgsfield): fills the hero, scroll plays it ----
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
      const show = 1; // film is the hero from the first frame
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

})();
