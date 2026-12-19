"""Public interactive endpoints: simulations, financial calculators and the assistant. Stateless apart from a run log of simulation parameters."""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy import select

from atlas_analytics import finance
from atlas_research import assistant as assistant_mod
from atlas_simulation.models import MODELS, compare, parameter_schema, run_model, sensitivity
from sector_core import models as m
from sector_core.disclosure import public_filter

from ..deps import Db, strict_limit

router = APIRouter()


@router.get("/simulations", tags=["simulation"])
def simulations(db: Db) -> dict:
    out = []
    for rec in db.scalars(select(m.SimulationModel).where(public_filter(m.SimulationModel)).order_by(m.SimulationModel.id)):
        if rec.slug in MODELS:
            out.append({"slug": rec.slug, "name": rec.name, "category": rec.category, "summary": rec.summary, "details": rec.details,
                        "classification": rec.classification, "parameters": parameter_schema(rec.slug)})
    return {"models": out,
            "notice": ("All simulations are synthetic and illustrative. They run on fictional systems with abstract or user-supplied inputs and make no "
                       "statement about, or prediction for, any real facility, company, event or market."),
            "methods_available": ["Monte Carlo simulation", "System dynamics", "Discrete-event simulation (queueing)", "Reliability modeling (Weibull)",
                                  "Network science (random-failure percolation)", "Sensitivity analysis", "Scenario comparison with common random numbers"],
            "methods_planned": ["Agent-based modeling", "Time-series forecasting on ingested series"]}


class RunRequest(BaseModel):
    params: dict[str, Any] = Field(default_factory=dict)
    seed: int = Field(42, ge=0, le=2**31 - 1)


@router.post("/simulations/{slug}/run", tags=["simulation"], dependencies=[Depends(strict_limit("sim", 40))])
def simulate(slug: str, req: RunRequest, db: Db) -> dict:
    if slug not in MODELS:
        raise HTTPException(404, "Unknown model")
    try:
        result = run_model(slug, req.params, req.seed)
    except ValidationError as exc:
        raise HTTPException(422, [{"field": ".".join(str(x) for x in e["loc"]), "message": e["msg"]} for e in exc.errors()])
    db.add(m.SimulationRun(model_slug=slug, params=result["params"], seed=req.seed, summary={"headline": result["headline"]}))
    db.commit()
    return result


@router.post("/simulations/{slug}/sensitivity", tags=["simulation"], dependencies=[Depends(strict_limit("sens", 10))])
def simulate_sensitivity(slug: str, req: RunRequest) -> dict:
    if slug not in MODELS:
        raise HTTPException(404, "Unknown model")
    try:
        return sensitivity(slug, req.params, req.seed)
    except ValidationError as exc:
        raise HTTPException(422, [{"field": ".".join(str(x) for x in e["loc"]), "message": e["msg"]} for e in exc.errors()])


class CompareRequest(BaseModel):
    scenarios: list[dict[str, Any]] = Field(..., min_length=2, max_length=4)
    seed: int = Field(42, ge=0, le=2**31 - 1)


@router.post("/simulations/{slug}/compare", tags=["simulation"], dependencies=[Depends(strict_limit("cmp", 10))])
def simulate_compare(slug: str, req: CompareRequest) -> dict:
    """Run 2-4 parameter sets with the same random numbers, so differences come from the parameters, not from noise."""
    if slug not in MODELS:
        raise HTTPException(404, "Unknown model")
    try:
        return compare(slug, req.scenarios, req.seed)
    except ValidationError as exc:
        raise HTTPException(422, [{"field": ".".join(str(x) for x in e["loc"]), "message": e["msg"]} for e in exc.errors()])


# ----------------------------------------------------------------------------- calculators
@router.get("/calculators", tags=["calculators"])
def calculators() -> dict:
    return {"calculators": [finance.describe(c) for c in finance.CALCULATORS.values()], "notice": finance.NOTICE}


class CalcRequest(BaseModel):
    inputs: dict[str, float] = Field(default_factory=dict)
    cash_flows: list[float] | None = Field(None, max_length=60)
    sensitivity_percent: float = Field(10.0, gt=0, le=50)


@router.post("/calculators/{slug}", tags=["calculators"])
def calculate(slug: str, req: CalcRequest) -> dict:
    if slug not in finance.CALCULATORS:
        raise HTTPException(404, "Unknown calculator")
    try:
        result = finance.compute(slug, req.inputs, req.cash_flows)
        result["sensitivity"] = finance.sensitivity(slug, req.inputs, req.cash_flows, req.sensitivity_percent)
    except finance.CalculatorError as exc:
        raise HTTPException(422, str(exc))
    return result


class AskRequest(BaseModel):
    question: str = Field(..., min_length=3, max_length=assistant_mod.MAX_QUESTION)
    mode: str = Field("beginner", pattern="^(beginner|advanced)$")
    retrieval: str = Field("hybrid", pattern="^(hybrid|tfidf|keyword)$")


@router.get("/assistant/status", tags=["assistant"])
def assistant_status() -> dict:
    gen = assistant_mod.generative_available()
    return {"name": "Applied Insight Commercial Facilities Assistant", "mode": "generative" if gen else "extractive", "generative": gen,
            "retrieval_methods": ["hybrid", "tfidf", "keyword"], "read_only": True,
            "description": ("Answers are written by an AI model from retrieved Atlas passages and cite them." if gen else
                            "No AI model is configured. The assistant retrieves and shows the most relevant Atlas passages with their sources."),
            "examples": ["What is the Commercial Facilities Sector?", "What are the eight subsectors?", "How do hotels protect payment card data?",
                         "What is a building management system?", "What did investigators learn from the Astroworld crowd crush?",
                         "How does the sector depend on the Energy Sector?", "What is the difference between an establishment and a firm?",
                         "What regulations apply to accessibility in public accommodations?"]}


@router.post("/assistant/ask", tags=["assistant"], dependencies=[Depends(strict_limit("ask", 12))])
def ask(req: AskRequest, db: Db) -> dict:
    return assistant_mod.answer(db, req.question, req.mode, req.retrieval)
