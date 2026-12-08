/*
 * LiveGlobe: a dotted, glowing globe drawn on a 2D canvas.
 * Light beams leave a hub and travel over the globe to each live country,
 * which lights up when its beam lands. Planned countries (Wave 2) show as
 * dashed outlines and can be previewed with dashed beams.
 *
 * Needs d3-array, d3-geo, topojson-client and window.WORLD_110M (all in vendor/).
 *
 *   const globe = new LiveGlobe(canvas, { hub, live, wave2, onHover, onLit, onFocus });
 *   globe.focus(id)        rotate to a country
 *   globe.highlight(id)    glow a country (null to clear)
 *   globe.setPreview(bool) show or hide the Wave 2 beams
 *   globe.replay()         run the rollout again
 */
(function () {
  "use strict";

  const RAD = Math.PI / 180;
  const DEG = 180 / Math.PI;
  const TAU = Math.PI * 2;

  const COLORS = {
    dot: [150, 178, 232],
    live: [74, 222, 128],
    wave: [176, 190, 214],
    beam: [140, 240, 190],
    hub: [120, 170, 255],
  };
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wrap180 = (d) => ((((d + 180) % 360) + 360) % 360) - 180;

  // Unit vector for a lon/lat, in the globe's own axes.
  function vec(lon, lat, r) {
    const cl = Math.cos(lat * RAD);
    return [r * cl * Math.cos(lon * RAD), r * cl * Math.sin(lon * RAD), r * Math.sin(lat * RAD)];
  }

  class LiveGlobe {
    constructor(canvas, opts) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.opts = opts;
      this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      // View: rotation lambda (longitude) and phi (tilt), in degrees.
      this.lambda = -opts.hub.lon + 25;
      this.phi = -opts.hub.lat - 8;
      this.vel = 0; // degrees per ms, from a flick
      this.velPhi = 0;
      this.spin = 0.006; // auto-rotate, degrees per ms
      this.idleUntil = 0;
      this.tween = null;
      this.dragging = false;
      this.hoverId = null;
      this.highlightId = null;
      this.preview = false;
      this.previewMix = 0;

      this.projection = d3.geoOrthographic().clipAngle(90).precision(0.6);
      this.path = d3.geoPath(this.projection, this.ctx);

      this.buildGeography();
      this.buildArcs();
      this.bindPointer();

      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(canvas);
      this.resize();

      this.start = performance.now();
      this.last = this.start;
      this.replay();
      this.frame = this.frame.bind(this);
      requestAnimationFrame(this.frame);
    }

    /* ---------- data ---------- */

    buildGeography() {
      const world = window.WORLD_110M;
      const all = topojson.feature(world, world.objects.countries).features;
      this.land = topojson.merge(world, world.objects.countries.geometries);
      this.borders = topojson.mesh(world, world.objects.countries, (a, b) => a !== b);

      const byId = new Map(all.map((f) => [f.id, f]));
      const make = (c, status, i) => ({
        ...c,
        status,
        index: i,
        feature: byId.get(c.id),
        lit: 0, // 0..1, how lit the country is
        ripple: -1, // time the last ripple started
      });
      this.live = this.opts.live.map((c, i) => make(c, "live", i));
      this.wave = this.opts.wave2.map((c, i) => make(c, "wave2", i));
      this.countries = [...this.live, ...this.wave];
      this.byId = new Map(this.countries.map((c) => [c.id, c]));

      // Sample land dots on an equal-area grid. The land is rasterised once to an
      // equirectangular bitmap so each dot is a pixel lookup, not a polygon test.
      // Each tracked country is painted in its own colour so its dots know whose they are.
      const W = 1440, H = 720;
      const off = document.createElement("canvas");
      off.width = W;
      off.height = H;
      const octx = off.getContext("2d", { willReadFrequently: true });
      const eq = d3.geoEquirectangular().scale(W / TAU).translate([W / 2, H / 2]);
      const opath = d3.geoPath(eq, octx);
      octx.fillStyle = "rgb(255,0,0)";
      octx.beginPath();
      opath(this.land);
      octx.fill();
      this.countries.forEach((c, i) => {
        if (!c.feature) return;
        octx.fillStyle = `rgb(255,${i + 1},0)`;
        octx.beginPath();
        opath(c.feature);
        octx.fill();
      });
      const px = octx.getImageData(0, 0, W, H).data;

      const step = 1.25;
      const dots = [];
      for (let lat = -84; lat <= 84; lat += step) {
        const n = Math.max(1, Math.round((360 * Math.cos(lat * RAD)) / step));
        const offset = (Math.round(lat / step) % 2) * 0.5;
        for (let k = 0; k < n; k++) {
          const lon = -180 + ((k + offset) * 360) / n;
          const x = Math.floor(((lon + 180) / 360) * W) % W;
          const y = Math.floor(((90 - lat) / 180) * H);
          const o = (y * W + x) * 4;
          if (px[o] < 128) continue;
          const g = px[o + 1];
          const owner = g > 0 && g <= this.countries.length ? this.countries[g - 1] : null;
          const v = vec(lon, lat, 1);
          dots.push({ x: v[0], y: v[1], z: v[2], owner });
        }
      }
      this.dots = dots;
    }

    buildArcs() {
      const hub = [this.opts.hub.lon, this.opts.hub.lat];
      const build = (c) => {
        const to = [c.lon, c.lat];
        const dist = d3.geoDistance(hub, to); // radians
        const lift = 0.04 + 0.22 * (dist / Math.PI);
        const interp = d3.geoInterpolate(hub, to);
        const N = Math.max(24, Math.round(dist * 48));
        const pts = [];
        for (let i = 0; i <= N; i++) {
          const t = i / N;
          const [lon, lat] = interp(t);
          pts.push(vec(lon, lat, 1 + lift * Math.sin(Math.PI * t)));
        }
        return { country: c, pts, dist };
      };
      // Australia is the hub's own country: it lights first, with no beam.
      this.liveArcs = this.live.filter((c) => d3.geoDistance(hub, [c.lon, c.lat]) > 0.05).map(build);
      this.waveArcs = this.wave.map(build);
    }

    /* ---------- sequence ---------- */

    replay() {
      const now = performance.now();
      this.seqStart = now;
      this.live.forEach((c) => {
        c.lit = 0;
        c.litAt = null;
      });
      // Rollout schedule: the hub country, then one beam after another.
      this.schedule = [];
      let t = 600;
      this.live.forEach((c) => {
        const arc = this.liveArcs.find((a) => a.country === c);
        const travel = arc ? 900 + arc.dist * 520 : 0;
        this.schedule.push({ country: c, arc, launch: t, land: t + travel, travel });
        t += arc ? (this.reduced ? 0 : Math.max(650, travel * 0.8)) : 500;
      });
      this.loopStart = t + 1400; // after the rollout, beams pulse on a loop
      this.follow = !this.reduced; // the camera rides along with each beam until the user takes over
      // Reduced motion: everything is live on the first frame, with no travel.
      if (this.reduced) this.schedule.forEach((s) => (s.launch = s.land = 0));
    }

    setPreview(on) {
      this.preview = !!on;
    }

    highlight(id) {
      this.highlightId = id;
    }

    lookAt(lon, lat, dur) {
      const toL = -lon;
      const toP = clamp(-lat + 6, -70, 70);
      const fromL = this.lambda, fromP = this.phi;
      const dL = wrap180(toL - fromL);
      const dist = Math.hypot(dL, toP - fromP);
      this.tween = {
        t0: performance.now(),
        dur: this.reduced ? 1 : dur || clamp(500 + dist * 6, 600, 1400),
        fromL, fromP, dL, dP: toP - fromP,
      };
      this.vel = this.velPhi = 0;
      this.idleUntil = performance.now() + (dur || 0) + 3000;
    }

    focus(id, fromUser = true) {
      const c = this.byId.get(id);
      if (!c) return;
      if (fromUser) this.follow = false;
      this.lookAt(c.lon, c.lat);
      this.idleUntil = performance.now() + 5000;
      c.ripple = performance.now();
      this.opts.onFocus && this.opts.onFocus(id);
    }

    /* ---------- input ---------- */

    bindPointer() {
      const cv = this.canvas;
      let lastX = 0, lastY = 0, lastT = 0, moved = 0, downId = null;

      cv.addEventListener("pointerdown", (e) => {
        if (!this.inside(e)) return;
        this.dragging = true;
        this.follow = false;
        this.tween = null;
        moved = 0;
        downId = this.hoverId;
        lastX = e.clientX;
        lastY = e.clientY;
        lastT = e.timeStamp;
        this.vel = this.velPhi = 0;
        cv.setPointerCapture(e.pointerId);
        cv.classList.add("is-dragging");
      });

      cv.addEventListener("pointermove", (e) => {
        if (this.dragging) {
          const dx = e.clientX - lastX, dy = e.clientY - lastY;
          const dt = Math.max(1, e.timeStamp - lastT);
          const k = (DEG / this.R) * 0.9; // degrees per pixel at this size
          this.lambda += dx * k;
          this.phi = clamp(this.phi - dy * k, -70, 70);
          // smooth the flick velocity
          this.vel = this.vel * 0.6 + ((dx * k) / dt) * 0.4;
          this.velPhi = this.velPhi * 0.6 + ((-dy * k) / dt) * 0.4;
          moved += Math.abs(dx) + Math.abs(dy);
          lastX = e.clientX;
          lastY = e.clientY;
          lastT = e.timeStamp;
          this.idleUntil = performance.now() + 2500;
          this.setHover(null);
        } else {
          this.pick(e);
        }
      });

      const end = (e) => {
        if (!this.dragging) return;
        this.dragging = false;
        cv.classList.remove("is-dragging");
        // a stale pointer (held still before release) should not fling
        if (e.timeStamp - lastT > 80) this.vel = this.velPhi = 0;
        this.idleUntil = performance.now() + 2500;
        if (moved < 6) {
          this.pick(e);
          if (this.hoverId && this.hoverId === downId) this.focus(this.hoverId);
        }
      };
      cv.addEventListener("pointerup", end);
      cv.addEventListener("pointercancel", end);
      cv.addEventListener("pointerleave", () => {
        if (!this.dragging) this.setHover(null);
      });

      // Keyboard: arrows turn the globe when it has focus.
      // focus ring for keyboard users only
      cv.addEventListener("pointerdown", () => cv.classList.remove("kb"));
      window.addEventListener("keydown", (e) => { if (e.key === "Tab") cv.classList.add("kb"); });
      cv.addEventListener("keydown", (e) => {
        if (e.key === "Tab") return;
        cv.classList.add("kb");
        const map = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] };
        const m = map[e.key];
        if (!m) return;
        e.preventDefault();
        this.follow = false;
        this.tween = {
          t0: performance.now(), dur: this.reduced ? 1 : 380,
          fromL: this.lambda, fromP: this.phi, dL: m[0], dP: clamp(this.phi + m[1], -70, 70) - this.phi,
        };
        this.idleUntil = performance.now() + 4000;
      });
    }

    inside(e) {
      const r = this.canvas.getBoundingClientRect();
      const x = e.clientX - r.left - this.cx, y = e.clientY - r.top - this.cy;
      return x * x + y * y <= (this.R * 1.08) ** 2;
    }

    pick(e) {
      const r = this.canvas.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      const dx = x - this.cx, dy = y - this.cy;
      this.canvas.style.cursor = dx * dx + dy * dy <= this.R * this.R ? "grab" : "";
      if (dx * dx + dy * dy > this.R * this.R) return this.setHover(null, e);
      const ll = this.projection.invert([x, y]);
      let hit = null;
      if (ll) {
        for (const c of this.countries) {
          if (c.feature && d3.geoContains(c.feature, ll)) { hit = c; break; }
        }
        // Small countries are easy to miss: snap to a nearby city point too.
        if (!hit) {
          let best = 9 / this.R; // radians
          for (const c of this.countries) {
            const d = d3.geoDistance(ll, [c.lon, c.lat]);
            if (d < best) { best = d; hit = c; }
          }
        }
      }
      if (hit) this.canvas.style.cursor = "pointer";
      this.setHover(hit ? hit.id : null, e);
    }

    setHover(id, e) {
      const changed = id !== this.hoverId;
      this.hoverId = id;
      if (this.opts.onHover && (changed || id)) {
        const r = this.canvas.getBoundingClientRect();
        this.opts.onHover(id, e ? { x: e.clientX - r.left, y: e.clientY - r.top } : null);
      }
    }

    /* ---------- layout ---------- */

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      this.w = rect.width;
      this.h = rect.height;
      this.canvas.width = Math.round(rect.width * dpr);
      this.canvas.height = Math.round(rect.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.dpr = dpr;
      // leave room for the beams that arc above the surface
      this.R = Math.min(rect.width, rect.height) * 0.36;
      this.cx = rect.width / 2;
      this.cy = rect.height / 2;
      this.projection.scale(this.R).translate([this.cx, this.cy]);
      this.dotSize = clamp(this.R / 190, 0.9, 2.1);
    }

    // Rotate a globe-axis vector into view space: returns [screenX, screenY, depth, radius].
    project(v, out) {
      const cL = this.cosL, sL = this.sinL, cP = this.cosP, sP = this.sinP;
      const x1 = v[0] * cL - v[1] * sL;
      const y1 = v[0] * sL + v[1] * cL;
      const depth = x1 * cP - v[2] * sP;
      const sy = v[2] * cP + x1 * sP;
      out[0] = this.cx + this.R * y1;
      out[1] = this.cy - this.R * sy;
      out[2] = depth;
      out[3] = Math.hypot(y1, sy);
      return out;
    }

    // Hidden when behind the globe's disc.
    occluded(p) {
      return p[2] < 0 && p[3] < 1;
    }

    /* ---------- frame ---------- */

    frame(now) {
      const dt = Math.min(48, now - this.last);
      this.last = now;
      this.update(now, dt);
      this.draw(now);
      requestAnimationFrame(this.frame);
    }

    update(now, dt) {
      if (this.tween) {
        const tw = this.tween;
        const k = clamp((now - tw.t0) / tw.dur, 0, 1);
        const e = ease(k);
        this.lambda = tw.fromL + tw.dL * e;
        this.phi = tw.fromP + tw.dP * e;
        if (k >= 1) this.tween = null;
      } else if (!this.dragging) {
        // flick inertia, then ease back into the slow auto-spin
        this.lambda += this.vel * dt;
        this.phi = clamp(this.phi + this.velPhi * dt, -70, 70);
        const decay = Math.pow(0.0035, dt / 1000);
        this.vel *= decay;
        this.velPhi *= decay;
        if (!this.reduced && now > this.idleUntil) {
          this.spinMix = Math.min(1, (this.spinMix || 0) + dt / 1200);
          this.lambda += this.spin * dt * this.spinMix;
          // drift the tilt back to a pleasant default
          this.phi += (-22 - this.phi) * Math.min(1, dt / 4000);
        } else {
          this.spinMix = 0;
        }
      }
      this.lambda = wrap180(this.lambda);

      this.cosL = Math.cos(this.lambda * RAD);
      this.sinL = Math.sin(this.lambda * RAD);
      this.cosP = Math.cos(this.phi * RAD);
      this.sinP = Math.sin(this.phi * RAD);
      this.projection.rotate([this.lambda, this.phi]);

      // rollout
      const t = now - this.seqStart;
      for (const s of this.schedule) {
        const c = s.country;
        if (this.follow && s.arc && !s.followed && t >= s.launch) {
          // swing the view toward where this beam is heading, while it travels
          s.followed = true;
          const mid = d3.geoInterpolate([this.opts.hub.lon, this.opts.hub.lat], [c.lon, c.lat])(0.62);
          this.lookAt(mid[0], mid[1], s.travel + 300);
        }
        if (c.litAt == null && t >= s.land) {
          c.litAt = now;
          c.ripple = now;
          this.opts.onLit && this.opts.onLit(c.id);
        }
        if (c.litAt != null) c.lit = this.reduced ? 1 : Math.min(1, (now - c.litAt) / 700);
      }

      const target = this.preview ? 1 : 0;
      this.previewMix += (target - this.previewMix) * Math.min(1, dt / 220);
    }

    draw(now) {
      const ctx = this.ctx, R = this.R, cx = this.cx, cy = this.cy;
      ctx.clearRect(0, 0, this.w, this.h);

      // outer glow
      let g = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.45);
      g.addColorStop(0, "rgba(70,130,255,0.32)");
      g.addColorStop(0.35, "rgba(50,100,230,0.12)");
      g.addColorStop(1, "rgba(40,80,200,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.45, 0, TAU);
      ctx.fill();

      // ocean body, lit from the upper left
      g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
      g.addColorStop(0, "#14233f");
      g.addColorStop(0.7, "#0a1426");
      g.addColorStop(1, "#070d1a");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.fill();

      // graticule
      ctx.beginPath();
      this.path(d3.geoGraticule10());
      ctx.strokeStyle = "rgba(120,160,255,0.06)";
      ctx.lineWidth = 0.6;
      ctx.stroke();

      this.drawDots(now);
      this.drawCountries(now);

      // rim light
      g = ctx.createRadialGradient(cx, cy, R * 0.82, cx, cy, R * 1.02);
      g.addColorStop(0, "rgba(90,150,255,0)");
      g.addColorStop(0.85, "rgba(90,150,255,0.22)");
      g.addColorStop(1, "rgba(150,195,255,0.75)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.02, 0, TAU);
      ctx.fill();

      this.drawArcs(now);
      this.drawMarkers(now);
      this.drawLabels(now);
    }

    drawDots(now) {
      const ctx = this.ctx, p = [0, 0, 0, 0], v = [0, 0, 0];
      const s = this.dotSize;
      // three passes by brightness band keep fillStyle changes low
      const bands = [[], [], []];
      const lit = [], white = [];
      for (const d of this.dots) {
        v[0] = d.x; v[1] = d.y; v[2] = d.z;
        this.project(v, p);
        if (p[2] <= 0.02) continue;
        if (d.owner && d.owner.status === "live" && d.owner.lit > 0) {
          lit.push(p[0], p[1], p[2], d.owner.lit, d.owner.id === this.hoverId || d.owner.id === this.highlightId ? 1 : 0);
          continue;
        }
        if (d.owner && d.owner.status === "wave2" && this.previewMix > 0.02) {
          // previewed Wave 2 dots light up white, as live ones light up green
          white.push(p[0], p[1], p[2], d.owner.id === this.hoverId || d.owner.id === this.highlightId ? 1 : 0);
          continue;
        }
        const b = p[2] > 0.55 ? 2 : p[2] > 0.25 ? 1 : 0;
        bands[b].push(p[0], p[1]);
      }
      const alphas = [0.32, 0.6, 0.9];
      for (let b = 0; b < 3; b++) {
        ctx.fillStyle = rgba(COLORS.dot, alphas[b]);
        const a = bands[b];
        for (let i = 0; i < a.length; i += 2) ctx.fillRect(a[i] - s / 2, a[i + 1] - s / 2, s, s);
      }
      for (let i = 0; i < lit.length; i += 5) {
        const a = (0.35 + 0.65 * lit[i + 2]) * lit[i + 3];
        ctx.fillStyle = rgba(lit[i + 4] ? [190, 255, 215] : COLORS.live, a);
        const ss = s * 1.25;
        ctx.fillRect(lit[i] - ss / 2, lit[i + 1] - ss / 2, ss, ss);
      }
      for (let i = 0; i < white.length; i += 4) {
        const a = (0.4 + 0.6 * white[i + 2]) * this.previewMix;
        ctx.fillStyle = `rgba(255,255,255,${white[i + 3] ? a : a * 0.92})`;
        const ss = s * 1.3;
        ctx.fillRect(white[i] - ss / 2, white[i + 1] - ss / 2, ss, ss);
      }
    }

    drawCountries(now) {
      const ctx = this.ctx;
      ctx.save();
      ctx.lineJoin = "round";
      for (const c of this.countries) {
        if (!c.feature) continue;
        const hot = c.id === this.hoverId || c.id === this.highlightId;
        if (c.status === "live") {
          if (c.lit <= 0) continue;
          ctx.beginPath();
          this.path(c.feature);
          ctx.fillStyle = rgba(COLORS.live, (hot ? 0.34 : 0.16) * c.lit);
          ctx.fill();
          ctx.shadowColor = rgba(COLORS.live, 0.9);
          ctx.shadowBlur = hot ? 16 : 8;
          ctx.strokeStyle = rgba(COLORS.live, (hot ? 1 : 0.75) * c.lit);
          ctx.lineWidth = hot ? 1.8 : 1.1;
          ctx.stroke();
          ctx.shadowBlur = 0;
        } else {
          const breathe = 0.5 + 0.5 * Math.sin(now / 900 + c.index);
          const pm = this.previewMix;
          ctx.beginPath();
          this.path(c.feature);
          // Preview on: a white fill, solid white edge and soft white glow, as prominent as the live green.
          // Preview off: a quiet dashed outline.
          ctx.fillStyle = `rgba(255,255,255,${(hot ? 0.3 : 0.16) * pm + (hot ? 0.22 : 0.05) * (1 - pm)})`;
          ctx.fill();
          if (pm < 0.5) ctx.setLineDash([3, 3]);
          ctx.shadowColor = "rgba(255,255,255,0.9)";
          ctx.shadowBlur = (hot ? 16 : 8) * pm;
          const off = hot ? 0.95 : 0.35 + 0.25 * breathe;
          const on = hot ? 1 : 0.8;
          ctx.strokeStyle = `rgba(255,255,255,${off + (on - off) * pm})`;
          ctx.lineWidth = hot ? 1.8 : 0.9 + 0.3 * pm;
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.setLineDash([]);
        }
      }
      ctx.restore();
    }

    // Draw a polyline of projected points, skipping the parts behind the globe.
    strokeArc(pts, from, to, style, width, dash) {
      const ctx = this.ctx, p = [0, 0, 0, 0];
      ctx.beginPath();
      let pen = false;
      const n = pts.length - 1;
      const i0 = Math.max(0, Math.floor(from * n)), i1 = Math.min(n, Math.ceil(to * n));
      for (let i = i0; i <= i1; i++) {
        this.project(pts[i], p);
        if (this.occluded(p)) { pen = false; continue; }
        if (!pen) { ctx.moveTo(p[0], p[1]); pen = true; } else ctx.lineTo(p[0], p[1]);
      }
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      if (dash) ctx.setLineDash(dash);
      ctx.stroke();
      if (dash) ctx.setLineDash([]);
    }

    // A travelling light: a tapered trail behind a bright head at position t (0..1).
    beam(pts, t, len, color, width) {
      const ctx = this.ctx, p = [0, 0, 0, 0], q = [0, 0, 0, 0];
      const n = pts.length - 1;
      const head = t * n, tail = Math.max(0, (t - len) * n);
      const SEG = 14;
      ctx.lineCap = "round";
      for (let k = 0; k < SEG; k++) {
        const a = tail + ((head - tail) * k) / SEG;
        const b = tail + ((head - tail) * (k + 1)) / SEG;
        this.lerpPoint(pts, a, p);
        this.lerpPoint(pts, b, q);
        if (this.occluded(p) || this.occluded(q)) continue;
        const f = (k + 1) / SEG;
        ctx.strokeStyle = rgba(color, f * f * 0.95);
        ctx.lineWidth = width * (0.35 + 0.65 * f);
        ctx.beginPath();
        ctx.moveTo(p[0], p[1]);
        ctx.lineTo(q[0], q[1]);
        ctx.stroke();
      }
      this.lerpPoint(pts, head, p);
      if (!this.occluded(p)) {
        const r = width * 3.2;
        const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r);
        g.addColorStop(0, "rgba(255,255,255,0.95)");
        g.addColorStop(0.35, rgba(color, 0.7));
        g.addColorStop(1, rgba(color, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p[0], p[1], r, 0, TAU);
        ctx.fill();
      }
    }

    lerpPoint(pts, f, out) {
      const i = Math.min(pts.length - 2, Math.floor(f));
      const u = f - i;
      const a = pts[i], b = pts[i + 1];
      const v = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
      return this.project(v, out);
    }

    drawArcs(now) {
      const ctx = this.ctx;
      const t = now - this.seqStart;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const w = clamp(this.R / 120, 1.4, 3);

      // Wave 2 preview: dashed, quiet arcs with a slow marching light
      if (this.previewMix > 0.01) {
        for (const a of this.waveArcs) {
          const hot = a.country.id === this.hoverId || a.country.id === this.highlightId;
          this.strokeArc(a.pts, 0, 1, rgba(COLORS.wave, (hot ? 0.7 : 0.28) * this.previewMix), 1, [2, 5]);
          if (!this.reduced) {
            const ph = ((now / (2600 + a.dist * 900) + a.country.index * 0.13) % 1);
            this.beam(a.pts, ph, 0.12, [190, 205, 235], w * 0.6 * this.previewMix);
          }
        }
      }

      for (const s of this.schedule) {
        if (!s.arc) continue;
        const a = s.arc;
        const hot = a.country.id === this.hoverId || a.country.id === this.highlightId;
        // drawn trail: the arc grows as the first beam travels out
        const grow = this.reduced ? 1 : clamp((t - s.launch) / s.travel, 0, 1);
        if (grow <= 0) continue;
        this.strokeArc(a.pts, 0, ease(grow), rgba(COLORS.live, hot ? 0.75 : 0.3), hot ? 1.6 : 1);
        if (this.reduced) continue;
        if (grow < 1) {
          this.beam(a.pts, ease(grow), 0.22, COLORS.beam, w * 1.2);
        } else if (t > this.loopStart) {
          // repeating light pulses once the rollout is done
          const period = 2400 + a.dist * 700;
          const ph = ((t - this.loopStart) / period + a.country.index * 0.21) % 1.35;
          if (ph <= 1) {
            this.beam(a.pts, ease(ph), 0.2, COLORS.beam, w);
            if (ph > 0.97 && now - a.country.ripple > 900) a.country.ripple = now;
          }
        }
      }
      ctx.restore();
    }

    drawMarkers(now) {
      const ctx = this.ctx, p = [0, 0, 0, 0];
      const hubV = vec(this.opts.hub.lon, this.opts.hub.lat, 1);
      const rs = clamp(this.R / 70, 3, 6);

      for (const c of this.countries) {
        this.project(vec(c.lon, c.lat, 1), p);
        if (p[2] <= 0) continue;
        const depthA = clamp(p[2] * 2.2, 0, 1);
        const hot = c.id === this.hoverId || c.id === this.highlightId;
        if (c.status === "live") {
          if (c.lit <= 0) continue;
          // ripple on arrival
          const age = now - c.ripple;
          if (c.ripple > 0 && age < 1400) {
            const k = age / 1400;
            ctx.strokeStyle = rgba(COLORS.live, (1 - k) * 0.9 * depthA);
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(p[0], p[1], rs + k * rs * 5, 0, TAU);
            ctx.stroke();
          }
          ctx.fillStyle = rgba([220, 255, 232], depthA * c.lit);
          ctx.shadowColor = rgba(COLORS.live, 1);
          ctx.shadowBlur = hot ? 14 : 8;
          ctx.beginPath();
          ctx.arc(p[0], p[1], hot ? rs * 0.75 : rs * 0.55, 0, TAU);
          ctx.fill();
          ctx.shadowBlur = 0;
        } else {
          const a = (0.35 + 0.65 * this.previewMix) * depthA;
          ctx.strokeStyle = rgba(hot ? [255, 255, 255] : COLORS.wave, hot ? 1 : a);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(p[0], p[1], hot ? rs * 0.8 : rs * 0.5, 0, TAU);
          ctx.stroke();
          const age = now - c.ripple;
          if (c.ripple > 0 && age < 1400) {
            const k = age / 1400;
            ctx.strokeStyle = rgba([235, 242, 255], (1 - k) * 0.8 * depthA);
            ctx.beginPath();
            ctx.arc(p[0], p[1], rs + k * rs * 5, 0, TAU);
            ctx.stroke();
          }
        }
      }

      // the hub: WiseTech Global, Sydney
      this.project(hubV, p);
      if (p[2] > 0) {
        const depthA = clamp(p[2] * 2.2, 0, 1);
        const pulse = (now % 2200) / 2200;
        ctx.strokeStyle = rgba(COLORS.hub, (1 - pulse) * 0.8 * depthA);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p[0], p[1], rs + pulse * rs * 3.5, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = rgba([235, 244, 255], depthA);
        ctx.shadowColor = rgba(COLORS.hub, 1);
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(p[0], p[1], rs * 0.8, 0, TAU);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }

    drawLabels(now) {
      const ctx = this.ctx, p = [0, 0, 0, 0];
      const fs = clamp(this.R / 22, 10, 13);
      ctx.font = `500 ${fs}px "DM Sans", "Helvetica Neue", Arial, sans-serif`;
      ctx.textBaseline = "middle";
      const label = (text, x, y, alpha, color, bg) => {
        const w = ctx.measureText(text).width + 12, h = fs + 8;
        const lx = x + 8, ly = y - h - 4;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = bg;
        ctx.strokeStyle = rgba(color, 0.55);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(lx, ly, w, h, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = rgba(color, 1);
        ctx.fillText(text, lx + 6, ly + h / 2 + 0.5);
        ctx.globalAlpha = 1;
      };

      for (const c of this.countries) {
        const hot = c.id === this.hoverId || c.id === this.highlightId;
        const show = c.status === "live" ? c.lit > 0 : hot;
        if (!show) continue;
        this.project(vec(c.lon, c.lat, 1), p);
        if (p[2] < 0.25) continue;
        const a = clamp((p[2] - 0.25) * 3, 0, 1) * (c.status === "live" ? c.lit : 1);
        if (c.status === "live") label(c.name, p[0], p[1], a * (hot ? 1 : 0.9), hot ? [220, 255, 232] : COLORS.live, "rgba(6,20,14,0.72)");
        else label(`${c.name} · Wave 2`, p[0], p[1], a, [225, 232, 245], "rgba(10,16,30,0.8)");
      }

      const hubV = vec(this.opts.hub.lon, this.opts.hub.lat, 1);
      this.project(hubV, p);
      if (p[2] > 0.25) {
        const a = clamp((p[2] - 0.25) * 3, 0, 1);
        const text = this.opts.hub.label;
        const w = ctx.measureText(text).width + 12, h = fs + 8;
        const lx = p[0] - w - 10, ly = p[1] + 6;
        ctx.globalAlpha = a;
        ctx.fillStyle = "rgba(8,16,36,0.82)";
        ctx.strokeStyle = rgba(COLORS.hub, 0.6);
        ctx.beginPath();
        ctx.roundRect(lx, ly, w, h, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#dce8ff";
        ctx.fillText(text, lx + 6, ly + h / 2 + 0.5);
        ctx.globalAlpha = 1;
      }
    }
  }

  window.LiveGlobe = LiveGlobe;
})();
