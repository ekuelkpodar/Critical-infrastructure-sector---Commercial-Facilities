"""NAICS codes the adapters extract, read from the committed taxonomy (data/seeds/taxonomy.yaml)."""
from __future__ import annotations

from functools import lru_cache

import yaml

from sector_core.settings import get_settings


@lru_cache
def taxonomy() -> dict[str, dict]:
    doc = yaml.safe_load((get_settings().seeds_dir / "taxonomy.yaml").read_text())
    return {str(i["code"]): i for i in doc["industries"]}


@lru_cache
def crosswalk() -> list[dict]:
    doc = yaml.safe_load((get_settings().seeds_dir / "crosswalk.yaml").read_text())
    return doc["entries"]


def title(code: str) -> str:
    return taxonomy().get(code, {}).get("title", f"NAICS {code}")


def extract_codes() -> list[str]:
    return list(taxonomy())
