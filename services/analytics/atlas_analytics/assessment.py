"""Scoring for the educational maturity self-assessment. Pure functions: nothing here stores or logs responses.

Scale 0-5 plus a separate "not applicable". An unanswered question is *not* a zero: it is excluded from
averages and never generates a "weakness". A rating of 0 means the respondent chose "Not in place".
"""
from __future__ import annotations

from typing import Any

LEVELS = ["Not in place", "Initial", "Developing", "Defined", "Managed", "Optimized"]
TARGET = 3  # "Defined" is the illustrative baseline the roadmap works towards
HORIZONS = ("30-day", "90-day", "Annual")
# Where to read more for each domain (application routes).
DOMAIN_LINKS = {
    "governance": "/cyber-defense", "risk-management": "/resilience", "asset-management": "/facility-management",
    "identity-access": "/cyber-defense", "data-protection": "/privacy", "network-security": "/cyber-defense",
    "building-technology": "/building-security", "monitoring-detection": "/cyber-defense", "incident-response": "/cyber",
    "business-continuity": "/continuity", "third-party-risk": "/supply-chain", "physical-security": "/physical-security",
    "public-safety": "/public-safety", "emergency-preparedness": "/emergency", "workforce-training": "/academy",
    "sustainability-resilience": "/environment",
}


def _horizon(level: int, evidence: bool) -> str | None:
    if level <= 1:
        return "30-day"
    if level < TARGET:
        return "90-day"
    if level < 5 and not evidence:
        return "Annual"
    return None


def score(template: dict[str, Any], responses: dict[str, dict[str, Any]]) -> dict[str, Any]:
    domains_out, actions = [], []
    total = answered = not_applicable = evidenced = 0
    for d in template["domains"]:
        levels: list[int] = []
        d_na = 0
        for p in d["practices"]:
            total += 1
            r = responses.get(p["key"]) or {}
            if r.get("not_applicable"):
                not_applicable += 1
                d_na += 1
                continue
            raw = r.get("level")
            if raw is None:
                continue  # unanswered: excluded, never a weakness
            lvl = max(0, min(5, int(raw)))
            answered += 1
            levels.append(lvl)
            ev = bool(r.get("evidence_checked"))
            evidenced += ev
            h = _horizon(lvl, ev)
            if h:
                actions.append({"domain": d["name"], "domain_key": d["key"], "practice_key": p["key"], "practice": p["text"], "level": lvl,
                                "level_name": LEVELS[lvl], "evidence_to_build": p.get("evidence"), "gap": max(0, TARGET - lvl), "horizon": h,
                                "read_more": DOMAIN_LINKS.get(d["key"]),
                                "reason": None if lvl < TARGET else "Rated Defined or better, but supporting evidence is not yet confirmed."})
        avg = round(sum(levels) / len(levels), 2) if levels else None
        domains_out.append({"key": d["key"], "name": d["name"], "average": avg, "answered": len(levels), "not_applicable": d_na,
                            "practices": len(d["practices"]), "level_name": LEVELS[int(round(avg))] if avg is not None else None,
                            "read_more": DOMAIN_LINKS.get(d["key"])})
    order = {h: i for i, h in enumerate(HORIZONS)}
    actions.sort(key=lambda a: (order[a["horizon"]], -a["gap"], a["domain"]))
    scored = [d["average"] for d in domains_out if d["average"] is not None]
    applicable = total - not_applicable
    return {
        "domains": domains_out,
        "overall": round(sum(scored) / len(scored), 2) if scored else None,
        "completion": {"practices": total, "answered": answered, "not_applicable": not_applicable, "evidence_confirmed": evidenced,
                       "percent_answered": round(100 * answered / applicable) if applicable else 0},
        "roadmap": {h: [a for a in actions if a["horizon"] == h] for h in HORIZONS},
        "recommendations": actions[:10],
        "target_level": TARGET, "levels": LEVELS,
        "method": "Averages use answered, applicable questions only. Unanswered questions are excluded and never counted as weaknesses.",
        "disclaimer": template.get("disclaimer"),
    }
