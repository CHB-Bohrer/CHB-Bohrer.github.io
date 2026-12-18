/* LEAR tutorial scenes. Each beat = one spoken sentence + a visual cue. */
"use strict";
const SC = (id, title, make, beats, tryit) => T.add({ id, title, make, beats: beats.map((b) => ({ s: b[0], c: b[1], pause: b[2] })), tryit });
const fig = (src, title) => (st) => new Fig(st, src, title);
const sess = (steps) => (st) => new Session(st, steps);
const dim = (s) => ({ html: `<span class="dim">${s}</span>` });
const ok = (s) => ({ html: `<span class="ok">${s}</span>` });

/* ================================================================== 0 */
T.chapter("0 · The idea");
SC("problem", "What LEAR is for", (st) => A.problem(st), [
  ["Welcome. This tutorial shows what LEAR does, how to run it on your own chromatin tracing data, and how to read what comes out.", (a) => a.step(0)],
  ["In chromatin tracing we image many loci along a stretch of the genome, one after another, and record where each one sits in the nucleus. Joined in genomic order, they make one trace.", (a) => a.step(0)],
  ["But every position is off by a localization error. A spot is only so bright, so its centre is only known to within some tens of nanometres.", (a) => a.step(1)],
  ["We image many cells, so we have hundreds or thousands of traces of the same loci. That collection is where LEAR finds the error.", (a) => a.step(2)],
  ["And the error is about as large as the distances we care about, around a hundred nanometres here. Removing even part of it changes contact frequencies and distance distributions a lot.", (a) => a.step(3)],
]);

SC("idea", "The trick: one error, many distances", (st) => A.idea(st), [
  ["Here is the key idea. Take one locus, call it a, and look at its distances to the loci around it.", (a) => a.step(0)],
  ["If a's measured position is off, every one of those distances is off by the same amount, in the same trace, at the same time.", (a) => a.step(1)],
  ["Now look over all traces. The variance of each distance is the true variance of the structure, plus the error of the partner, plus the error of locus a. And a's part is the same in every bar.", (a) => a.step(2)],
  ["So we know what each variance would be without a's error: the measured variance minus a's error variance. Those are the targets.", (a) => a.step(3)],
  ["LEAR looks for one correction per trace that brings all of those variances down to their targets at once. The only way to do that for every partner together is to cancel part of a's actual error.", (a) => a.step(4)],
  ["Then it does the same for every other locus. Nothing about the polymer is assumed; it only uses the statistics of the data you measured.", (a) => a.step(4)],
]);

SC("inputs", "What you need", (st) => new Reveal(st, `<h3>What LEAR needs</h3><div class="grid">
  <div class="card2"><h4>Traces</h4><p>Positions of the same ordered loci in many traces, in nanometres. Missing spots are fine (NaN). One, two or three dimensions; each is corrected on its own.</p></div>
  <div class="card2"><h4>Enough of them</h4><p>Several hundred traces or more. The method works on statistics over traces, so more traces give better targets. The example has 1390.</p></div>
  <div class="card2"><h4>The localization error</h4><p>One number for everything, one per dimension (z is often worse), one per locus, or one per localization. If you do not know it, LEAR can estimate it.</p></div>
  <div class="card2 warn"><h4>Clean assignments</h4><p>Spots assigned to the wrong locus are not localization error. If you have many, filter them first, as the user guide explains.</p></div></div>`), [
  ["Here is what you need before you start.", (r) => r.to(0)],
  ["First, the traces themselves: positions of the same ordered loci in many cells. Missing spots are fine.", (r) => r.to(1)],
  ["Second, enough of them. Several hundred traces at least, because LEAR works from statistics over traces.", (r) => r.to(2)],
  ["Third, the size of the localization error. One number is enough, but if your fitting software reports a precision for each spot, give LEAR all of them. We will see why that helps.", (r) => r.to(3)],
  ["And one caution. A spot assigned to the wrong locus is not a localization error, and LEAR cannot fix it. If your data have many of those, filter them first.", (r) => r.to(4)],
]);

