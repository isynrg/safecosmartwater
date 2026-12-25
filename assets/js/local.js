// Mobile menu toggle for inner pages
(() => {
  const nav = document.getElementById("nav");
  const t = nav && nav.querySelector(".nav__toggle");
  if (!t) return;
  t.addEventListener("click", () => t.setAttribute("aria-expanded", nav.classList.toggle("is-open")));
})();
