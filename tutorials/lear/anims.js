/* LEAR concept animations (canvas, logical size 1280 x 720) and a figure viewer.
   Each factory returns a controller whose methods are the cues used by scenes.js. */
"use strict";
const A = {};
const LC = ["#60a5fa", "#f472b6", "#fbbf24", "#4ade80", "#a78bfa", "#fb923c", "#2dd4bf", "#f87171", "#c084fc", "#facc15", "#38bdf8", "#e879f9"];

function box(c, x, y, w, h_, title, col) {
  rrect(c, x, y, w, h_, 16, "#12203b", col || PAL.line, 2);
  if (title) txt(c, title, x + 18, y + 34, { size: 19, weight: 700, color: col && col !== PAL.line ? col : PAL.muted });
}
const vis = (v) => clamp(v, 0, 1);

/* a fixed random "chromatin trace": n loci in 2-D, scaled to fit a box */
function makeTrace(seed, n, cx, cy, scale) {
  const r = rng(seed), P = [];
  let x = 0, y = 0;
  for (let i = 0; i < n; i++) { x += gauss(r) * 0.9 - x * 0.12; y += gauss(r) * 0.9 - y * 0.12; P.push([x, y]); }
  const mx = P.reduce((a, p) => a + p[0], 0) / n, my = P.reduce((a, p) => a + p[1], 0) / n;
  return P.map((p) => [cx + (p[0] - mx) * scale, cy + (p[1] - my) * scale]);
}
function drawTrace(c, P, o = {}) {
  c.save(); c.globalAlpha = o.alpha == null ? 1 : o.alpha;
  c.beginPath(); P.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.strokeStyle = o.line || "rgba(147,164,195,.55)"; c.lineWidth = o.lw || 3; c.setLineDash(o.dash || []); c.stroke(); c.setLineDash([]);
  P.forEach((p, i) => circ(c, p[0], p[1], o.r || 9, o.hollow ? null : LC[i % LC.length], o.hollow ? LC[i % LC.length] : null, 2.5));
  c.restore();
}

/* ================================================================ 1. the problem */
A.problem = (stage) => {
  const S = { s: new Tween(0) };
  const n = 12, T0 = makeTrace(8, n, 340, 380, 62);
  const r = rng(9), E = T0.map(() => [gauss(r) * 26, gauss(r) * 26]);
  const minis = [11, 12, 13, 14, 15, 16].map((sd, k) => makeTrace(sd, n, 790 + (k % 3) * 160, 260 + Math.floor(k / 3) * 190, 19));
  const cv = new Canvas(stage, (c, t) => {
    const st = S.s.step(0.016, 4), a = (k) => vis(st - k + 0.5);
    txt(c, "Chromatin tracing: where is each locus, in each cell?", 640, 56, { size: 30, weight: 700, align: "center" });
    box(c, 60, 100, 560, 580, "ONE TRACE (one allele in one cell)", PAL.teal);
    const wob = (i) => [Math.sin(t * 1.3 + i) * 2, Math.cos(t * 1.1 + i * 2) * 2];
    const Tm = T0.map((p, i) => [p[0] + wob(i)[0], p[1] + wob(i)[1]]);
    const M = Tm.map((p, i) => [p[0] + E[i][0] * a(1), p[1] + E[i][1] * a(1)]);
    drawTrace(c, Tm, { alpha: 1 - 0.65 * a(1), hollow: a(1) > 0.5 });
    if (a(1) > 0) {
      c.save(); c.globalAlpha = a(1);
      Tm.forEach((p, i) => { line(c, p[0], p[1], M[i][0], M[i][1], "rgba(248,113,113,.8)", 2, [4, 4]); circ(c, M[i][0], M[i][1], 26, null, "rgba(248,113,113,.25)", 1.5); });
      M.forEach((p, i) => circ(c, p[0], p[1], 8, LC[i % LC.length]));
      c.restore();
      txt(c, "○ true position   ● measured   - - error", 340, 640, { size: 18, align: "center", color: PAL.muted, alpha: a(1) });
    } else txt(c, "loci 1, 2, 3 … along the genome, joined in order", 340, 640, { size: 18, align: "center", color: PAL.muted });
    // scale bar
    c.globalAlpha = a(3); line(c, 500, 160, 500 + 62, 160, PAL.text, 4); txt(c, "≈100 nm", 531, 190, { size: 16, align: "center", color: PAL.text }); c.globalAlpha = 1;
    // right: many traces
    c.globalAlpha = a(2);
    box(c, 660, 100, 560, 580, "MANY TRACES, SAME LOCI", PAL.blue);
    minis.forEach((P, k) => { const rr = rng(40 + k); drawTrace(c, P.map((p) => [p[0] + gauss(rr) * 8, p[1] + gauss(rr) * 8]), { r: 5, lw: 2 }); });
    txt(c, "hundreds to thousands of traces:\nthe statistics are where LEAR finds the error", 940, 600, { size: 19, align: "center", weight: 600 });
    c.globalAlpha = 1;
  });
  return { instant: false, step(k) { S.s.set(k, this.instant); return this; }, destroy() { cv.destroy(); } };
};