/* ================================================================== 1 */
T.chapter("1 · Running LEAR");
SC("install", "Install it and check the GPU", sess([
  ["pip install -e .", [dim("Successfully installed lear-1.0.0")]],
  ["pip install torch", [dim("Successfully installed torch")]],
  ["lear info", ["LEAR 1.0.0", ok("CUDA GPU: &lt;your graphics card&gt; (memory), torch 2.x")]],
  [null, [dim("# without a GPU: CPU only (no GPU visible to torch) - everything still works")]],
]), [
  ["LEAR is a Python package. Download it from GitHub, and in its folder install it with pip.", (s) => s.to(1)],
  ["Then install PyTorch. The default solver uses it, and it is what lets LEAR run on a graphics card, NVIDIA or Apple.", (s) => s.to(2)],
  ["The command lear info tells you what LEAR will use.", (s) => s.to(3)],
  ["Without a graphics card it simply runs on the processor. The example data take a few seconds either way.", (s) => s.to(4)],
], ["Install LEAR: <code>pip install -e .</code> in the repository folder", "Install PyTorch: <code>pip install torch</code>", "Run <code>lear info</code>"]);

SC("example", "Correct the example data", sess([
  ["lear example -o lear_example", ["Example data (1390 traces x 42 loci, x, sigma = 100 nm) written to lear_example/"]],
  ["lear correct lear_example/Trajectories_Error_X_129_N100nm --sigma 100 -o corrected_X",
    ["Traces(1390 traces x 42 loci x 1 dims x, 64% localized)", "[x] sign: done in 3.9 s, skipped loci [25] (too few localizations)",
     "  x: mean |correction| 29.3 nm; iterations=147, device=cpu", ok("Corrected traces written to corrected_X")]],
]), [
  ["The example from the user guide comes with LEAR. It is 1390 real traces of 42 loci at five kilobase resolution, with a localization error of one hundred nanometres added along x, and the true positions kept for checking.", (s) => s.to(0)],
  ["lear example writes it to a folder, in the original layout: one folder per dimension, one numbered file per trace.", (s) => s.to(1)],
  ["lear correct reads that folder, uses a sigma of one hundred nanometres, and writes the corrected traces to a new folder in the same layout.", (s) => s.to(2)],
  ["It reports what it did. Locus twenty five has no localizations in this data set, so it is left alone. On average, each position moved by about thirty nanometres. It took a few seconds.", (s) => s.to(2)],
], ["Run <code>lear example -o lear_example</code>", "Run <code>lear correct lear_example/Trajectories_Error_X_129_N100nm --sigma 100 -o corrected_X</code>", "Open a corrected file with <code>numpy.load</code> and compare it with the original"]);

SC("evaluate", "Read the result", sess([
  ["lear evaluate corrected_X --truth lear_example/Ground_Truth_Trajectories_True_X_129 --observed lear_example/Trajectories_Error_X_129_N100nm",
    ["{", '  "corrected": {', '    "mae": 60.8,', '    "contact_error": 0.024,', '    "variance_ratio": 0.98,', ok('    "mae_reduction_pct": 23.8'), "  },",
     '  "raw": { "mae": 79.9, "contact_error": 0.135, "variance_ratio": 1.52 }', "}"]],
]), [
  ["Because the example has a ground truth, we can measure how well that worked.", (s) => s.to(0)],
  ["lear evaluate compares the corrected traces with the truth, and with the raw data.", (s) => s.to(1)],
  ["The mean error per position drops from about eighty nanometres to about sixty one, a reduction of almost a quarter.", (s) => s],
  ["The contact map, the fraction of traces with two loci closer than a hundred and fifty nanometres, goes from an average error of thirteen percent to about two percent.", (s) => s],
  ["And the spread of distances goes from one and a half times the true spread to almost exactly the true spread. With real data there is no truth, so this is how you test LEAR on a simulation that looks like your experiment first.", (s) => s],
], ["Run <code>lear evaluate</code> as shown", "Try <code>--sigma 70</code> and <code>--sigma 130</code> and compare", "Make your own test data: <code>lear simulate -o sim --dims 3</code>"]);

