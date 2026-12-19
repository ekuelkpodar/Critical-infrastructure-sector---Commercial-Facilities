"""Educational financial calculators for commercial property and hospitality operations.

Every calculator is a pure function of the inputs the user supplies. The worked examples use round, fictional
numbers chosen to make the arithmetic easy to follow: they are not market benchmarks, and no calculator ships
with "typical" market values, because those come from proprietary sources the Atlas does not redistribute.

Each calculator declares: formula (plain text), inputs with units and bounds, a worked example, interpretation
notes and limitations. ``sensitivity`` varies each input by a fixed percentage, one at a time, holding the others
at their entered values.
"""
from __future__ import annotations

import math
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

NOTICE = ("Educational calculator. Results depend entirely on your inputs; the worked example uses fictional round numbers, "
          "not market data. This is not investment, lending, valuation or accounting advice.")


class CalculatorError(ValueError):
    """Raised when inputs make a result undefined (for example a zero denominator)."""


@dataclass(frozen=True)
class Input:
    key: str
    label: str
    unit: str
    min: float
    max: float
    example: float
    step: float = 1.0
    help: str = ""


@dataclass(frozen=True)
class Calculator:
    slug: str
    name: str
    category: str
    formula: str
    output_label: str
    output_unit: str
    inputs: tuple[Input, ...]
    fn: Callable[[dict[str, float]], float]
    interpretation: str
    limitations: str
    related: tuple[str, ...] = field(default_factory=tuple)
    cash_flows: bool = False  # NPV / IRR take a list of cash flows in addition to scalar inputs


def _div(a: float, b: float, what: str) -> float:
    if b == 0:
        raise CalculatorError(f"{what} is zero, so the ratio is undefined.")
    return a / b


def npv(rate: float, flows: list[float]) -> float:
    """Net present value; flows[0] occurs now (t=0), flows[t] at the end of period t. `rate` is a decimal."""
    if rate <= -1:
        raise CalculatorError("The discount rate must be greater than -100%.")
    return sum(cf / (1 + rate) ** t for t, cf in enumerate(flows))


def irr(flows: list[float], lo: float = -0.99, hi: float = 10.0, tol: float = 1e-10, max_iter: int = 500) -> float:
    """Internal rate of return by bisection on a bracketing interval. Raises if no sign change exists.

    Bisection is slower than Newton's method but cannot diverge; with conventional cash flows (one sign change)
    the IRR is unique. With several sign changes there can be several IRRs - the function reports the one in the
    bracket and the API warns that the result may not be unique.
    """
    if not flows or all(cf >= 0 for cf in flows) or all(cf <= 0 for cf in flows):
        raise CalculatorError("IRR needs at least one negative and one positive cash flow.")
    # Scan a grid for the first bracketing interval, so cash flows with two roots (both ends of the full range
    # having the same sign) are still solved; the lowest root is reported.
    grid = [lo + (hi - lo) * (i / 2000) ** 2 for i in range(2001)]
    prev_r, prev_f = grid[0], npv(grid[0], flows)
    for r in grid[1:]:
        f = npv(r, flows)
        if prev_f == 0:
            return prev_r
        if prev_f * f < 0:
            lo, hi, f_lo = prev_r, r, prev_f
            break
        prev_r, prev_f = r, f
    else:
        raise CalculatorError("No IRR between -99% and 1,000% for these cash flows.")
    for _ in range(max_iter):
        mid = (lo + hi) / 2
        f_mid = npv(mid, flows)
        if abs(f_mid) < tol or (hi - lo) / 2 < tol:
            return mid
        if f_lo * f_mid < 0:
            hi = mid
        else:
            lo, f_lo = mid, f_mid
    return (lo + hi) / 2


def sign_changes(flows: list[float]) -> int:
    signs = [cf > 0 for cf in flows if cf != 0]
    return sum(1 for a, b in zip(signs, signs[1:]) if a != b)