/* ================================================================ 2. the idea */
A.idea = (stage) => {
  const S = { s: new Tween(0), fix: new Tween(0) };
  const parts = [[200, 210], [150, 420], [330, 560], [470, 470], [480, 250]];
  const aT = [330, 360];
  const cv = new Canvas(stage, (c, t) => {
    const st = S.s.step(0.016, 4), fx = S.fix.step(0.016, 2.5), a = (k) => vis(st - k + 0.5);
    txt(c, "The error of one locus shows up in all of its distances", 640, 56, { size: 30, weight: 700, align: "center" });
    box(c, 40, 90, 600, 600, "LOCUS a AND ITS NEIGHBOURS j", PAL.teal);
    const e = [Math.sin(t * 1.7) * 55 * a(1), Math.cos(t * 1.3) * 40 * a(1)];
    const ax = aT[0] + e[0] * (1 - fx), ay = aT[1] + e[1] * (1 - fx);
    parts.forEach((p, i) => { line(c, ax, ay, p[0], p[1], "rgba(96,165,250,.8)", 3); circ(c, p[0], p[1], 14, LC[i]); txt(c, "j" + (i + 1), p[0] + (p[0] > 330 ? 26 : -26), p[1] + 6, { size: 16, align: "center", color: PAL.muted }); });
    if (a(1) > 0) circ(c, aT[0], aT[1], 15, null, "rgba(255,255,255,.6)", 2);
    circ(c, ax, ay, 16, PAL.red);
    txt(c, "a", ax, ay + 6, { size: 18, weight: 800, align: "center", color: "#1b1b1f" });
    if (a(1) > 0) txt(c, a(4) > 0 ? "correction pulls a back toward its true place" : "a's error moves every line at once", 340, 650, { size: 19, align: "center", color: a(4) > 0 ? PAL.green : PAL.red, alpha: a(1) });
    // right: variance bars
    c.globalAlpha = a(2);
    box(c, 670, 90, 570, 600, "VARIANCE OF EACH DISTANCE, OVER TRACES", PAL.blue);
    const base = 600, tv = [90, 150, 210, 170, 120], sj = 60, sa = 90 * (1 - fx);
    tv.forEach((v, i) => {
      const x = 730 + i * 100, w = 56;
      rrect(c, x, base - v, w, v, 4, "#475569"); rrect(c, x, base - v - sj, w, sj, 4, "#60a5fa");
      if (sa > 1) rrect(c, x, base - v - sj - sa, w, sa, 4, PAL.red);
      txt(c, "j" + (i + 1), x + w / 2, base + 28, { size: 17, align: "center", color: PAL.muted });
      if (a(3) > 0) { c.globalAlpha = a(3) * a(2); line(c, x - 6, base - v - sj, x + w + 6, base - v - sj, PAL.green, 3, [6, 4]); c.globalAlpha = a(2); }
    });
    txt(c, "■ true structure", 720, 150, { size: 17, color: "#94a3b8" });
    txt(c, "■ error of j", 900, 150, { size: 17, color: "#60a5fa" });
    txt(c, "■ error of a (the same in every bar)", 720, 180, { size: 17, color: PAL.red });
    if (a(3) > 0) txt(c, "- - target: measured variance minus a's error", 720, 210, { size: 17, color: PAL.green, alpha: a(3) });
    c.globalAlpha = 1;
  });
  return { instant: false, step(k) { S.s.set(k, this.instant); S.fix.set(k >= 4 ? 1 : 0, this.instant); return this; }, destroy() { cv.destroy(); } };
};