SC("formats", "Your own data", (st) => new Reveal(st, `<h3>Getting your data in</h3><div class="grid">
  <div class="card2"><h4>Folders, like the original script</h4><p><code>lear correct X/ Y/ Z/ --sigma 60 60 120 -o cX cY cZ</code><br>One folder per dimension, files <code>1.npy</code> … <code>N.npy</code>, each a vector over loci.</p></div>
  <div class="card2"><h4>One table</h4><p><code>lear correct traces.csv -o corrected.csv</code><br>One row per localization: <code>trace, locus, x, y, z</code>, optionally <code>sigma_x, sigma_y, sigma_z</code> (or one <code>sigma</code> column).</p></div>
  <div class="card2"><h4>From Python</h4><p><code>tr = lear.load_table("traces.csv")</code><br><code>res = lear.correct(tr, sigma=tr.sigma)</code><br><code>lear.to_table(res.corrected, "corrected.csv")</code></p></div>
  <div class="card2"><h4>Choosing the method</h4><p><code>--method sign</code> (default), <code>hybrid</code> (lowest error with correct distance spreads), <code>gebc</code> (Bayes, spread restored), <code>greedy</code> (the original search), <code>gebm</code> (best single positions), and <code>--device cuda</code> to insist on a GPU.</p></div></div>`), [
  ["To use your own data you have three options.", (r) => r.to(0)],
  ["Keep the original layout, one folder per dimension. Give one sigma, or one per dimension; z is usually worse than x and y.", (r) => r.to(1)],
  ["Or use a single table with one row per localization. If it has sigma columns, LEAR uses the uncertainty of every spot.", (r) => r.to(2)],
  ["Or call it from Python, which is three lines.", (r) => r.to(3)],
  ["And you can choose the solver and the device. The next part explains the solvers.", (r) => r.to(4)],
], ["Export one of your data sets as a CSV with <code>trace, locus, x, y, z</code>", "Run <code>lear correct yourfile.csv -o corrected.csv</code>"]);

/* ================================================================== 2 */
T.chapter("2 · How it finds the corrections");
SC("search", "Searching for the corrections", (st) => A.search(st), [
  ["The corrections are found by a search. On the left, each dot is one trace: its true error across, and the correction found so far up.", (a) => a.step(0)],
  ["A perfect correction would put every dot on this dashed line. LEAR never sees the line; it only sees how far the variances are from their targets.", (a) => a.step(1)],
  ["The original 2023 script picked one random trace, nudged its correction up or down a little, and kept the nudge if the variances got closer to their targets. Thousands of times, one trace at a time.", (a) => { a.step(1); a.mode("greedy"); }],
  ["That works, but it is slow, about an hour for the example, and it cannot use a graphics card.", (a) => a],
  ["The new default, sign descent, computes for every trace at once which direction helps, and moves all of them a small equal step. When a step overshoots, the step is halved.", (a) => a.mode("sign")],
  ["It ends in the same kind of place as the original, in about a hundred and fifty steps, each of which a graphics card does in a blink.", (a) => a],
]);

SC("bench", "Which optimizer is best?", fig("img/solver_benchmark.png", "All solvers on the example data (σ = 100 nm)"), [
  ["We compared every way we have to solve the same problem, on the example data where the truth is known.", (f) => f.hl(null)],
  ["Left is the mean error per position. The original script reached sixty one point three nanometres. The vectorized version of the same search, sixty one point four.", (f) => f.hl([0.0, 0.138, 0.42, 0.133], "original and vectorized")],
  ["Sign descent, the default, reaches sixty point eight, slightly better, in a few seconds on a laptop processor.", (f) => f.hl([0.0, 0.272, 0.42, 0.067], "sign descent")],
  ["Adam, L B F G S and the joint version are close, but L B F G S lands on a solution with a worse contact map, in the middle panel.", (f) => f.hl([0.42, 0.405, 0.28, 0.067], "L-BFGS: worse contact map")],
  ["The two plain Bayesian solvers have the lowest error per position. But look at the right panel: their distances spread only three quarters as wide as the truth, and their contact maps are worse.", (f) => f.hl([0.70, 0.538, 0.30, 0.133], "distances squeezed")],
  ["Calibrated G E B rescales the Bayesian corrections until the spread is right again, and the hybrid averages that with sign descent. The hybrid has the lowest error of the methods that keep distances right, sixty nanometres, with a contact map as good as sign descent.", (f) => f.hl([0.0, 0.67, 1.0, 0.133], "spread restored: calibrated GEB, hybrid")],
], ["Run each solver: <code>lear correct ... --method sign</code>, <code>--method hybrid</code>, <code>--method geb</code>", "Evaluate each one and compare the contact error"]);