USD = "USD"
PCT = "%"

CALCULATORS: dict[str, Calculator] = {c.slug: c for c in [
    Calculator(
        "noi", "Net operating income (NOI)", "Property income",
        "NOI = (potential gross income - vacancy and credit loss + other income) - operating expenses",
        "Net operating income", USD,
        (Input("potential_gross_income", "Potential gross income", USD, 0, 1e10, 1_000_000, 1000, "Rent if every unit were leased at scheduled rates for the year."),
         Input("vacancy_loss", "Vacancy and credit loss", USD, 0, 1e10, 80_000, 1000),
         Input("other_income", "Other income (parking, fees)", USD, 0, 1e10, 20_000, 1000),
         Input("operating_expenses", "Operating expenses", USD, 0, 1e10, 400_000, 1000, "Excludes debt service, depreciation, income tax and capital expenditure.")),
        lambda x: x["potential_gross_income"] - x["vacancy_loss"] + x["other_income"] - x["operating_expenses"],
        "NOI measures a property's operating profitability before financing and taxes. It is the numerator of cap rate and DSCR.",
        "Definitions of operating expense vary (reserves for replacement, management fees); compare NOI only when expenses are defined the same way.",
        ("cap-rate", "dscr", "oer")),
    Calculator(
        "cap-rate", "Capitalization rate", "Valuation",
        "Cap rate = NOI / property value x 100",
        "Capitalization rate", PCT,
        (Input("noi", "Net operating income (annual)", USD, -1e10, 1e10, 600_000, 1000),
         Input("value", "Property value or price", USD, 1, 1e11, 10_000_000, 10000)),
        lambda x: _div(x["noi"], x["value"], "Property value") * 100,
        "The unlevered first-year yield on a property's value. A higher cap rate means more income per dollar of value (often higher perceived risk or lower growth).",
        "A single-year snapshot: it ignores growth, capital expenditure, financing and the timing of cash flows. Use NPV or IRR for multi-year analysis.",
        ("noi", "npv", "irr")),
    Calculator(
        "cash-on-cash", "Cash-on-cash return", "Investment return",
        "Cash-on-cash = (NOI - annual debt service) / equity invested x 100",
        "Cash-on-cash return", PCT,
        (Input("noi", "Net operating income (annual)", USD, -1e10, 1e10, 600_000, 1000),
         Input("debt_service", "Annual debt service", USD, 0, 1e10, 400_000, 1000),
         Input("equity", "Equity invested", USD, 1, 1e11, 3_000_000, 10000)),
        lambda x: _div(x["noi"] - x["debt_service"], x["equity"], "Equity invested") * 100,
        "Pre-tax cash yield on the equity actually invested in a leveraged property for one year.",
        "Ignores principal paydown, appreciation, taxes and capital expenditure; one year only.",
        ("dscr", "ltv")),
    Calculator(
        "grm", "Gross rent multiplier", "Valuation",
        "GRM = property price / annual gross rental income",
        "Gross rent multiplier", "x",
        (Input("price", "Property price", USD, 1, 1e11, 2_400_000, 10000),
         Input("gross_rent", "Annual gross rental income", USD, 0, 1e10, 300_000, 1000)),
        lambda x: _div(x["price"], x["gross_rent"], "Annual gross rental income"),
        "How many years of gross rent equal the price. A quick screening ratio for similar properties in the same market.",
        "Ignores vacancy and operating expenses entirely, so two properties with the same GRM can have very different NOI.",
        ("cap-rate",)),
    Calculator(
        "dscr", "Debt service coverage ratio", "Financing",
        "DSCR = NOI / annual debt service",
        "Debt service coverage ratio", "x",
        (Input("noi", "Net operating income (annual)", USD, -1e10, 1e10, 600_000, 1000),
         Input("debt_service", "Annual debt service (principal + interest)", USD, 1, 1e10, 400_000, 1000)),
        lambda x: _div(x["noi"], x["debt_service"], "Annual debt service"),
        "Below 1.0 the property's income does not cover its loan payments. Lenders set their own minimum ratios in loan terms.",
        "Uses one year of NOI; lenders may adjust NOI (for example for reserves) before testing coverage.",
        ("noi", "ltv")),
    Calculator(
        "ltv", "Loan-to-value ratio", "Financing",
        "LTV = loan amount / property value x 100",
        "Loan-to-value", PCT,
        (Input("loan", "Loan amount", USD, 0, 1e11, 6_500_000, 10000),
         Input("value", "Appraised value", USD, 1, 1e11, 10_000_000, 10000)),
        lambda x: _div(x["loan"], x["value"], "Appraised value") * 100,
        "The share of the property's value financed by debt. Higher LTV means more leverage and less equity cushion if values fall.",
        "Depends on the appraisal used; values move over the life of the loan while the balance amortises.",
        ("dscr", "cash-on-cash")),
    Calculator(
        "occupancy", "Occupancy rate", "Operations",
        "Occupancy = occupied units (or room-nights, or square feet) / available units x 100",
        "Occupancy rate", PCT,
        (Input("occupied", "Occupied units, room-nights or square feet", "units", 0, 1e10, 7_300, 1),
         Input("available", "Available units, room-nights or square feet", "units", 1, 1e10, 9_125, 1)),
        lambda x: _div(x["occupied"], x["available"], "Available units") * 100,
        "Share of capacity in use over the period. For hotels use room-nights sold over room-nights available.",
        "Physical occupancy differs from economic occupancy (rent actually collected); use the same unit for numerator and denominator.",
        ("vacancy", "revpar")),
    Calculator(
        "vacancy", "Vacancy rate", "Operations",
        "Vacancy = vacant units (or square feet) / total units x 100",
        "Vacancy rate", PCT,
        (Input("vacant", "Vacant units or square feet", "units", 0, 1e10, 12_000, 1),
         Input("total", "Total units or rentable square feet", "units", 1, 1e10, 150_000, 1)),
        lambda x: _div(x["vacant"], x["total"], "Total units") * 100,
        "Share of space not leased or not occupied at a point in time; the complement of physical occupancy.",
        "Leased-but-dark space and sublease space are treated differently by different reporters.",
        ("occupancy", "noi")),
    Calculator(
        "adr", "Average daily rate (ADR)", "Hospitality",
        "ADR = room revenue / room-nights sold",
        "Average daily rate", USD,
        (Input("room_revenue", "Room revenue for the period", USD, 0, 1e10, 1_168_000, 100),
         Input("rooms_sold", "Room-nights sold", "room-nights", 1, 1e9, 7_300, 1)),
        lambda x: _div(x["room_revenue"], x["rooms_sold"], "Room-nights sold"),
        "Average revenue earned per occupied room-night.",
        "Excludes food, beverage and other revenue; complimentary rooms are handled differently by different operators.",
        ("revpar", "occupancy")),
    Calculator(
        "revpar", "Revenue per available room (RevPAR)", "Hospitality",
        "RevPAR = room revenue / room-nights available  (= ADR x occupancy)",
        "RevPAR", USD,
        (Input("room_revenue", "Room revenue for the period", USD, 0, 1e10, 1_168_000, 100),
         Input("rooms_available", "Room-nights available", "room-nights", 1, 1e9, 9_125, 1)),
        lambda x: _div(x["room_revenue"], x["rooms_available"], "Room-nights available"),
        "Combines price and occupancy into one measure of how well available room inventory is monetised.",
        "Says nothing about cost or profit; compare with GOPPAR for profitability.",
        ("adr", "occupancy")),
    Calculator(
        "sales-per-sqft", "Sales per square foot", "Retail",
        "Sales per sq ft = annual net sales / selling area (sq ft)",
        "Sales per square foot", USD,
        (Input("sales", "Annual net sales", USD, 0, 1e11, 2_500_000, 1000),
         Input("area", "Selling area", "sq ft", 1, 1e8, 5_000, 10)),
        lambda x: _div(x["sales"], x["area"], "Selling area"),
        "Space productivity of a store, used to compare stores of different sizes.",
        "Gross vs. selling area and online sales attributed to stores are defined differently by different retailers.",
        ("noi",)),
    Calculator(
        "oer", "Operating expense ratio", "Property income",
        "OER = operating expenses / effective gross income x 100",
        "Operating expense ratio", PCT,
        (Input("operating_expenses", "Operating expenses", USD, 0, 1e10, 400_000, 1000),
         Input("effective_gross_income", "Effective gross income", USD, 1, 1e10, 940_000, 1000)),
        lambda x: _div(x["operating_expenses"], x["effective_gross_income"], "Effective gross income") * 100,
        "Share of income consumed by operating costs. Track it over time for one property rather than across property types.",
        "Lease structure matters: in net leases tenants pay many expenses directly, so the landlord's OER is lower.",
        ("noi",)),
    Calculator(
        "energy-cost-per-sqft", "Energy cost per square foot", "Building performance",
        "Energy cost per sq ft = annual energy cost / gross floor area (sq ft)",
        "Energy cost per square foot", USD,
        (Input("energy_cost", "Annual energy cost (all fuels)", USD, 0, 1e10, 180_000, 100),
         Input("area", "Gross floor area", "sq ft", 1, 1e8, 100_000, 100)),
        lambda x: _div(x["energy_cost"], x["area"], "Gross floor area"),
        "A simple cost benchmark for tracking one building over time. Normalise for weather and operating hours before comparing buildings.",
        "Cost depends on tariffs as much as on consumption; energy use intensity (kBtu per sq ft) is the better efficiency measure. "
        "Public CBECS averages describe all commercial buildings and are not a target for a specific property.",
        ("noi", "oer")),
    Calculator(
        "npv", "Net present value", "Investment return",
        "NPV = sum over t of CF_t / (1 + r)^t,  t = 0..n  (CF_0 is usually the negative initial investment)",
        "Net present value", USD,
        (Input("rate", "Discount rate (per period)", PCT, -99, 100, 8, 0.25),),
        lambda x: npv(x["rate"] / 100, x["_flows"]),
        "Positive NPV means the cash flows are worth more than they cost at the chosen discount rate.",
        "Highly sensitive to the discount rate and the terminal (sale) value; the rate should reflect the risk of the cash flows.",
        ("irr", "cap-rate"), cash_flows=True),
    Calculator(
        "irr", "Internal rate of return", "Investment return",
        "IRR = the rate r at which NPV = sum CF_t / (1 + r)^t = 0",
        "Internal rate of return", PCT,
        (),
        lambda x: irr(x["_flows"]) * 100,
        "The per-period return implied by the cash flows. Compare it with the return you require for the risk.",
        "Can be non-unique when cash flows change sign more than once, and assumes interim cash is reinvested at the IRR.",
        ("npv",), cash_flows=True),
]}