/* ================================================================ 3. the search */
A.search = (stage) => {
  const r = rng(21), N = 60;
  const err = Array.from({ length: N }, () => gauss(r));
  const goal = err.map((e) => -0.62 * e + gauss(r) * 0.18);
  const S = { mode: "none", s: new Tween(0) };
  let d = new Array(N).fill(0), loss = [], acc = 0, last = -1;
  const L = () => d.reduce((a, v, i) => a + (v - goal[i]) ** 2, 0) / N;
  const reset = () => { d = new Array(N).fill(0); loss = [L()]; acc = 0; };
  reset();
  const cv = new Canvas(stage, (c, t, dt) => {
    const st = S.s.step(0.016, 4), a = (k) => vis(st - k + 0.5);
    acc += dt;
    if (S.mode === "greedy" && acc > 0.02) {
      acc = 0;
      for (let k = 0; k < 3; k++) { const i = Math.floor(r() * N), h = (r() < 0.5 ? 1 : -1) * 0.06; const old = (d[i] - goal[i]) ** 2; if ((d[i] + h - goal[i]) ** 2 < old) { d[i] += h; last = i; } }
      loss.push(L()); if (loss.length > 400) loss.shift();
    }
    if (S.mode === "sign" && acc > 0.12) {
      acc = 0; d = d.map((v, i) => v + Math.sign(goal[i] - v) * 0.06 * (Math.abs(goal[i] - v) > 0.03 ? 1 : 0.3)); loss.push(L()); if (loss.length > 400) loss.shift();
    }
    txt(c, S.mode === "sign" ? "Sign descent: every correction moves a small step at once" : S.mode === "greedy" ? "Original search: one random trace at a time" : "Finding the corrections", 640, 56, { size: 30, weight: 700, align: "center" });
    box(c, 40, 90, 720, 600, "EACH DOT IS ONE TRACE", PAL.teal);
    const X = (e) => 400 + clamp(e, -2.6, 2.6) * 120, Y = (v) => 390 - clamp(v, -1.6, 1.6) * 160;
    line(c, 80, 390, 720, 390, PAL.line, 2); line(c, 400, 130, 400, 650, PAL.line, 2);
    txt(c, "true error of locus a →", 710, 420, { size: 16, align: "right", color: PAL.muted });
    txt(c, "correction found ↑", 410, 140, { size: 16, color: PAL.muted });
    c.globalAlpha = a(1) * 0.8; line(c, X(-2.6), Y(1.61), X(2.6), Y(-1.61), PAL.green, 2, [6, 5]); txt(c, "perfect would be: correction = − error", X(0.35), Y(-1.2) + 40, { size: 15, color: PAL.green }); c.globalAlpha = 1;
    err.forEach((e, i) => circ(c, X(e), Y(d[i]), i === last && S.mode === "greedy" ? 8 : 5.5, i === last && S.mode === "greedy" ? PAL.amber : PAL.blue));
    box(c, 790, 90, 450, 600, "HOW FAR FROM THE TARGETS", PAL.amber);
    const lx = 830, ly = 600, lw = 370, lh = 420, m = loss[0] || 1;
    line(c, lx, ly, lx + lw, ly, PAL.line, 2); line(c, lx, ly, lx, ly - lh, PAL.line, 2);
    c.beginPath(); loss.forEach((v, i) => { const x = lx + (i / 400) * lw, y = ly - (v / m) * lh * 0.95; i ? c.lineTo(x, y) : c.moveTo(x, y); });
    c.strokeStyle = PAL.amber; c.lineWidth = 3; c.stroke();
    txt(c, "steps →", lx + lw, ly + 30, { size: 16, align: "right", color: PAL.muted });
    txt(c, "mismatch", lx - 6, ly - lh - 10, { size: 16, color: PAL.muted });
  });
  return { instant: false, step(k) { S.s.set(k, this.instant); return this; }, mode(m) { S.mode = m; reset(); return this; }, destroy() { cv.destroy(); } };
};

