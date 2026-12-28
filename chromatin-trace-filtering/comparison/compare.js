/* Draws the comparison page from data.json (written by build_data.py). No libraries. */
(function () {
  "use strict";
  var SRC = document.currentScript.dataset.src;
  var M = ["lear", "aligner", "quality", "joint"];
  var NAME = { raw: "No filter", lear: "LEAR filter", aligner: "Aligner", quality: "Quality score", joint: "Joint filter", perfect: "Perfect filter" };
  var ABOUT = {
    lear: ["Compares each spot with its nearest neighbors along the DNA and drops it if the jumps are too long.", "Bohrer & Larson 2025", "10.1371/journal.pcbi.1013796"],
    aligner: ["Threads one path through the spots of a trace and leaves out those that do not fit a polymer.", "Ren lab, Jia et al. 2023", "10.1038/s41587-022-01568-9"],
    quality: ["Scores how far a spot is from its neighbors and from the middle of the trace, compared with all other spots.", "Zhuang lab, Su et al. 2020", "10.1016/j.cell.2020.07.032"],
    joint: ["Our combination of the first two. It learns the usual distances from the data and gives each spot a probability of being right.", "This project", null]
  };
  var SOURCE = {
    bintu: ["Bintu et al. 2018", "10.1126/science.aau1783"],
    "4DNFIDNY8W7L": ["Hafner et al. 2023", "10.1016/j.molcel.2023.04.008"], "4DNFI5OF5LWK": ["Jay et al. 2026", "10.1016/j.immuni.2026.08.001"],
    "4DNFI7PBQK6G": ["Wang lab, Yale (4DN portal)", null], "4DNFI6FI9J53": ["Boettiger lab, Stanford (4DN portal)", null],
    "4DNFI5Y2PIJM": ["Huang et al. 2021", "10.1038/s41588-021-00863-6"], "4DNFIECI3KJQ": ["Hung et al. 2024", "10.1038/s41588-023-01641-2"],
    "4DNFI7XAFWPA": ["Murphy & Boettiger 2024", "10.1038/s41588-024-01661-6"], "Mateo": ["Mateo et al. 2019", "10.1038/s41586-019-1035-4"]
  };
  var KIND = { mix: "All three together", scatter: "Scattered spots", near: "Small shifts (300 to 700 nm)", run: "Runs of 2 to 4 shifted neighbors" };
  var MODE = { usual: "Each filter's usual setting", equal: "Same strictness: 5% of good spots removed" };
  var METRIC = {
    map: { label: "Error left in the distance map", unit: "%", raw: true, title: "How much of the error is still in the distance map?", text: "The gray ring is the distance map error with no filter. The colored dot is what is left after filtering, so a dot near zero is good and a long line means the filter helped." },
    contact: { label: "Error left in the contact map", unit: " pts", raw: true, title: "How much of the error is still in the contact map?", text: "Average change in contact frequency, in percentage points. The gray ring is no filter and the colored dot is after filtering. Closer to zero is better." },
    found: { label: "Planted errors removed", unit: "%", title: "How many of the planted errors were removed?", text: "Share of the planted bad spots that each filter took out. Farther right is better, but check the good spots lost as well." },
    lost: { label: "Good spots lost", unit: "%", title: "How many good spots were thrown away?", text: "Share of the spots we did not touch that each filter took out anyway. Closer to zero is better. Some of these may be real errors in the published data." },
    changed: { label: "Change to untouched traces", unit: "%", clean: true, title: "What does each filter do when nothing was planted?", text: "Average change of the distance map when the filter runs on the published traces as they are. Part of it is real errors being removed and part is good spots being lost; only the simulated set, which has no errors, shows the second part alone." }
  };
  var D, state = { kind: "mix", mode: "usual", metric: "map", set: 0, cost: "five" };
  var $ = function (id) { return document.getElementById(id); };
  var NS = "http://www.w3.org/2000/svg";

  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) { if (k === "text") e.textContent = attrs[k]; else if (attrs[k] != null) e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { if (c) e.append(c); });
    return e;
  }
  function sv(tag, attrs, text) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  function svg(w, h, label) { return sv("svg", { viewBox: "0 0 " + w + " " + h, role: "img", "aria-label": label }); }
  function fmt(v, d) { return v == null || isNaN(v) ? "n/a" : v.toFixed(d == null ? (Math.abs(v) < 10 ? 1 : 0) : d); }
  function mean(a) { return a.reduce(function (s, v) { return s + v; }, 0) / a.length; }
  function row(set, m, kind, mode) { return set.rows[(kind || state.kind) + "|" + m + "|" + (mode || state.mode)]; }
  function color(m) { return M.indexOf(m) < 0 ? "var(--ref)" : "var(--" + m + ")"; }
  function dot(m) { return el("i", { class: "cmp-dot", style: "background:" + color(m) }); }
  function ticks(max) {
    var s = [0.2, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 500].find(function (s) { return max / s <= 4; }) || max, out = [];
    for (var v = 0; v <= max + 1e-9; v += s) out.push(+v.toFixed(3));
    return out;
  }
  function doi(d, text) { return el("a", { href: "https://doi.org/" + d, target: "_blank", rel: "noopener", text: text }); }
  function caption(id, title, text) { $(id).replaceChildren(el("b", { text: title }), document.createTextNode(text)); }

  /* tooltip, on hover and on keyboard focus */
  function tip(node, lines) {
    node.setAttribute("tabindex", "0");
    node.setAttribute("aria-label", lines.join(", "));
    var show = function (e) {
      var t = $("tip"), r = node.getBoundingClientRect(), x = e.clientX || r.left + r.width / 2, y = e.clientY || r.bottom;
      t.replaceChildren(el("b", { text: lines[0] }));
      lines.slice(1).forEach(function (l) { t.append(el("span", { text: l })); });
      t.hidden = false;
      t.style.left = Math.max(8, Math.min(x + 14, innerWidth - t.offsetWidth - 10)) + "px";
      t.style.top = (y + 18 + t.offsetHeight > innerHeight ? y - t.offsetHeight - 14 : y + 18) + "px";
    };
    var hide = function () { $("tip").hidden = true; };
    node.addEventListener("pointermove", show); node.addEventListener("focus", show);
    node.addEventListener("pointerleave", hide); node.addEventListener("blur", hide);
    return node;
  }
  function buttons(id, options, key, draw) {
    var box = $(id), all = Object.keys(options).map(function (k) {
      var b = el("button", { type: "button", "aria-pressed": state[key] === k, text: options[k] });
      b.addEventListener("click", function () { state[key] = k; all.forEach(function (o) { o.setAttribute("aria-pressed", o === b); }); draw(); });
      return b;
    });
    box.replaceChildren.apply(box, all);
  }
  function picker(label, options, key) {
    var s = el("select", {}, Object.keys(options).map(function (k) { return el("option", { value: k, text: options[k] }); }));
    s.value = state[key];
    s.addEventListener("change", function () { state[key] = s.value; drawAll(); drawOne(); });
    return el("label", { class: "cmp-pick" }, [document.createTextNode(label), s]);
  }

  /* one panel per method, one row per data set; names only in the first panel on wide screens */
  function rows(box, list, max, unit, narrow, get) {
    box.classList.toggle("wide", !narrow);
    box.replaceChildren.apply(box, M.map(function (m, p) {
      var named = narrow || p === 0, H = 26, left = named ? 172 : 8, w = left + 210, top = 6, h = top + H * list.length + 26;
      var x = function (v) { return left + 8 + 184 * Math.min(v, max) / max; };
      var g = svg(w, h, NAME[m]);
      ticks(max).forEach(function (t) {
        g.append(sv("line", { x1: x(t), x2: x(t), y1: top, y2: h - 24, class: "grid" }), sv("text", { x: x(t), y: h - 7, "text-anchor": "middle" }, t + (t === 0 ? "" : unit)));
      });
      list.forEach(function (s, i) {
        var y = top + H * i + H / 2, d = get(s, m), avg = s === null;
        if (avg) g.append(sv("rect", { x: 0, y: y - H / 2, width: w, height: H, rx: 4, fill: "var(--grid)" }));
        if (named) g.append(sv("text", { x: 6, y: y + 4, class: avg ? "v" : "n" }, avg ? "Average" : s.name));
        if (d.from != null) g.append(sv("line", { x1: x(d.from), x2: x(d.v), y1: y, y2: y, stroke: color(m), "stroke-width": 2, opacity: .55 }), sv("circle", { cx: x(d.from), cy: y, r: 4, fill: "var(--b4)", stroke: "var(--ref)", "stroke-width": 2 }));
        if (d.lo != null) g.append(sv("line", { x1: x(d.lo), x2: x(d.hi), y1: y, y2: y, stroke: color(m), "stroke-width": 2, opacity: .6 }));
        if (d.v != null) g.append(sv("circle", { cx: x(d.v), cy: y, r: avg ? 6 : 5, fill: color(m), stroke: "var(--b4)", "stroke-width": 1.5 }));
        else g.append(sv("text", { x: left + 10, y: y + 4 }, "not measured"));
        g.append(tip(sv("rect", { x: 0, y: y - H / 2, width: w, height: H, class: "hit" }), d.tip));
      });
      return el("div", {}, [el("h3", {}, [dot(m), document.createTextNode(NAME[m])]), g]);
    }));
  }
  function narrow() { return innerWidth <= 1000; }

  function drawAll() {
    var k = state.metric, c = METRIC[k], sets = D.sets, u = c.unit, num = function (s, m) { return row(s, m, c.clean ? "none" : null)[k]; };
    caption("cap-all", c.title, c.text);
    var top = Math.max.apply(null, sets.map(function (s) { return Math.max.apply(null, M.concat(c.raw ? ["raw"] : []).map(function (m) { return num(s, m)[0]; })); }));
    rows($("all"), [null].concat(sets), k === "found" ? 100 : top * 1.04, u.trim() === "%" ? "%" : "", narrow(), function (s, m) {
      var val = function (q) { return s ? num(s, q)[0] : mean(sets.map(function (t) { return num(t, q)[0]; })); };
      var lines = [(s ? s.name : "Average of all sets") + ": " + fmt(val(m)) + u, NAME[m]];
      if (c.raw) lines.push("No filter: " + fmt(val("raw")) + u, "Perfect filter: " + fmt(val("perfect")) + u);
      if (s) lines.push("Range over " + D.repeats + " draws: " + fmt(num(s, m)[1]) + " to " + fmt(num(s, m)[2]) + u);
      return { v: val(m), from: c.raw ? val("raw") : null, tip: lines };
    });
    drawTable();
  }

  /* with and without errors, for one data set */
  var NUMS = [["rg", "Trace size (radius of gyration)", " nm", 0], ["step", "Distance between neighbors", " nm", 0], ["slope", "Scaling exponent", "", 2], ["left", "Spots left", "%", 0]];
  function drawNumbers(s) {
    caption("cap-num", "Trace measurements with and without the planted errors", "Open ring: without planted errors. Filled dot: with them. The closer the two, the less the errors matter after that filter. The number is the value with errors, and the dashed line is the untouched data.");
    var list = ["raw"].concat(M), box = $("numbers");
    box.replaceChildren.apply(box, NUMS.map(function (n) {
      var key = n[0], w = 300, H = 30, left = 100, h = H * list.length + 26, vals = [];
      list.forEach(function (m) { vals.push(row(s, m)[key][0], row(s, m, "none")[key][0]); });
      var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), pad = (hi - lo || 1) * .12; lo -= pad; hi += pad;
      var x = function (v) { return left + 8 + 142 * (v - lo) / (hi - lo); }, g = svg(w, h, n[1]), ref = row(s, "raw", "none")[key][0];
      g.append(sv("line", { x1: x(ref), x2: x(ref), y1: 0, y2: h - 22, stroke: "var(--ref)", "stroke-dasharray": "3 4" }), sv("text", { x: x(ref), y: h - 6, "text-anchor": x(ref) > 230 ? "end" : x(ref) < 135 ? "start" : "middle" }, (s.kind === "simulated" ? "simulated " : "published ") + fmt(ref, n[3]) + n[2]));
      list.forEach(function (m, i) {
        var y = H * i + H / 2, a = row(s, m, "none")[key][0], b = row(s, m)[key][0];
        g.append(sv("text", { x: 0, y: y + 4, class: "n" }, NAME[m]), sv("text", { x: w, y: y + 4, "text-anchor": "end", class: "v" }, fmt(b, n[3]) + n[2]), sv("line", { x1: x(a), x2: x(b), y1: y, y2: y, stroke: color(m), "stroke-width": 2, opacity: .6 }),
          sv("circle", { cx: x(b), cy: y, r: 5, fill: color(m) }), sv("circle", { cx: x(a), cy: y, r: 5, fill: "var(--b4)", "fill-opacity": .5, stroke: color(m), "stroke-width": 2 }),
          tip(sv("rect", { x: 0, y: y - H / 2, width: w, height: H, class: "hit" }), [NAME[m], "Without errors: " + fmt(a, n[3]) + n[2], "With errors: " + fmt(b, n[3]) + n[2]]));
      });
      return el("div", {}, [el("h3", { text: n[1] }), g]);
    }));
  }

  var DIV = [[51, 140, 237], null, [235, 98, 99]];
  function heat(vals, B, paint) {
    var c = el("canvas", { width: B, height: B }), x = c.getContext("2d"), im = x.createImageData(B, B), k = 0;
    for (var i = 0; i < B; i++) for (var j = i + 1; j < B; j++) {
      var p = paint(vals[k++]);
      [i * B + j, j * B + i].forEach(function (q) { im.data.set([p[0], p[1], p[2], 255], q * 4); });
    }
    for (i = 0; i < B; i++) im.data.set(paint(0).concat(255), (i * B + i) * 4);
    x.putImageData(im, 0, 0);
    return c;
  }
  function mix(a, b, t) { return a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); }); }
  function isLight() { return document.documentElement.dataset.theme === "light"; }
  function drawMaps(s) {
    caption("cap-map", "Distance maps: what the errors change", "The first map is the average distance between every two loci in the untouched traces. The others show how far the planted errors shift each distance, with no filter and after each one. Gray means no change. All three kinds of error, usual settings.");
    var mid = isLight() ? [236, 238, 241] : [43, 50, 59], all = s.map.raw.filter(function (v) { return v != null; }).map(Math.abs).sort(function (a, b) { return a - b; });
    var lim = Math.max(5, Math.ceil(all[Math.floor(.98 * all.length)] / 5) * 5), top = Math.max.apply(null, s.map.original);
    var blank = isLight() ? [255, 255, 255] : [17, 21, 26], dark = [12, 34, 66], light = [214, 232, 253];
    var change = function (v) { return v == null ? blank : v === 0 ? mid : mix(mid, v > 0 ? DIV[2] : DIV[0], Math.min(1, Math.abs(v) / lim)); };
    var panel = function (title, sub, c, label) { c.setAttribute("role", "img"); c.setAttribute("aria-label", label); return el("div", {}, [el("h3", {}, [title, sub ? el("small", { text: sub }) : null]), c]); };
    var avg = function (m) { return mean(s.map[m].filter(function (v) { return v != null; }).map(Math.abs)); };
    var out = [panel(s.kind === "simulated" ? "Simulated" : "Published", "0 to " + (top / 1000).toFixed(1) + " µm", heat(s.map.original, s.map.bins, function (v) { return v == null ? blank : mix(light, dark, v / top); }), "Average distance map")];
    ["raw"].concat(M).forEach(function (m) { out.push(panel(NAME[m], "", heat(s.map[m], s.map.bins, change), NAME[m] + ": average change " + fmt(avg(m)) + " percent")); });
    $("maps").replaceChildren.apply($("maps"), out);
    $("maps").querySelectorAll("canvas").forEach(function (c, i) { if (i) tip(c, [["raw"].concat(M).map(function (m) { return NAME[m]; })[i - 1], "Average change: " + fmt(avg(["raw"].concat(M)[i - 1])) + "%"]); });
    $("mapkey").replaceChildren(el("div", { class: "cmp-ramp" }, [el("span", { text: lim + "% closer" }), el("i"), el("span", { text: lim + "% farther" })]));
  }

  function drawCurves(s) {
    caption("cap-curve", "Which distances are affected?", "Shift in the average distance caused by the planted errors, by how far apart two loci are on the DNA. Gray is no filter, color is after filtering. A flat line at zero is ideal. All three kinds of error, usual settings.");
    var kb = s.curve.kb, all = [];
    ["raw"].concat(M).forEach(function (m) { all = all.concat(s.curve[m]); });
    var hi = Math.max.apply(null, all) * 1.08, lo = Math.min(0, Math.min.apply(null, all) * 1.15), box = $("curves");
    box.classList.remove("wide");
    var w = 270, h = 190, L = 40, x = function (v) { return L + (w - L - 10) * Math.log(v / kb[0]) / Math.log(kb[kb.length - 1] / kb[0]); }, y = function (v) { return 8 + (h - 46) * (hi - v) / (hi - lo); };
    var size = function (v) { return v >= 1000 ? +(v / 1000).toFixed(1) + " Mb" : Math.round(v) + " kb"; };
    box.replaceChildren.apply(box, M.map(function (m) {
      var g = svg(w, h, NAME[m] + ": change in distance by genomic separation");
      ticks(hi).forEach(function (t) { g.append(sv("line", { x1: L, x2: w - 8, y1: y(t), y2: y(t), class: "grid" }), sv("text", { x: L - 6, y: y(t) + 4, "text-anchor": "end" }, (t > 0 ? "+" : "") + t + "%")); });
      [0, kb.length - 1].forEach(function (i) { g.append(sv("text", { x: x(kb[i]), y: h - 22, "text-anchor": i ? "end" : "start" }, size(kb[i]))); });
      g.append(sv("text", { x: (L + w) / 2, y: h - 4, "text-anchor": "middle" }, "distance along the DNA"));
      ["raw", m].forEach(function (k) {
        g.append(sv("path", { d: s.curve[k].map(function (v, i) { return (i ? "L" : "M") + x(kb[i]).toFixed(1) + " " + y(v).toFixed(1); }).join(""), fill: "none", stroke: color(k), "stroke-width": k === "raw" ? 2 : 2.5, "stroke-linejoin": "round" }));
      });
      kb.forEach(function (v, i) {
        var a = i ? (x(kb[i - 1]) + x(v)) / 2 : L, b = i < kb.length - 1 ? (x(v) + x(kb[i + 1])) / 2 : w - 8;
        g.append(tip(sv("rect", { x: a, y: 8, width: b - a, height: h - 46, class: "hit" }), [size(v) + " apart", NAME[m] + ": " + fmt(s.curve[m][i]) + "%", "No filter: " + fmt(s.curve.raw[i]) + "%"]));
      });
      return el("div", {}, [el("h3", {}, [dot(m), document.createTextNode(NAME[m])]), g]);
    }));
  }

  function drawTraces(s) {
    var e = s.example;
    caption("cap-trace", "One trace, before and after", "Lines join neighboring loci. This is the first well-detected trace in the sample with a shifted run and several planted errors, not a hand-picked one. It is drawn flat, so a spot can look closer to its neighbors than it is.");
    if (!e) { $("traces").replaceChildren(el("p", { text: "No trace in the sample fits this rule." })); return; }
    var pts = e.before.concat(e.after), xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
    var cx = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2, cy = (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2;
    var span = Math.max(Math.max.apply(null, xs) - Math.min.apply(null, xs), Math.max.apply(null, ys) - Math.min.apply(null, ys)) * 1.08;
    var at = function (p) { return [100 + 200 * (p[0] - cx) / span, 100 + 200 * (p[1] - cy) / span]; };
    var bar = Math.pow(10, Math.floor(Math.log10(span / 3))); bar = [5, 2, 1].map(function (f) { return f * bar; }).find(function (b) { return b <= span / 2.5; });
    var panel = function (title, P, gone, bad, sub) {
      var g = svg(200, 214, title + ". " + sub), kept = P.map(function (p, i) { return i; }).filter(function (i) { return gone.indexOf(i) < 0; });
      g.append(sv("path", { d: kept.map(function (i, n) { var q = at(P[i]); return (n ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1); }).join(""), fill: "none", stroke: "var(--ref)", "stroke-width": 1.2, opacity: .75 }));
      P.forEach(function (p, i) {
        var q = at(p), b = bad.indexOf(i) >= 0, r = gone.indexOf(i) >= 0;
        g.append(sv("circle", { cx: q[0], cy: q[1], r: b ? 4.5 : 2.6, fill: r ? "none" : b ? "var(--bad)" : "var(--ink)", stroke: b ? "var(--bad)" : r ? "var(--mut)" : "none", "stroke-width": 1.4 }));
      });
      g.append(sv("line", { x1: 6, x2: 6 + 200 * bar / span, y1: 208, y2: 208, stroke: "var(--mut)", "stroke-width": 2 }), sv("text", { x: 12 + 200 * bar / span, y: 212 }, bar >= 1000 ? bar / 1000 + " µm" : bar + " nm"));
      return el("div", {}, [el("h3", { text: title }), g, el("p", { class: "cmp-about", text: sub })]);
    };
    var out = [panel(s.kind === "simulated" ? "Simulated" : "Published", e.before, [], [], e.locus.length + " spots"), panel("With errors", e.after, [], e.bad, e.bad.length + " planted errors")];
    M.forEach(function (m) {
      var gone = e.removed[m], hit = gone.filter(function (i) { return e.bad.indexOf(i) >= 0; }).length;
      out.push(panel(NAME[m], e.after, gone, e.bad, hit + " of " + e.bad.length + " errors removed, " + (gone.length - hit) + " good spots lost"));
    });
    $("traces").replaceChildren.apply($("traces"), out);
    var key = function (attrs, text) { var g = svg(18, 18, ""); g.append(sv("circle", Object.assign({ cx: 9, cy: 9, "stroke-width": 1.6 }, attrs))); return el("span", {}, [g, document.createTextNode(text)]); };
    $("tracekey").replaceChildren(key({ r: 3.4, fill: "var(--ink)" }, "Good spot, kept"), key({ r: 3.4, fill: "none", stroke: "var(--mut)" }, "Good spot, removed"), key({ r: 5, fill: "var(--bad)" }, "Planted error, still there"), key({ r: 5, fill: "none", stroke: "var(--bad)" }, "Planted error, removed"));
  }

  function drawOne() {
    var s = D.sets[state.set];
    $("about").textContent = s.traces.toLocaleString("en-US") + " traces per draw, " + s.loci + " loci over " + (s.span_kb >= 1000 ? (s.span_kb / 1000).toFixed(1) + " Mb" : s.span_kb + " kb") + ", " + fmt(s.detected, 0) + "% of loci detected";
    drawNumbers(s); drawMaps(s); drawCurves(s); drawTraces(s);
  }

  function drawReal() {
    var share = { five: 5, ten: 10, twenty: 20 }[state.cost];
    caption("cap-real", "Real errors caught when " + share + "% of the agreeing pairs are flagged", "Farther right is better." + (state.cost === "five" ? " The line around each dot is the 95% range." : "") + (state.cost === "twenty" ? " The fly data were not measured at this level." : "") + " An error that fools both images, such as a spot on the wrong chromosome, counts as good here.");
    var box = $("real");
    rows(box, D.real, 100, "%", narrow(), function (s, m) {
      var r = s.methods[m], v = r[state.cost], lines = [s.name + ": " + (v == null ? "not measured" : v + "%"), NAME[m]];
      if (state.cost === "five") lines.push("95% range: " + r.low + " to " + r.high + "%");
      lines.push(s.bad.toLocaleString("en-US") + " wrong pairs of " + s.pairs.toLocaleString("en-US"), "At its usual setting: catches " + r.found + "%, flags " + r.cost + "% of good pairs");
      return { v: v, lo: state.cost === "five" ? r.low : null, hi: r.high, tip: lines };
    });
  }

  function table(head, body, right) {
    return el("table", {}, [el("thead", {}, [el("tr", {}, head.map(function (t, i) { return el("th", { text: t, class: right && i >= right ? "r" : null }); }))]),
      el("tbody", {}, body.map(function (r) { return el("tr", {}, r.map(function (c, i) { return typeof c === "object" ? el("td", {}, [c]) : el("td", { text: c, class: right && i >= right ? "r" : null }); })); }))]);
  }
  function drawTable() {
    var body = [];
    D.sets.forEach(function (s) {
      ["raw"].concat(M, "perfect").forEach(function (m, i) {
        var r = row(s, m), c = m === "perfect" ? null : row(s, m, "none"), v = function (k, d) { return r[k] ? fmt(r[k][0], d) : ""; };
        body.push([i ? "" : s.name, NAME[m], v("map", 1), v("contact", 2), v("median", 1), v("rg", 0), c ? fmt(c.rg[0], 0) : "", v("step", 0), c ? fmt(c.step[0], 0) : "", v("slope", 2), c ? fmt(c.slope[0], 2) : "", m === "raw" ? "0" : v("found", 0), v("lost", 1), c ? fmt(c.changed[0], 1) : ""]);
      });
    });
    $("table").replaceChildren(el("p", { class: "cmp-about", text: KIND[state.kind] + ". " + MODE[state.mode] + ". Middle value of " + D.repeats + " draws. \"Clean\" means nothing planted." }),
      table(["Data set", "Filter", "Distance map error %", "Contact map error, pts", "Median distance error %", "Size nm", "Size, clean", "Neighbor step nm", "Step, clean", "Scaling exponent", "Exponent, clean", "Errors removed %", "Good spots lost %", "Change to clean traces %"], body, 2));
  }
  function drawSources() {
    var link = function (k) { var s = SOURCE[k]; return s ? (s[1] ? doi(s[1], s[0]) : el("span", { text: s[0] })) : el("span", { text: "Our simulation, no errors but the planted ones" }); };
    var body = D.sets.map(function (s) { return [s.name, link(s.kind === "bintu" ? "bintu" : s.kind === "fofct" ? s.table : ""), s.kind === "simulated" ? "" : s.table, s.available.toLocaleString("en-US"), String(s.loci), s.kb + " kb", s.contact + " nm"]; });
    body.push(["Fly 2 kb and 10 kb", link("Mateo"), "real errors only", "4,369", "", "2 and 10 kb", ""]);
    $("sources").replaceChildren(table(["Data set", "Source", "Table", "Traces with 10 or more spots", "Loci", "Spacing", "Counted as a contact"], body, 3));
  }

  function start(data) {
    D = data;
    $("methods").replaceChildren.apply($("methods"), M.reduce(function (a, m) {
      var t = ABOUT[m], dd = el("dd", {}, [document.createTextNode(t[0] + " "), t[2] ? doi(t[2], t[1]) : null]);
      return a.concat(el("div", {}, [el("dt", {}, [dot(m), document.createTextNode(NAME[m])]), dd]));
    }, []));
    var avg = function (m, k, mode, kind) { return mean(D.sets.map(function (s) { return row(s, m, kind || "mix", mode)[k][0]; })); };
    var big = D.sets.slice().sort(function (a, b) { return row(b, "joint", "none", "usual").changed[0] - row(a, "joint", "none", "usual").changed[0]; })[0];
    $("answer").replaceChildren(
      el("p", {}, [el("b", { text: "At their usual settings, the joint filter leaves the least error behind. " }), document.createTextNode("Planted errors shift the average distance map by " + fmt(avg("raw", "map", "usual")) + "%. After filtering, " + fmt(avg("joint", "map", "usual")) + "% is left with the joint filter, " + fmt(avg("aligner", "map", "usual")) + "% with the aligner, " + fmt(avg("lear", "map", "usual")) + "% with the LEAR filter and " + fmt(avg("quality", "map", "usual")) + "% with the quality score.")]),
      el("p", {}, [el("b", { text: "At the same strictness, three of them tie. " }), document.createTextNode("When each may remove only 5% of the good spots, the joint filter, the aligner and the quality score leave " + fmt(avg("joint", "map", "equal")) + ", " + fmt(avg("aligner", "map", "equal")) + " and " + fmt(avg("quality", "map", "equal")) + "%. The LEAR filter leaves " + fmt(avg("lear", "map", "equal")) + "%, because it misses runs of shifted neighbors.")]),
      el("p", {}, [el("b", { text: "The joint filter has a cost. " }), document.createTextNode("It removes " + fmt(avg("joint", "lost", "usual"), 0) + "% of the good spots on average, and on the " + big.name + " data it changes the published distance map by " + fmt(row(big, "joint", "none", "usual").changed[0], 0) + "% before anything is planted.")]),
      el("p", {}, [el("b", { text: "On real errors, no filter wins everywhere. " }), document.createTextNode("With 5% of good pairs flagged, " + D.real.map(function (r) { var top = M.slice().sort(function (a, b) { return r.methods[b].five - r.methods[a].five; })[0]; return "the " + NAME[top].toLowerCase() + " catches most on " + r.name + " (" + r.methods[top].five + "%)"; }).join(", ") + ". Several of these leads are within the error.")]));
    $("controls").replaceChildren(picker("Errors", KIND, "kind"), picker("Setting", MODE, "mode"));
    buttons("metric", { map: METRIC.map.label, contact: METRIC.contact.label, found: METRIC.found.label, lost: METRIC.lost.label, changed: METRIC.changed.label }, "metric", drawAll);
    buttons("cost", { five: "5% flagged", ten: "10% flagged", twenty: "20% flagged" }, "cost", drawReal);
    var pick = $("set");
    D.sets.forEach(function (s, i) { pick.append(el("option", { value: i, text: s.name })); });
    pick.addEventListener("change", function () { state.set = +pick.value; drawOne(); });
    drawAll(); drawOne(); drawReal(); drawSources();
    var was = narrow();
    addEventListener("resize", function () { if (narrow() !== was) { was = narrow(); drawAll(); drawReal(); } });
  }
  if (window.COMPARISON_DATA) start(window.COMPARISON_DATA);
  else fetch(SRC).then(function (r) { return r.json(); }).then(start).catch(function () { $("answer").textContent = "The results could not be loaded. Reload the page to try again."; });
})();