EXAMPLE_FLOWS = [-10_000_000, 650_000, 670_000, 690_000, 710_000, 11_500_000]


def _validate(calc: Calculator, values: dict[str, Any], flows: list[float] | None) -> dict[str, float]:
    x: dict[str, float] = {}
    for inp in calc.inputs:
        raw = values.get(inp.key, inp.example)
        try:
            v = float(raw)
        except (TypeError, ValueError):
            raise CalculatorError(f"{inp.label} must be a number.") from None
        if not math.isfinite(v) or v < inp.min or v > inp.max:
            raise CalculatorError(f"{inp.label} must be between {inp.min:g} and {inp.max:g}.")
        x[inp.key] = v
    if calc.cash_flows:
        fl = EXAMPLE_FLOWS if flows is None else flows
        if not 2 <= len(fl) <= 60:
            raise CalculatorError("Enter between 2 and 60 cash flows.")
        if any(not isinstance(c, (int, float)) or not math.isfinite(c) or abs(c) > 1e12 for c in fl):
            raise CalculatorError("Cash flows must be finite numbers no larger than 1 trillion.")
        x["_flows"] = [float(c) for c in fl]  # type: ignore[assignment]
    return x


def compute(slug: str, values: dict[str, Any] | None = None, flows: list[float] | None = None) -> dict[str, Any]:
    calc = CALCULATORS.get(slug)
    if calc is None:
        raise KeyError(slug)
    x = _validate(calc, values or {}, flows)
    result = calc.fn(x)
    warnings = []
    if calc.cash_flows and sign_changes(x["_flows"]) > 1:  # type: ignore[arg-type]
        warnings.append("The cash flows change sign more than once, so more than one IRR may exist.")
    if slug == "dscr" and result < 1:
        warnings.append("DSCR below 1.0: income does not cover debt service.")
    if slug in ("occupancy", "vacancy", "ltv") and result > 100:
        warnings.append("The result exceeds 100%; check that numerator and denominator use the same unit.")
    return {"slug": slug, "value": result, "unit": calc.output_unit, "label": calc.output_label,
            "inputs": {k: v for k, v in x.items() if k != "_flows"}, "cash_flows": x.get("_flows"), "warnings": warnings, "notice": NOTICE}


