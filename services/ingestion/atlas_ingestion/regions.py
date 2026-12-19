"""U.S. states (FIPS), postal abbreviations, Census regions and divisions. Nothing finer than state is defined."""
from __future__ import annotations

_S = """01 AL Alabama South|02 AK Alaska West|04 AZ Arizona West|05 AR Arkansas South|06 CA California West|08 CO Colorado West|09 CT Connecticut Northeast|10 DE Delaware South|11 DC District of Columbia South|12 FL Florida South|13 GA Georgia South|15 HI Hawaii West|16 ID Idaho West|17 IL Illinois Midwest|18 IN Indiana Midwest|19 IA Iowa Midwest|20 KS Kansas Midwest|21 KY Kentucky South|22 LA Louisiana South|23 ME Maine Northeast|24 MD Maryland South|25 MA Massachusetts Northeast|26 MI Michigan Midwest|27 MN Minnesota Midwest|28 MS Mississippi South|29 MO Missouri Midwest|30 MT Montana West|31 NE Nebraska Midwest|32 NV Nevada West|33 NH New Hampshire Northeast|34 NJ New Jersey Northeast|35 NM New Mexico West|36 NY New York Northeast|37 NC North Carolina South|38 ND North Dakota Midwest|39 OH Ohio Midwest|40 OK Oklahoma South|41 OR Oregon West|42 PA Pennsylvania Northeast|44 RI Rhode Island Northeast|45 SC South Carolina South|46 SD South Dakota Midwest|47 TN Tennessee South|48 TX Texas South|49 UT Utah West|50 VT Vermont Northeast|51 VA Virginia South|53 WA Washington West|54 WV West Virginia South|55 WI Wisconsin Midwest|56 WY Wyoming West"""

STATE_FIPS: dict[str, tuple[str, str, str]] = {}
for _row in _S.split("|"):
    _fips, _ab, _rest = _row.split(" ", 2)
    _name, _region = _rest.rsplit(" ", 1)
    STATE_FIPS[_fips] = (_ab, _name, _region)

ABBREV_TO_FIPS = {v[0]: k for k, v in STATE_FIPS.items()}
CENSUS_REGIONS = ("Northeast", "Midwest", "South", "West")

# Census divisions (U.S. Census Bureau, "Census Regions and Divisions of the United States").
DIVISIONS: dict[str, tuple[str, tuple[str, ...]]] = {
    "New England": ("Northeast", ("CT", "ME", "MA", "NH", "RI", "VT")),
    "Middle Atlantic": ("Northeast", ("NJ", "NY", "PA")),
    "East North Central": ("Midwest", ("IL", "IN", "MI", "OH", "WI")),
    "West North Central": ("Midwest", ("IA", "KS", "MN", "MO", "NE", "ND", "SD")),
    "South Atlantic": ("South", ("DE", "DC", "FL", "GA", "MD", "NC", "SC", "VA", "WV")),
    "East South Central": ("South", ("AL", "KY", "MS", "TN")),
    "West South Central": ("South", ("AR", "LA", "OK", "TX")),
    "Mountain": ("West", ("AZ", "CO", "ID", "MT", "NV", "NM", "UT", "WY")),
    "Pacific": ("West", ("AK", "CA", "HI", "OR", "WA")),
}
STATE_DIVISION: dict[str, str] = {ab: div for div, (_r, abs_) in DIVISIONS.items() for ab in abs_}


def region_code(region: str) -> str:
    return f"R-{region}"


def division_code(division: str) -> str:
    return f"D-{division}"
