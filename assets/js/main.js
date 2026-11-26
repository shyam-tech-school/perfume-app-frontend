(function () {
  "use strict";

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

  const formatINR = (n) => "₹" + n.toLocaleString("en-IN");

  /* ---------- Toast ---------- */
  const toastEl = $("#toast");
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  /* ---------- Products ---------- */
  const bottleSVG = `
    <svg viewBox="0 0 52 96" fill="none" stroke="currentColor" stroke-width="1.6">
      <rect x="18" y="2" width="16" height="12" rx="1.5"/>
      <path d="M22 14v8M30 14v8"/>
      <rect x="2" y="22" width="48" height="72" rx="6"/>
      <path d="M14 58h24"/>
    </svg>`;
  const heartSVG = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>
    </svg>`;

  function renderProducts() {
    const grid = $("#productGrid");
    if (!grid || !window.PRODUCTS) return;

    grid.innerHTML = window.PRODUCTS.map((p) => {
      const discount = p.mrp ? Math.round((1 - p.price / p.mrp) * 100) : 0;
      return `
        <article class="product-card reveal" data-id="${p.id}">
          <div class="ph" style="--ph:${p.color}">
            ${discount ? `<span class="sale-tag">-${discount}%</span>` : ""}
            <button class="wish ${p.wishlisted ? "active" : ""}" aria-label="Add ${p.name} to wishlist" aria-pressed="${p.wishlisted}">
              ${heartSVG}
            </button>
            ${bottleSVG}
          </div>
          <p class="product-brand">${p.brand}</p>
          <h3 class="product-name">${p.name}</h3>
          <p class="product-meta">${p.type} · ${p.size}</p>
          <p class="product-rating"><b>★</b> ${p.rating} (${p.reviews})</p>
          <p class="product-price">${formatINR(p.price)} ${p.mrp ? `<s>${formatINR(p.mrp)}</s>` : ""}</p>
          <a href="#" class="btn btn-outline">View Details</a>
        </article>`;
    }).join("");
  }

  /* ---------- Wishlist ---------- */
  function initWishlist() {
    const counter = $("#wishlistCount");
    const update = () => {
      counter.textContent = $$(".wish.active").length;
      counter.classList.add("bump");
      setTimeout(() => counter.classList.remove("bump"), 250);
    };

    document.addEventListener("click", (e) => {
      const btn = e.target.closest(".wish");
      if (!btn) return;
      const active = btn.classList.toggle("active");
      btn.setAttribute("aria-pressed", active);
      const name = btn.closest(".product-card").querySelector(".product-name").textContent;
      toast(active ? `${name} added to wishlist` : `${name} removed from wishlist`);
      update();
    });

    counter.textContent = $$(".wish.active").length;
  }

  /* ---------- Header: sticky shadow, mobile nav, search ---------- */
  function initHeader() {
    const header = $(".site-header");
    const nav = $("#mainNav");
    const toggle = $("#navToggle");
    const searchBtn = $("#searchToggle");
    const searchBar = $("#searchBar");

    const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 10);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    toggle.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open);
    });

    $$("a", nav).forEach((a) =>
      a.addEventListener("click", () => {
        $$("a", nav).forEach((l) => l.classList.remove("active"));
        a.classList.add("active");
        nav.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      })
    );

    searchBtn.addEventListener("click", () => {
      const open = searchBar.classList.toggle("open");
      if (open) setTimeout(() => $("input", searchBar).focus(), 200);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        searchBar.classList.remove("open");
        nav.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* ---------- Coupon copy ---------- */
  function initCoupons() {
    $$(".coupon").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const code = btn.dataset.code;
        try {
          await navigator.clipboard.writeText(code);
          toast(`Code ${code} copied`);
        } catch {
          toast(`Use code ${code} at checkout`);
        }
        btn.classList.add("copied");
        setTimeout(() => btn.classList.remove("copied"), 1200);
      });
    });
  }

  /* ---------- Scroll reveal ---------- */
  function initReveal() {
    const items = $$(".reveal");
    if (!("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          // stagger siblings inside the same grid
          const idx = [...el.parentElement.children].indexOf(el);
          el.style.transitionDelay = `${Math.min(idx, 5) * 80}ms`;
          el.classList.add("is-visible");
          io.unobserve(el);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    items.forEach((el) => io.observe(el));
  }

  /* ---------- Hero slider ---------- */
  function initHeroSlider() {
    const hero = $("#hero");
    if (!hero) return;
    const slides = $$(".hero-slide", hero);
    const tabs = $$(".hero-progress button", hero);
    const current = $("#heroCurrent");
    const DURATION = 6000;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let index = 0;
    let timer = null;
    let startedAt = 0;
    let remaining = DURATION;

    hero.style.setProperty("--hero-duration", DURATION + "ms");

    // Load the other slide backgrounds once the page has finished loading
    window.addEventListener("load", () => {
      $$(".hero-bg", hero).forEach((img) => (img.loading = "eager"));
    });

    function schedule(ms) {
      clearTimeout(timer);
      remaining = ms;
      startedAt = Date.now();
      if (reduceMotion || hero.classList.contains("paused")) return;
      timer = setTimeout(() => go(index + 1), ms);
    }

    function go(next) {
      index = (next + slides.length) % slides.length;
      slides.forEach((s, i) => {
        const active = i === index;
        s.classList.toggle("is-active", active);
        s.setAttribute("aria-hidden", String(!active));
        $$("a, button", s).forEach((el) => (el.tabIndex = active ? 0 : -1));
      });
      tabs.forEach((t, i) => {
        t.setAttribute("aria-selected", String(i === index));
        t.classList.toggle("done", i < index);
        // restart the progress-bar animation
        const bar = $("i", t);
        bar.style.animation = "none";
        void bar.offsetWidth;
        bar.style.animation = "";
      });
      current.textContent = String(index + 1).padStart(2, "0");
      schedule(DURATION);
    }

    function pause() {
      if (hero.classList.contains("paused")) return;
      clearTimeout(timer);
      remaining -= Date.now() - startedAt;
      hero.classList.add("paused");
    }

    function resume() {
      if (!hero.classList.contains("paused")) return;
      hero.classList.remove("paused");
      schedule(Math.max(remaining, 400));
    }

    tabs.forEach((t, i) => t.addEventListener("click", () => go(i)));

    hero.addEventListener("mouseenter", pause);
    hero.addEventListener("mouseleave", resume);
    hero.addEventListener("focusin", pause);
    hero.addEventListener("focusout", resume);
    document.addEventListener("visibilitychange", () => (document.hidden ? pause() : resume()));

    // Arrow keys while focus is inside the hero
    hero.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") go(index + 1);
      if (e.key === "ArrowLeft") go(index - 1);
    });

    // Touch swipe
    let touchX = null;
    hero.addEventListener("touchstart", (e) => {
      touchX = e.touches[0].clientX;
      pause();
    }, { passive: true });
    hero.addEventListener("touchend", (e) => {
      if (touchX === null) return;
      const dx = e.changedTouches[0].clientX - touchX;
      touchX = null;
      if (Math.abs(dx) > 50) {
        hero.classList.remove("paused");
        go(index + (dx < 0 ? 1 : -1));
      } else {
        resume();
      }
    });

    // "+" buttons on the product cards
    $$(".add-btn", hero).forEach((btn) =>
      btn.addEventListener("click", () => toast(`${btn.dataset.name} added to bag`))
    );

    go(0);
  }

  /* ---------- Init ---------- */
  document.addEventListener("DOMContentLoaded", () => {
    renderProducts();
    initHeader();
    initWishlist();
    initCoupons();
    initReveal();
    initHeroSlider();
  });
})();