/* ================================================================ 4. per-localization uncertainty */
A.perloc = (stage) => {
  const S = { s: new Tween(0), fix: new Tween(0) };
  const spots = [[220, 300, 18, 0.9], [400, 470, 40, 0.55], [600, 280, 70, 0.3], [800, 460, 28, 0.75], [1000, 300, 95, 0.2]];
  const r = rng(77), off = spots.map((s) => [gauss(r) * s[2] * 0.8, gauss(r) * s[2] * 0.8]);
  const cv = new Canvas(stage, (c, t) => {
    const st = S.s.step(0.016, 4), fx = S.fix.step(0.016, 2), a = (k) => vis(st - k + 0.5);
    txt(c, "Every localization has its own uncertainty", 640, 56, { size: 30, weight: 700, align: "center" });
    spots.forEach(([x, y, sg, br], i) => {
      const g = c.createRadialGradient(x, y, 0, x, y, 40); g.addColorStop(0, `rgba(255,255,255,${br})`); g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g; c.beginPath(); c.arc(x, y, 40, 0, 7); c.fill();
      if (a(1) > 0) { c.globalAlpha = a(1); circ(c, x, y, sg, null, "rgba(251,191,36,.8)", 2); txt(c, `σ = ${Math.round(sg * 1.6)} nm`, x, y + sg + 26, { size: 16, align: "center", color: PAL.amber }); c.globalAlpha = 1; }
      txt(c, br > 0.6 ? "bright spot" : br > 0.4 ? "medium" : "dim spot", x, y - 52, { size: 16, align: "center", color: PAL.muted });
      if (a(2) > 0) {
        const mx = x + off[i][0], my = y + off[i][1];
        const cx = lerp(mx, x + off[i][0] * 0.35, fx), cy = lerp(my, y + off[i][1] * 0.35, fx);
        c.globalAlpha = a(2); circ(c, mx, my, 6, PAL.red); if (fx > 0.05) { arrow(c, mx, my, cx, cy, PAL.green, 2.5); circ(c, cx, cy, 6, PAL.green); } c.globalAlpha = 1;
      }
    });
    if (a(2) > 0) txt(c, "● measured   ● corrected   moves scale with each spot's own σ", 640, 640, { size: 19, align: "center", color: PAL.muted, alpha: a(2) });
    if (a(1) > 0 && a(2) <= 0) txt(c, "the fitter reports a precision for each spot, or LEAR computes it from photons", 640, 640, { size: 19, align: "center", color: PAL.muted, alpha: a(1) });
  });
  return { instant: false, step(k) { S.s.set(k, this.instant); S.fix.set(k >= 3 ? 1 : 0, this.instant); return this; }, destroy() { cv.destroy(); } };
};

