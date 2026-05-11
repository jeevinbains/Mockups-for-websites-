const header = document.querySelector("[data-header]");
const navToggle = document.querySelector(".nav-toggle");
const navLinks = document.querySelector(".nav-links");

if (header) {
  const updateHeader = () => {
    header.classList.toggle("is-scrolled", window.scrollY > 12);
  };

  updateHeader();
  window.addEventListener("scroll", updateHeader, { passive: true });
}

if (navToggle && navLinks) {
  navToggle.addEventListener("click", () => {
    const isOpen = navLinks.classList.toggle("is-open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
  });

  navLinks.addEventListener("click", (event) => {
    if (event.target instanceof HTMLAnchorElement) {
      navLinks.classList.remove("is-open");
      navToggle.setAttribute("aria-expanded", "false");
    }
  });
}

const revealItems = document.querySelectorAll(".reveal");

if ("IntersectionObserver" in window) {
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { rootMargin: "0px 0px -10% 0px", threshold: 0.12 },
  );

  revealItems.forEach((item) => revealObserver.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add("is-visible"));
}

const testimonials = [
  {
    quote:
      "I cannot recommend ImmersaCare enough. I wake up with a clear head, feel energetic, and no longer need a 4 p.m. nap.",
    name: "Bob",
    meta: "Male, 64",
  },
  {
    quote:
      "Barinder helped guide me through her process, assess my symptoms, and develop a lifestyle protocol that transformed my health.",
    name: "Sundeep",
    meta: "Female, 45",
  },
  {
    quote:
      "The comprehensive testing and reporting I received is unparalleled. I love the holistic approach to taking back my health.",
    name: "Susan",
    meta: "Female, 59",
  },
  {
    quote:
      "The Preferred Plan has been positive and motivating. In three months, I experienced better sleep, lost weight, and reduced brain fog.",
    name: "DK",
    meta: "Female, 49",
  },
];

const testimonialCard = document.querySelector("[data-testimonial-card]");
const quoteElement = document.querySelector("[data-quote]");
const nameElement = document.querySelector("[data-name]");
const metaElement = document.querySelector("[data-meta]");
const sliderButtons = document.querySelectorAll("[data-direction]");
let activeTestimonial = 0;

const renderTestimonial = () => {
  const testimonial = testimonials[activeTestimonial];

  if (!testimonialCard || !quoteElement || !nameElement || !metaElement) {
    return;
  }

  testimonialCard.animate(
    [
      { opacity: 0.7, transform: "translateY(8px)" },
      { opacity: 1, transform: "translateY(0)" },
    ],
    { duration: 220, easing: "ease-out" },
  );

  quoteElement.textContent = testimonial.quote;
  nameElement.textContent = testimonial.name;
  metaElement.textContent = testimonial.meta;
};

sliderButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const direction = button.getAttribute("data-direction");
    activeTestimonial =
      direction === "next"
        ? (activeTestimonial + 1) % testimonials.length
        : (activeTestimonial - 1 + testimonials.length) % testimonials.length;

    renderTestimonial();
  });
});
