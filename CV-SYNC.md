# CV sync (every two weeks)

A scheduled Claude task runs this procedure on the 1st and 15th of each month. It keeps the site's CV,
publications and news in step with Christopher's CV. Anyone (or any Claude session) can also run it by hand.

## Source of truth

- CV source: Dropbox `/5 Grants and Career/CV/CV Summary.tex` (read it with the Dropbox connector).
- The site's copy of that source is `cv/CV.tex`. `cv.pdf` is built from it by `.github/workflows/build-cv.yml`
  after it lands on main. Never edit `cv.pdf` by hand.

## Steps

1. Fetch `CV Summary.tex` from Dropbox. If it is identical to `cv/CV.tex`, stop: nothing to do.
2. Copy it into `cv/CV.tex` verbatim.
3. Update the data blocks in `index.html` to match the CV:
   - `PUBS` (the "PUBLICATIONS: EDIT HERE" block): add new papers and preprints at the top, in the same
     format; update an entry when the CV changes it (for example a preprint that is now published: drop
     `pre`, set the journal, volume and DOI). Keep existing `d`, `own`, `tp` and `sel` values (`sel:1` puts a paper in
     the short "Selected" list that visitors see first; give it to a new paper only if Christopher asks),
     and keep a `doi` or `u` that the CV leaves out. For a new paper,
     write a short neutral `d` (no `own`, so it shows the AI badge) unless the CV has the description in
     his own words, in which case use it and set `own:1`. Pick `tp` from `TOPICS`.
   - `CV` (the "CV: EDIT HERE" block): appointments, education, research, honors, inprep, talks, teaching,
     mentorship, service. Newest first within a year, in the CV's order.
   - `CV_META.updated`: the current month and year.
4. News (the `NEWS` list):
   - Entries **without** `src:"cv"` were written by hand. Never edit, reorder, or remove them.
   - For each new paper, preprint, award, appointment or talk that this sync added, add one news entry
     with `src:"cv"` and a unique `key` (for example `pub-<doi>` or `talk-2027-<meeting>`). Group several talks
     from the same period into one entry. Link papers with `pub:"<start of the PUBS title>"`.
   - Skip an item if a hand-written entry already covers it, or if an entry with the same `key` exists.
   - Always give a month (`YYYY-MM`). A year-only date sorts below every dated item of that year, so a new
     item would land under older news. When the CV gives only a year, look up the meeting or publication
     date online; for grouped talks use the month of the most recent one. Use the year alone only if the
     date cannot be found.
   - Use the month the CV gives, otherwise the one you looked up. Keep the tone of the existing entries:
     one or two plain sentences, no hype.
   - `src:"cv"` entries may be updated (for example a preprint that is now published) but are never deleted
     unless the item was removed from the CV.
5. Check: `index.html` scripts still parse (run `node --check` on each inline script), and the diff touches
   only `cv/CV.tex` and the data blocks in `index.html`.
6. Publish as set in the scheduled task (pull request for review, or commit to main), with a short summary
   of what changed.

## Privacy

`cv/CV.tex` is public in this repository, like `cv.pdf`. It must not hold anything that should not be on the
public PDF.
