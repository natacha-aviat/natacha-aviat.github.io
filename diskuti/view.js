const body = document.body;
const shade = document.querySelector(".shade");

function show(view) {
  body.dataset.view = view;
  body.classList.remove("nav-open");
  shade.hidden = true;
}

document.querySelectorAll("[data-show]").forEach((el) => {
  el.addEventListener("click", () => {
    document.querySelectorAll(".thread:not(.offer)").forEach((thread) => {
      thread.classList.toggle("is-current", thread === el);
    });
    show(el.dataset.show);
  });
});

document.querySelector("[data-open]").addEventListener("click", () => {
  body.classList.add("nav-open");
  shade.hidden = false;
});

shade.addEventListener("click", () => {
  body.classList.remove("nav-open");
  shade.hidden = true;
});

document.querySelector(".composer").addEventListener("submit", (event) => {
  event.preventDefault();
});