def sensitivity(slug: str, values: dict[str, Any] | None = None, flows: list[float] | None = None, pct: float = 10.0) -> dict[str, Any]:
    """One-at-a-time sensitivity: each scalar input (and, for NPV/IRR, all cash flows after t=0 together) moves by +/- pct%."""
    calc = CALCULATORS[slug]
    base_x = _validate(calc, values or {}, flows)
    base = calc.fn(base_x)
    rows = []

    def run(mod: dict[str, Any]) -> float | None:
        try:
            return calc.fn(base_x | mod)
        except CalculatorError:
            return None

    for inp in calc.inputs:
        v = base_x[inp.key]
        lo, hi = v * (1 - pct / 100), v * (1 + pct / 100)
        rows.append({"input": inp.key, "label": inp.label, "low_input": lo, "high_input": hi,
                     "low": run({inp.key: lo}), "high": run({inp.key: hi})})
    if calc.cash_flows:
        fl = base_x["_flows"]
        scale = lambda f: [fl[0]] + [c * f for c in fl[1:]]  # noqa: E731
        rows.append({"input": "_inflows", "label": "Cash flows after the initial period", "low_input": None, "high_input": None,
                     "low": run({"_flows": scale(1 - pct / 100)}), "high": run({"_flows": scale(1 + pct / 100)})})
    rows.sort(key=lambda r: -abs((r["high"] or base) - (r["low"] or base)))
    return {"slug": slug, "base": base, "percent": pct, "rows": rows,
            "method": f"Each input is moved {pct:g}% down and up while the others stay at their entered values."}


def describe(calc: Calculator) -> dict[str, Any]:
    example = compute(calc.slug)
    return {"slug": calc.slug, "name": calc.name, "category": calc.category, "formula": calc.formula,
            "output": {"label": calc.output_label, "unit": calc.output_unit},
            "inputs": [{"key": i.key, "label": i.label, "unit": i.unit, "min": i.min, "max": i.max, "step": i.step, "example": i.example, "help": i.help}
                       for i in calc.inputs],
            "cash_flows": calc.cash_flows, "example_cash_flows": EXAMPLE_FLOWS if calc.cash_flows else None,
            "worked_example": {"inputs": example["inputs"], "cash_flows": example["cash_flows"], "value": example["value"],
                               "note": "Fictional round numbers chosen to make the arithmetic easy to follow; not market data."},
            "interpretation": calc.interpretation, "limitations": calc.limitations, "related": list(calc.related)}