/* ================================================================ 5. spread of distances: LEAR versus posterior mean */
A.spread = (stage) => {
  const S = { s: new Tween(0) };
  const pdf = (x, s) => Math.exp(-0.5 * (x / s) ** 2) / s;  // sy scales the peak to ~300 px
  const cv = new Canvas(stage, (c) => {
    const st = S.s.step(0.016, 4), a = (k) => vis(st - k + 0.5);
    txt(c, "Bayes, LEAR, and the two combined", 640, 56, { size: 30, weight: 700, align: "center" });
    box(c, 60, 90, 1160, 600, "DISTRIBUTION OF ONE LOCUS-TO-LOCUS DISTANCE OVER TRACES", PAL.teal);
    const x0 = 640, y0 = 640, sx = 2.0, sy = 34000;
    line(c, 120, y0, 1160, y0, PAL.line, 2);
    const curve = (s, col, lw, alpha) => {
      c.save(); c.globalAlpha = alpha; c.beginPath();
      for (let px = 130; px <= 1150; px += 4) { const v = (px - x0) / sx; const y = y0 - pdf(v, s) * sy; px === 130 ? c.moveTo(px, y) : c.lineTo(px, y); }
      c.strokeStyle = col; c.lineWidth = lw; c.stroke(); c.restore();
    };
    curve(120, "#e8edf6", 4, 1);
    curve(150, PAL.grey, 3, a(1));
    curve(121, PAL.red, 3, a(2));
    curve(103, PAL.green, 3, a(3) * (1 - 0.6 * a(4)));
    curve(119, PAL.orange || "#e07a5f", 3.5, a(4));
    txt(c, "— truth", 160, 160, { size: 19, color: "#e8edf6" });
    txt(c, "— raw: too wide (error added)", 160, 192, { size: 19, color: "#94a3b8", alpha: a(1) });
    txt(c, "— LEAR: spread matches the truth → contact maps", 160, 224, { size: 19, color: PAL.red, alpha: a(2) });
    txt(c, "— Gaussian EB: each position closest, but too narrow", 160, 256, { size: 19, color: PAL.green, alpha: a(3) });
    txt(c, "— calibrated EB / hybrid: Bayes direction, LEAR spread", 160, 288, { size: 19, color: PAL.orange || "#e07a5f", alpha: a(4) });
    c.globalAlpha = a(5);
    rrect(c, 800, 140, 400, 130, 12, "#0e2a2a", PAL.teal);
    txt(c, "distances and contact maps → hybrid\n(or sign, the default)\nbest single positions, uncertainties,\nfilling gaps → gebm", 818, 172, { size: 16, color: PAL.teal, weight: 600 });
    c.globalAlpha = 1;
  });
  return { instant: false, step(k) { S.s.set(k, this.instant); return this; }, destroy() { cv.destroy(); } };
};

/* ================================================================ figure viewer */
class Fig {
  /* shows a PNG figure on a light card; hl([x, y, w, h] as fractions, label) outlines part of it */
  constructor(stage, src, title) {
    this.el = h("div", { class: "fig" });
    this.el.append(h("div", { class: "fig-title" }, title || ""));
    this.wrap = h("div", { class: "fig-wrap" });
    this.img = h("img", { src, alt: title || "" });
    this.box = h("div", { class: "fig-hl" });
    this.lab = h("div", { class: "fig-lab" });
    this.wrap.append(this.img, this.box, this.lab);
    this.el.append(this.wrap);
    stage.append(this.el);
    this.instant = false;
  }
  hl(r, label) {
    if (!r) { this.box.classList.remove("show"); this.lab.classList.remove("show"); return this; }
    Object.assign(this.box.style, { left: r[0] * 100 + "%", top: r[1] * 100 + "%", width: r[2] * 100 + "%", height: r[3] * 100 + "%" });
    this.box.classList.add("show");
    if (label) { this.lab.textContent = label; Object.assign(this.lab.style, { left: r[0] * 100 + "%", top: Math.min(92, (r[1] + r[3]) * 100 + 1) + "%" }); this.lab.classList.add("show"); }
    else this.lab.classList.remove("show");
    return this;
  }
  destroy() { }
}

/* terminal with a scripted session: steps are [command, [output lines]] */
class Session {
  constructor(stage, steps) { this.t = new Term(stage); this.steps = steps; this.done = 0; this.instant = false; this.q = Promise.resolve(); }
  to(n) {
    if (this.instant) {            // jumping into the scene: write everything at once, in order
      while (this.done < n && this.done < this.steps.length) {
        const [cmd, out] = this.steps[this.done++];
        if (cmd != null) this.t.line('<span class="p">$</span> ' + cmd.replace(/&/g, "&amp;").replace(/</g, "&lt;"));
        (out || []).forEach((l) => this.t.line(l.html || l, l.cls || ""));
      }
      return this;
    }
    const run = async () => {
      this.t.instant = false;
      while (this.done < n && this.done < this.steps.length) {
        const [cmd, out] = this.steps[this.done++];
        if (cmd != null) await this.t.type(cmd, 26);
        await this.t.print(out || [], 120);
      }
    };
    this.q = this.q.then(run);
    return this;
  }
  destroy() { this.t.destroy(); }
}
