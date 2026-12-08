(function () {
  "use strict";

  // Countries, by ISO 3166 numeric id (as in world-atlas), with the city each beam lands on.
  const HUB = { lon: 151.21, lat: -33.87, label: "WiseTech Global · Sydney" };
  const LIVE = [
    { id: "036", name: "Australia", code: "AU", lon: 149.13, lat: -35.28 },
    { id: "554", name: "New Zealand", code: "NZ", lon: 174.76, lat: -36.85 },
    { id: "826", name: "United Kingdom", code: "GB", lon: -0.13, lat: 51.51 },
    { id: "246", name: "Finland", code: "FI", lon: 24.94, lat: 60.17 },
    { id: "710", name: "South Africa", code: "ZA", lon: 28.05, lat: -26.2 },
  ];
  const WAVE2 = [
    { id: "040", name: "Austria", code: "AT", lon: 16.37, lat: 48.21 },
    { id: "208", name: "Denmark", code: "DK", lon: 12.57, lat: 55.68 },
    { id: "276", name: "Germany", code: "DE", lon: 13.4, lat: 52.52 },
    { id: "372", name: "Ireland", code: "IE", lon: -6.26, lat: 53.35 },
    { id: "376", name: "Israel", code: "IL", lon: 34.78, lat: 32.09 },
    { id: "528", name: "Netherlands", code: "NL", lon: 4.9, lat: 52.37 },
    { id: "616", name: "Poland", code: "PL", lon: 21.01, lat: 52.23 },
    { id: "620", name: "Portugal", code: "PT", lon: -9.14, lat: 38.72 },
    { id: "784", name: "United Arab Emirates", code: "AE", lon: 55.27, lat: 25.2 },
  ];

  const $ = (s) => document.querySelector(s);
  const liveList = $("#liveList"), waveList = $("#waveList"), tip = $("#tip");
  const chips = new Map();

  const tick = '<svg class="tk" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>';
  function chip(c, status, list) {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.dataset.id = c.id;
    b.title = c.name;
    b.innerHTML = `<span class="code" aria-hidden="true">${c.code}</span>${status === "live" ? tick : ""}<span class="sr">${c.name} (${status === "live" ? "pending" : "Wave 2"})</span>`;
    b.addEventListener("pointerenter", () => globe.highlight(c.id));
    b.addEventListener("pointerleave", () => globe.highlight(null));
    b.addEventListener("focus", () => globe.highlight(c.id));
    b.addEventListener("blur", () => globe.highlight(null));
    b.addEventListener("click", () => globe.focus(c.id));
    li.appendChild(b);
    list.appendChild(li);
    chips.set(c.id, b);
  }

  let litCount = 0;
  const tally = () => ($("#liveTally").textContent = `${litCount} / ${LIVE.length}`);

  const globe = new LiveGlobe($("#globe"), {
    hub: HUB,
    live: LIVE,
    wave2: WAVE2,
    onLit(id) {
      const b = chips.get(id);
      if (!b || b.classList.contains("is-live")) return;
      b.classList.add("is-live");
      b.querySelector(".sr").textContent = `${b.title} (live)`;
      litCount++;
      tally();
    },
    onFocus(id) {
      chips.forEach((b, k) => b.classList.toggle("is-focus", k === id));
    },
    onHover(id, pos) {
      chips.forEach((b, k) => b.classList.toggle("is-hover", k === id));
      if (!id || !pos) { tip.hidden = true; return; }
      const c = LIVE.find((x) => x.id === id) || WAVE2.find((x) => x.id === id);
      const live = LIVE.includes(c);
      tip.innerHTML = `<b>${c.name} <span class="cc">${c.code}</span></b><span class="${live ? "ok" : "next"}">${live ? "Live on Dynamics 365" : "Wave 2 · planned"}</span>`;
      tip.hidden = false;
      tip.style.transform = `translate(${pos.x + 14}px, ${pos.y + 14}px)`;
    },
  });

  LIVE.forEach((c) => chip(c, "live", liveList));
  WAVE2.forEach((c) => chip(c, "wave2", waveList));
  tally();

  $("#preview").addEventListener("change", (e) => globe.setPreview(e.target.checked));
  $("#replay").addEventListener("click", () => {
    litCount = 0;
    chips.forEach((b) => {
      b.classList.remove("is-live", "is-focus");
      if (b.querySelector(".tk")) b.querySelector(".sr").textContent = `${b.title} (pending)`;
    });
    tally();
    globe.replay();
    globe.focus("036", false);
  });

  /* ---------- sparkles on the horizon ---------- */
  const sc = $("#sparkles"), sctx = sc.getContext("2d");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let stars = [];
  function sizeSparkles() {
    const r = sc.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    sc.width = r.width * dpr;
    sc.height = r.height * dpr;
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round((r.width * r.height) / 2600);
    stars = Array.from({ length: n }, () => {
      // denser toward the bottom, like a horizon glow
      const y = r.height * (1 - Math.pow(Math.random(), 1.8) * 0.75);
      return { x: Math.random() * r.width, y, s: Math.random() * 1.3 + 0.3, p: Math.random() * Math.PI * 2, f: 0.6 + Math.random() * 1.6 };
    });
  }
  new ResizeObserver(sizeSparkles).observe(sc);
  function twinkle(t) {
    const r = sc.getBoundingClientRect();
    sctx.clearRect(0, 0, r.width, r.height);
    for (const s of stars) {
      const a = reduced ? 0.5 : 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(s.p + (t / 1000) * s.f));
      sctx.fillStyle = `rgba(150,190,255,${a * 0.7})`;
      sctx.fillRect(s.x, s.y, s.s, s.s);
    }
    requestAnimationFrame(twinkle);
  }
  requestAnimationFrame(twinkle);
})();
