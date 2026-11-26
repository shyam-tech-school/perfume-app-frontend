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

  /* ---------- Hero frame tilt ---------- */
  function initTilt() {
    const frame = $("#heroFrame");
    if (!frame || window.matchMedia("(hover: none)").matches) return;
    frame.addEventListener("mousemove", (e) => {
      const r = frame.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      frame.style.transform = `perspective(900px) rotateY(${x * 6}deg) rotateX(${-y * 6}deg)`;
    });
    frame.addEventListener("mouseleave", () => (frame.style.transform = ""));
  }

  /* ---------- Play Atmosphere (soft ambient drone via Web Audio) ---------- */
  function initAtmosphere() {
    const btn = $("#playBtn");
    let ctx, master;

    function start() {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 900;
      filter.connect(master);

      // warm chord: A2, E3, A3, C#4
      [110, 164.81, 220, 277.18].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = i % 2 ? "sine" : "triangle";
        osc.frequency.value = freq;
        osc.detune.value = (i - 1.5) * 4;
        g.gain.value = 0.06;
        // slow swell per voice
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.08 + i * 0.03;
        lfoGain.gain.value = 0.03;
        lfo.connect(lfoGain).connect(g.gain);
        osc.connect(g).connect(filter);
        osc.start();
        lfo.start();
      });

      master.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 2);
    }

    function stop() {
      if (!master) return;
      const m = master;
      m.gain.cancelScheduledValues(ctx.currentTime);
      m.gain.setValueAtTime(m.gain.value, ctx.currentTime);
      m.gain.linearRampToValueAtTime(0, ctx.currentTime + 1);
      setTimeout(() => m.disconnect(), 1100);
      master = null;
    }

    btn.addEventListener("click", () => {
      const playing = btn.getAttribute("aria-pressed") === "true";
      btn.setAttribute("aria-pressed", String(!playing));
      $(".play-label", btn).textContent = playing ? "Play Atmosphere" : "Pause Atmosphere";
      try {
        playing ? stop() : start();
      } catch {
        /* audio unsupported — UI state only */
      }
    });
  }

  /* ---------- Init ---------- */
  document.addEventListener("DOMContentLoaded", () => {
    renderProducts();
    initHeader();
    initWishlist();
    initCoupons();
    initReveal();
    initTilt();
    initAtmosphere();
  });
})();
