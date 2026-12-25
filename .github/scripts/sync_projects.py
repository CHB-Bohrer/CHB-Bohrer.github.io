"""Add every public CHB-Bohrer repo that has a status.json to data/projects.json.

Run by .github/workflows/sync-projects.yml once a day (and on demand). It only ADDS cards:
entries already in data/projects.json, with their order, groups, tutorials, tags and
listed/private flags, are left exactly as they are. To keep a repo off the site, either set
"listed": false on its entry here, or put "site": false in that repo's status.json.

A new card takes its title, tagline and stage from the repo's status.json, its group from
status.json's "kind" ("Research software" -> research, anything else -> side), and is added
at the end of its group. Forks, archived repos, private repos and this website repo are skipped.

Standard library only. Uses GITHUB_TOKEN when set (higher API rate limit).
"""
import json
import os
import re
import sys
import urllib.error
import urllib.request

OWNER = "CHB-Bohrer"
SITE_REPO = OWNER.lower() + ".github.io"
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PROJECTS = os.path.join(ROOT, "data", "projects.json")


def get(url, raw=False):
    headers = {"User-Agent": "projects-sync", "Accept": "application/vnd.github+json"}
    token = os.environ.get("GITHUB_TOKEN")
    if token and url.startswith("https://api.github.com/"):
        headers["Authorization"] = "Bearer " + token
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=30) as r:
            body = r.read().decode("utf-8")
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise
    return body if raw else json.loads(body)


def list_repos():
    repos, page = [], 1
    while True:
        batch = get("https://api.github.com/users/%s/repos?type=owner&per_page=100&page=%d" % (OWNER, page))
        if not batch:
            return repos
        repos.extend(batch)
        if len(batch) < 100:
            return repos
        page += 1


def read_status(repo):
    """The repo's status.json at the root of its default branch, or None."""
    text = get("https://raw.githubusercontent.com/%s/%s/status.json" % (repo["full_name"], repo["default_branch"]), raw=True)
    if text is None:
        return None
    try:
        s = json.loads(text)
    except ValueError:
        print("skip %s: status.json is not valid JSON" % repo["full_name"])
        return None
    return s if isinstance(s, dict) else None


def slugify(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def new_entry(repo, s):
    name = repo["name"]
    research = str(s.get("kind", "")).strip().lower() == "research software"
    entry = {
        "slug": slugify(name),
        "repo": repo["full_name"],
        "group": "research" if research else "side",
        "page": "/%s/" % name,
        "title": s.get("title") or name,
        "tagline": s.get("tagline") or repo.get("description") or "",
        "stage": s.get("stage") or "Project",
        "added": "automatically, from the repo's status.json",
    }
    if isinstance(s.get("tags"), list) and s["tags"]:
        entry["tags"] = [str(t) for t in s["tags"][:4]]
    return entry


def sync(cfg, repos, read_status=read_status):
    """Return the names of the repos added to cfg (changed in place)."""
    projects = cfg.setdefault("projects", [])
    known = {(p.get("repo") or "").lower() for p in projects}
    added = []
    for repo in sorted(repos, key=lambda r: r.get("created_at") or ""):
        full = repo["full_name"]
        if repo.get("fork") or repo.get("archived") or repo.get("private"):
            continue
        if full.lower() in known or repo["name"].lower() == SITE_REPO:
            continue
        s = read_status(repo)
        if s is None or s.get("site") is False:
            continue
        entry = new_entry(repo, s)
        # place it after the last card of its group, so groups stay together
        last = max((i for i, p in enumerate(projects) if p.get("group") == entry["group"]), default=len(projects) - 1)
        projects.insert(last + 1, entry)
        known.add(full.lower())
        added.append(full)
    return added


def main():
    with open(PROJECTS, encoding="utf-8") as f:
        cfg = json.load(f)
    added = sync(cfg, list_repos())
    if not added:
        print("No new projects.")
        return 0
    with open(PROJECTS, "w", encoding="utf-8") as f:
        json.dump(cfg, f, indent=2, ensure_ascii=False)
        f.write("\n")
    print("Added: " + ", ".join(added))
    return 0


if __name__ == "__main__":
    sys.exit(main())