SC("beyond", "Beyond gradients", fig("img/new_solvers.png", "Approaches without gradients, on four data sets with a known answer"), [
  ["We also tried approaches that do not walk downhill at all. Here they are on four data sets where the truth is known: the real example, the real example with uneven errors, and two simulations.", (f) => f.hl(null)],
  ["Real cells differ a lot in how compact the whole fiber is. So we let the Bayesian solver give every cell its own compaction, learned from the data. That is the light green bar, scale mixture G E B. It has the lowest error everywhere.", (f) => f.hl([0.0, 0.0, 1.0, 0.31], "error reduction")],
  ["But like every Bayesian average, it squeezes distances, and its contact maps are worse. Calibrated G E B fixes that: it keeps the direction of each correction and rescales it, locus by locus, until the distances spread as LEAR says they should.", (f) => f.hl([0.0, 0.66, 1.0, 0.34], "distance spread back near 1")],
  ["The hybrid, in orange, averages sign descent and calibrated G E B. It beats sign descent on error on all four data sets, with contact maps just as good. It is the candidate for a new default.", (f) => f.hl([0.0, 0.33, 1.0, 0.32], "contact maps as good as sign")],
], ["Try <code>lear correct ... --method hybrid</code> and <code>--method gebc</code>", "Compare both with <code>lear evaluate</code> against the default"]);

SC("orig", "Same answer as the original script", fig("img/original_equivalence.png", "The original script versus LEAR's vectorized search"), [
  ["If you have results from the original script, you can reproduce them exactly. The method greedy is the same search, rewritten to run all loci at once.", (f) => f.hl(null)],
  ["The error distributions are on top of each other.", (f) => f.hl([0.0, 0.0, 0.34, 1.0], "error distributions")],
  ["The corrections of individual localizations agree closely; they differ only because the search is random.", (f) => f.hl([0.34, 0.0, 0.33, 1.0], "per-localization corrections")],
  ["And the contact frequencies match. It took twenty seconds instead of an hour.", (f) => f.hl([0.67, 0.0, 0.33, 1.0], "contact frequencies")],
]);

/* ================================================================== 3 */
T.chapter("3 · Uncertainty of each localization");
SC("perloc", "Each spot has its own error", (st) => A.perloc(st), [
  ["Not all spots are equal. A bright spot is located precisely; a dim one, much less so.", (a) => a.step(0)],
  ["Most fitting programs report a precision for every spot. If yours reports photons and background instead, lear dot sigma from photons turns them into a precision.", (a) => a.step(1)],
  ["LEAR uses each localization's own sigma in three places: in the variance targets, in how certain each target is, and in the search itself.", (a) => a.step(2)],
  ["In the search, each correction moves in steps proportional to its own sigma. A precise spot barely moves. An uncertain one is allowed to move much further.", (a) => a.step(3)],
]);

SC("perlocfig", "How much that helps", fig("img/per_localization_uncertainty.png", "Uneven errors: per-localization σ versus one average σ"), [
  ["To measure the benefit, we took the true example structures and added new errors whose size varies from spot to spot, always with the same average.", (f) => f.hl(null)],
  ["Along the bottom, the spread of the errors: zero means all spots equal, point nine means some are six times worse than others.", (f) => f.hl([0.0, 0.0, 0.5, 1.0], "error reduction")],
  ["Filled symbols: LEAR is told every spot's sigma. Open symbols: it is told only the average. With uneven spots, knowing each sigma nearly doubles the improvement.", (f) => f.hl([0.0, 0.0, 0.5, 1.0])],
  ["On the right, errors sorted by each spot's own sigma. The noisiest spots gain the most, which is exactly where the error was.", (f) => f.hl([0.5, 0.0, 0.5, 1.0], "by each spot's σ")],
], ["Simulate uneven errors: <code>lear simulate -o sim --spread 0.6</code>", "Correct with per-spot sigma: <code>lear correct sim/observed_X --sigma-folder sim/sigma_X -o cX</code>", "Then with one number, <code>--sigma 80</code>, and compare"]);

SC("sigma", "When sigma is not known", sess([
  ["lear estimate-sigma lear_example/Trajectories_Error_X_129_N100nm",
    ["x: sigma ~ 100.9 nm (95% CI 98.5-104.4); worst case from neighbours 125.9 nm"]],
  [null, [dim("# true value: 100 nm")]],
]), [
  ["What if you do not know the localization error at all? LEAR can estimate it from the data.", (s) => s.to(0)],
  ["Half the variance of the distance between neighbouring loci is the error plus a little true structure, and it grows with genomic separation. Extrapolating back to zero separation leaves just the error.", (s) => s.to(1)],
  ["On the example it finds a hundred point nine nanometres. The true value is a hundred.", (s) => s.to(2)],
  ["It works best with densely spaced loci, and if anything it errs a little high, which is the safe side.", (s) => s],
]);

