"""Static check of seed content: YAML parses, required fields exist, and every cross-reference resolves
against data/seeds/content/REGISTRY.md (or against slugs defined in the content files themselves).

Usage: uv run python scripts/check_content.py [file ...]      (default: all content files)
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / "data" / "seeds" / "content"
REL_TYPES = set("""BELONGS_TO CLASSIFIED_AS CONTAINS OPERATES_IN USES SUPPORTS PROVIDES CONSUMES DEPENDS_ON_CATEGORY REQUIRES
REGULATED_BY GOVERNED_BY IMPLEMENTS MITIGATED_BY PROTECTED_BY MEASURED_BY EMPLOYS ASSOCIATED_WITH STUDIED_BY DOCUMENTED_BY
DERIVED_FROM RELATED_TO EXPLAINED_BY SIMULATED_BY""".split())
PREFIX_TABLE = {"subsector": "subsector", "buildingtype": "buildingtype", "archetype": "archetype", "system": "system",
                "technology": "technology", "process": "process", "threat": "threat", "control": "control", "safety": "safety",
                "guidance": "guidance", "regulation": "regulation", "org": "org", "orgcat": "orgcat", "occupation": "occupation",
                "category": "category", "course": "course", "path": "path", "simulation": "simulation", "sector": "sector",
                "industry": "industry"}
SLUG_FIELDS = {  # details field -> prefix of the slugs it holds
    "major_building_systems": "system", "common_technologies": "technology", "regulatory_considerations": "regulation",
    "associated_subsectors": "subsector", "systems_used": None, "related_controls": "control", "threats_addressed": "threat",
    "relevant_subsectors": "subsector", "applicable_controls": None, "relevant_controls": None, "prerequisites": "course",
    "courses": "course", "related_systems": None,
}


def registry() -> dict[str, set[str]]:
    text = (CONTENT / "REGISTRY.md").read_text()
    out: dict[str, set[str]] = {}
    current = None
    for line in text.splitlines():
        h = re.match(r"^## (\w+)", line)
        if h:
            current = h.group(1)
            if current == "org":
                current = "org"
            continue
        if line.startswith("## NAICS"):
            current = "industry"
            continue
        if current is None or not line.strip() or line.startswith("/"):
            continue
        if line.startswith("orgcat:"):
            out.setdefault("orgcat", set()).update(s.strip() for s in line.split(":", 1)[1].split(","))
            continue
        body = re.sub(r"\[[^\]]*\]", "", line)
        body = body.split(":", 1)[1] if re.match(r"^[A-Z][\w ,()/-]*:", body) else body
        for tok in body.split(","):
            tok = tok.strip().strip(".")
            if tok and re.fullmatch(r"[a-z0-9][a-z0-9\-]*", tok):
                out.setdefault(current, set()).add(tok)
    if "NAICS nodes" in text:
        naics = text.split("## NAICS nodes", 1)[1].split("##", 1)[0]
        out["industry"] = {t.strip() for t in re.split(r"[,\s]+", naics.split(")", 1)[1]) if re.fullmatch(r"[0-9\-]+", t.strip())}
    return out


def main(argv: list[str]) -> int:
    reg = registry()
    sources = {s["slug"] for s in yaml.safe_load((ROOT / "data/seeds/sources.yaml").read_text())["sources"]}
    files = [Path(a) for a in argv] or sorted(CONTENT.glob("*.yaml")) + sorted((ROOT / "data/synthetic").glob("*.content.yaml"))
    problems: list[str] = []
    defined: dict[str, set[str]] = {}
    docs = []
    for f in sorted(CONTENT.glob("*.yaml")):
        try:
            d = yaml.safe_load(f.read_text())
        except yaml.YAMLError as e:
            problems.append(f"{f.name}: YAML error {e}")
            continue
        for s in d.get("sources") or []:
            sources.add(s["slug"])
    for f in files:
        try:
            d = yaml.safe_load(f.read_text())
        except yaml.YAMLError as e:
            problems.append(f"{f.name}: YAML error {e}")
            continue
        docs.append((f, d))
    for f, d in docs:
        for it in d.get("items") or []:
            defined.setdefault(d["table"], set()).add(it.get("slug"))
    known = {k: set(v) for k, v in reg.items()}
    if any(d.get("table") == "incidents" for _, d in docs) or (CONTENT / "incidents.yaml").exists():
        try:
            inc = yaml.safe_load((CONTENT / "incidents.yaml").read_text())
            known["incident"] = {i["slug"] for i in inc.get("items") or []}
        except Exception:
            known["incident"] = set()
    known.setdefault("term", set())
    for f, d in docs:
        if f.name.startswith("glossary"):
            known["term"] |= {i["slug"] for i in d.get("items") or []}

    def check_key(where: str, key: str) -> None:
        prefix, _, slug = key.partition(":")
        if prefix == "source":
            if slug not in sources:
                problems.append(f"{where}: unknown source {slug}")
            return
        if prefix not in known and prefix not in ("incident", "term"):
            problems.append(f"{where}: unknown prefix in {key}")
        elif slug not in known.get(prefix, set()):
            problems.append(f"{where}: dangling reference {key}")

    for f, d in docs:
        seen = set()
        for it in d.get("items") or []:
            where = f"{f.name}/{it.get('slug')}"
            for req in ("slug", "name", "summary"):
                if not it.get(req) and d.get("table") not in ("glossary_terms",):
                    problems.append(f"{where}: missing {req}")
            if it.get("slug") in seen:
                problems.append(f"{where}: duplicate slug")
            seen.add(it.get("slug"))
            if not it.get("sources"):
                problems.append(f"{where}: no sources")
            for s in it.get("sources") or []:
                if s not in sources:
                    problems.append(f"{where}: unknown source slug {s}")
            for r in it.get("related") or []:
                parts = str(r).split(None, 1)
                if len(parts) == 2:
                    if parts[0] not in REL_TYPES:
                        problems.append(f"{where}: unknown relationship type {parts[0]}")
                    check_key(where, parts[1])
                else:
                    check_key(where, parts[0])
            det = it.get("details") or {}
            for field, prefix in SLUG_FIELDS.items():
                vals = det.get(field)
                if not isinstance(vals, list):
                    continue
                for v in vals:
                    if prefix:
                        if v not in known.get(prefix, set()):
                            problems.append(f"{where}: {field} has unknown {prefix} slug {v!r}")
                    elif not any(v in known.get(p, set()) for p in ("system", "technology", "control", "safety")):
                        if field in ("systems_used", "applicable_controls", "relevant_controls"):
                            problems.append(f"{where}: {field} value {v!r} is not a known slug")
            for sub in it.get("subsectors") or []:
                if sub not in known["subsector"]:
                    problems.append(f"{where}: unknown subsector {sub}")
            bt = it.get("building_type")
            if bt and bt not in known.get("buildingtype", set()):
                problems.append(f"{where}: unknown building_type {bt}")
            for code in it.get("naics") or []:
                if str(code) not in known["industry"]:
                    problems.append(f"{where}: NAICS {code} not in registry NAICS nodes")
            if d.get("table") == "learning_courses":
                for q in it.get("quiz") or []:
                    if not (0 <= int(q["answer"]) < len(q["options"])):
                        problems.append(f"{where}: quiz answer index out of range")
    for p in problems:
        print(p)
    counts = {d["table"]: 0 for _, d in docs}
    for _, d in docs:
        counts[d["table"]] += len(d.get("items") or [])
    print(f"{len(problems)} problem(s). Items: {counts}")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
