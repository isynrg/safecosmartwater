(() => {
  "use strict";
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Events land in dataLayer only, so the site's tracking script can pick them up.
  const track = (event, extra = {}) => (window.dataLayer = window.dataLayer || []).push({ event, page_path: location.pathname, ...extra });

  // ---- Reveals, hero video, sticky button ----
  const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); seen.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
  $$(".rise").forEach((el) => seen.observe(el));
  const vid = $("#pour");
  if (calm) { vid.removeAttribute("autoplay"); vid.pause(); }
  else new IntersectionObserver(([e]) => e.isIntersecting ? vid.play().catch(() => {}) : vid.pause()).observe(vid);
  // Phone button shows once the hero buttons are gone, and hides while the form is on screen.
  const vis = { hero: true, form: false };
  const sticky = () => $("#mcta").classList.toggle("on", !vis.hero && !vis.form);
  new IntersectionObserver(([e]) => { vis.hero = e.isIntersecting; sticky(); }).observe($(".hero .ctas"));
  new IntersectionObserver(([e]) => { vis.form = e.isIntersecting; sticky(); }).observe($("#form"));
  document.addEventListener("click", (e) => { const a = e.target.closest("[data-cta]"); if (a) track("screening_cta_click", { placement: a.dataset.cta }); });

  // ---- ZIP lookup: published hardness, by supplier ----
  const NT = { who: "the North Texas Municipal Water District", lo: 96, hi: 200, gpg: "5.6 to 11.7", year: "2025", note: "That’s the range at its Wylie plant, which treats water for much of Collin County and nearby cities.", src: ["Frisco 2025 water quality report", "https://www.friscotexas.gov/DocumentCenter/View/27593/Annual-Water-Quality-Report-PDF"] };
  const DAL = { who: "Dallas Water Utilities", lo: 120, hi: 155, gpg: "7.0 to 9.1", year: "2023", src: ["City of Dallas memo, December 2023", "https://dallascityhall.com/departments/waterutilities/DCH%20Documents/Resources%20Files/2023-12-01_QAC%20Committee%20Memo_Fluoridation%20Follow%20Up.pdf"] };
  const FW = { who: "the City of Fort Worth", lo: 108, hi: 150, gpg: "6 to 9", year: "2025", src: ["Fort Worth water quality report", "https://fortworthtexas.gov/tapwater"] };
  const GP = { who: "the City of Grand Prairie", lo: 170, hi: 170, gpg: "9.9", year: "2025", src: ["Grand Prairie 2025 report", "https://www.gptx.org/files/sharedassets/public/v/1/departments/public-health-amp-environmental-quality/documents/water-quality-report-2025.pdf"] };
  const BY_CITY = { Dallas: DAL, Irving: DAL, "Fort Worth": FW, Southlake: FW, "Grand Prairie": GP };
  ["Allen", "Farmersville", "Forney", "Frisco", "Garland", "McKinney", "Mesquite", "Plano", "Princeton", "Prosper", "Richardson", "Rockwall", "Royse City", "Wylie"].forEach((c) => { BY_CITY[c] = NT; });
  const cityOf = (zip) => Object.keys(window.SW_ZIPS || {}).find((c) => window.SW_ZIPS[c].split(" ").includes(zip));
  const level = (n) => n <= 60 ? "soft" : n <= 120 ? "moderately hard" : n <= 180 ? "hard" : "very hard";
  const ewg = (zip) => `https://www.ewg.org/tapwater/search-results.php?zip5=${zip}&searchtype=zip`;
  const link = (text, href) => { const a = document.createElement("a"); a.textContent = text; a.href = href; a.target = "_blank"; a.rel = "noopener"; return a; };

  $("#zipForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const zip = $("#zip").value.trim(), msg = $("#zipMsg"), box = $("#result");
    if (!/^\d{5}$/.test(zip)) { msg.textContent = "Enter a 5-digit ZIP code."; box.hidden = true; $("#zip").focus(); return; }
    const city = cityOf(zip), d = BY_CITY[city];
    if (!city) {
      msg.textContent = "";
      msg.append("That ZIP is outside our Dallas–Fort Worth area. You can still see your utility’s results at ", link("EWG’s tap water database", ewg(zip)), ".");
      box.hidden = true; track("zip_lookup", { result: "outside_area" }); return;
    }
    msg.textContent = "";
    $("#rScale").hidden = !d; $("#rMore").textContent = ""; $("#rSrc").textContent = "";
    if (d) {
      const a = level(d.lo), b = level(d.hi);
      $("#rLead").textContent = `${city} tap water comes from ${d.who}. It’s ${a === b ? a : `${a} to ${b}`}.`;
      $("#rScale").style.setProperty("--a", d.lo / 2.5 + "%"); $("#rScale").style.setProperty("--w", (d.hi - d.lo) / 2.5 + "%");
      const n = $("#rNum"); n.textContent = `${d.lo === d.hi ? d.lo : `${d.lo} to ${d.hi}`} ppm`;
      const s = document.createElement("small"); s.textContent = `Hardness, ${d.gpg} grains per gallon`; n.append(s);
      $("#rMore").textContent = `${d.note ? d.note + " " : ""}Hard water isn’t a health problem. It’s what leaves scale on fixtures, spots on glass and buildup in your water heater.`;
      $("#rSrc").append("Source: ", link(d.src[0], d.src[1]), `, ${d.year} data. Hardness levels follow USGS. Some ZIP codes cross city lines, so your water bill has the final word on your supplier. `, link("See other results for your utility at EWG", ewg(zip)), ".");
    } else {
      $("#rLead").textContent = `We don’t have a published hardness number for ${city} yet.`;
      $("#rMore").textContent = "The DFW suppliers we’ve checked report between 96 and 200 ppm, which is moderately hard to very hard. A screening gives you the number for your own tap.";
      $("#rSrc").append(link("See your utility’s other results at EWG", ewg(zip)), ".");
    }
    box.hidden = false; box.classList.remove("go"); void box.offsetWidth; box.classList.add("go"); box.focus({ preventScroll: true });
    box.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "nearest" });
    $("#fzip").value = zip;
    track("zip_lookup", { result: d ? "found" : "no_figure", city });
  });

  // ---- Three-step form. Step 3 is the existing HighLevel form. ----
  const FORM = "https://api.leadconnectorhq.com/widget/form/da2Q0yKs9AAlMrzjDoMs", ID = "inline-da2Q0yKs9AAlMrzjDoMs";
  let step = 1, started = false;
  const begin = () => { if (!started) { started = true; track("screening_form_start"); } };
  $("#qualify").addEventListener("input", begin);
  $("#qualify").addEventListener("submit", (e) => { e.preventDefault(); next(); });
  const loadForm = () => {
    if ($("#ghl iframe")) return;
    const u = new URL(FORM); // keep ad tags (UTMs, gclid, fbclid) from the page address
    new URLSearchParams(location.search).forEach((v, k) => { if (/^(utm_\w+|gclid|gbraid|wbraid|fbclid|msclkid)$/.test(k)) u.searchParams.set(k, v.slice(0, 200)); });
    u.searchParams.set("postal_code", $("#fzip").value.trim());
    const f = document.createElement("iframe");
    f.src = u; f.id = ID; f.title = "SmartWater water screening contact form";
    Object.assign(f.dataset, { layout: "{'id':'INLINE'}", formName: "SmartWater Water Screening", height: "640", layoutIframeId: ID, formId: "da2Q0yKs9AAlMrzjDoMs" });
    $("#ghl").append(f);
    const s = document.createElement("script"); s.src = "https://link.msgsndr.com/js/form_embed.js"; s.async = true; document.body.append(s);
  };
  const show = (n) => {
    step = n;
    $$(".form .step").forEach((el) => { el.hidden = +el.dataset.step !== n; });
    $("#stepText").textContent = `Step ${n} of 3`; $("#stepBar").style.width = n * 33.34 + "%";
    if (n === 3) loadForm();
    const t = n === 3 ? $("#s3h") : $(`.step[data-step="${n}"] input`); t.focus({ preventScroll: true });
    if ($("#form").getBoundingClientRect().top < 0) $("#form").scrollIntoView({ behavior: calm ? "auto" : "smooth" });
    track("screening_form_step", { step: n });
  };
  const next = () => {
    begin();
    if (step === 1) {
      const ok = /^\d{5}$/.test($("#fzip").value.trim());
      $("#fzipErr").textContent = ok ? "" : "Enter a 5-digit ZIP code so we know where to come.";
      $("#fzip").setAttribute("aria-invalid", String(!ok));
      if (!ok) return $("#fzip").focus();
    }
    show(step + 1);
  };
  $$("[data-next]").forEach((b) => b.addEventListener("click", next));
  $$("[data-back]").forEach((b) => b.addEventListener("click", () => show(step - 1)));

  // ---- System: light the part being described ----
  const part = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    $$(".stage").forEach((s) => s.classList.toggle("on", s === e.target)); $("#rig").dataset.on = e.target.dataset.s;
  }), { rootMargin: "-49% 0px -49% 0px" });
  $$(".stage").forEach((s) => part.observe(s)); $(".stage").classList.add("on");
})();