SC("sigmafig", "How wrong can sigma be?", fig("img/sigma_robustness.png", "A wrong σ, and σ estimated from the data"), [
  ["And if your sigma is off, LEAR still helps.", (f) => f.hl(null)],
  ["With sigma thirty percent too low or too high, the error still drops, by about fourteen and nineteen percent instead of twenty four.", (f) => f.hl([0.0, 0.0, 0.34, 1.0], "error reduction")],
  ["The contact map stays much better than the raw data across the whole range.", (f) => f.hl([0.34, 0.0, 0.33, 1.0], "contact-map error")],
  ["And on simulations, the estimated sigma follows the true one closely.", (f) => f.hl([0.67, 0.0, 0.33, 1.0], "estimated σ")],
]);

/* ================================================================== 4 */
T.chapter("4 · Checking and choosing");
SC("recovery", "Recovering a known structure", fig("img/ground_truth_recovery.png", "3-D simulation: two domains, uneven errors, missing spots"), [
  ["The last test: we simulate three dimensional chromatin with two domains, uneven errors and twenty percent missing spots, so we know the right answer.", (f) => f.hl(null)],
  ["Mean distance against genomic separation: the raw data, in grey, sit far above the truth at short range. After LEAR, the red curve lies on the black one, and so does the hybrid, in orange. Plain Gaussian E B, in green, sits below: it squeezes distances.", (f) => f.hl([0.0, 0.0, 0.285, 1.0], "distance vs separation")],
  ["The contact maps: the domains are almost invisible in the raw data, and clear again after LEAR and after the hybrid, whose contact map is the closest to the truth.", (f) => f.hl([0.285, 0.0, 0.715, 1.0], "true / raw / LEAR / hybrid")],
]);

SC("spread", "Bayes, LEAR, or both?", (st) => A.spread(st), [
  ["One choice remains: which kind of correction to use. Here is how each one changes the distribution of one distance across cells.", (a) => a.step(0)],
  ["Error widens every distance distribution.", (a) => a.step(1)],
  ["LEAR brings the spread back to the true spread, by construction. That is what you want for contact frequencies and distance distributions.", (a) => a.step(2)],
  ["The Gaussian empirical Bayes solver puts each single position closest to the truth, but it is an average, so it pulls distances in and contacts are overcounted.", (a) => a.step(3)],
  ["Calibrated G E B fixes exactly that. It keeps the Bayesian direction of each correction, which already weighs every spot by its own error, and then scales the corrections, locus by locus, until the distance spread matches LEAR's target. The hybrid averages this with sign descent. Both land on the true spread.", (a) => a.step(4)],
  ["So: for distances and contact maps, use the hybrid, or sign descent, the default. For the best single positions, uncertainties, or filling gaps, use gebm, which also allows each cell its own compaction.", (a) => a.step(5)],
]);

SC("cheat", "Cheat sheet", (st) => new Reveal(st, `<h3>Cheat sheet</h3><table class="q">
  <tr><td>Correct a data set</td><td>lear correct IN --sigma S -o OUT</td></tr>
  <tr><td>Per-spot precisions</td><td>--sigma-folder, or sigma columns in a CSV</td></tr>
  <tr><td>Don't know sigma</td><td>lear estimate-sigma IN</td></tr>
  <tr><td>Reproduce the original script</td><td>--method greedy</td></tr>
  <tr><td>Lowest error, LEAR-quality contact maps</td><td>--method hybrid</td></tr>
  <tr><td>Best single positions, uncertainties, fill gaps</td><td>--method gebm (or geb)</td></tr>
  <tr><td>Use the graphics card</td><td>automatic; check with lear info</td></tr>
  <tr><td>Test on data with a known answer</td><td>lear simulate, then lear evaluate</td></tr>
  <tr><td>How it works, every check</td><td>design document (docs/main.pdf)</td></tr></table>`), [
  ["Here is everything on one page.", (r) => r.to(1)],
  ["Correct with lear correct. Give per-spot precisions when you have them, or let LEAR estimate sigma.", (r) => r.to(3)],
  ["Use greedy to reproduce old results, hybrid for the lowest error with good contact maps, and gebm for single positions and uncertainties. The graphics card is used automatically.", (r) => r.to(7)],
  ["Before trusting it on a new kind of data, simulate something similar and check it with lear evaluate. The design document in the repository explains every step and every check. Thanks for watching.", (r) => r.to(9)],
], ["Simulate data like yours, correct it, and evaluate it", "Then correct your real data with the same settings"]);
