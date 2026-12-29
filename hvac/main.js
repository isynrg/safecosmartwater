(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  document.documentElement.classList.add("js");
  $("#yr").textContent = new Date().getFullYear();

  // Reveal on scroll
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } });
  }, { rootMargin: "0px 0px -8% 0px" });
  $$(".reveal").forEach((el) => io.observe(el));

  // System types (Carrier Comfort Series)
  const SYSTEMS = [
    { title: "Straight cool (electric)", text: "A central air conditioner paired with an electric air handler. The simple, reliable choice for homes that mainly need cooling.", points: ["Central air conditioning", "Electric air handler", "1.5 to 5 tons"] },
    { title: "Heat pump", text: "One system that cools in summer and heats in winter by moving heat instead of burning fuel. Efficient year-round comfort for North Texas.", points: ["Cooling and heating in one system", "No gas line needed", "1.5 to 5 tons"] },
    { title: "Gas furnace", text: "An air conditioner paired with a gas furnace for strong, steady heat on the coldest nights and full cooling all summer.", points: ["Air conditioner plus gas furnace", "Powerful winter heat", "1.5 to 5 tons"] },
  ];
  const panel = $("#sysPanel");
  const tabs = $$(".tab");
  const show = (i) => {
    const s = SYSTEMS[i];
    panel.innerHTML = `<h3>${s.title}</h3><p>${s.text}</p><ul>${s.points.map((p) => `<li>${p}</li>`).join("")}</ul>`;
    tabs.forEach((t, j) => { t.classList.toggle("is-on", j === i); t.setAttribute("aria-selected", j === i); });
  };
  tabs.forEach((t, i) => t.addEventListener("click", () => show(i)));
  show(0);

  // Nav, progress rail, mobile CTA
  const nav = $("#nav"), mcta = $("#mcta"), fill = $("#railFill"), label = $("#railLabel");
  const chapters = $$("[data-chapter]");
  const onScroll = () => {
    const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
    nav.classList.toggle("is-solid", y > 40);
    mcta.classList.toggle("is-on", y > innerHeight * 0.8 && y < h - 400);
    fill.style.height = `${Math.min(100, (y / h) * 100)}%`;
    let cur = chapters[0];
    chapters.forEach((c) => { if (c.getBoundingClientRect().top < innerHeight * 0.5) cur = c; });
    label.textContent = cur.dataset.chapter;
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Booking: switch between the GoHighLevel Repair and Maintenance calendars
  const picks = $$(".pick");
  const frame = document.querySelector(".book__embed iframe");
  picks.forEach((b) => b.addEventListener("click", () => {
    if (!frame || b.classList.contains("is-on")) return;
    picks.forEach((x) => { const on = x === b; x.classList.toggle("is-on", on); x.setAttribute("aria-pressed", on); });
    frame.id = b.dataset.cal + "_hvac";
    frame.title = b.dataset.label;
    frame.src = "https://api.leadconnectorhq.com/widget/booking/" + b.dataset.cal;
  }));
})();
