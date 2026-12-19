"""Synthetic, educational models for the Commercial Facilities Simulation Laboratory.

Every model runs on fictional, abstract systems: a fictional hotel, store network, building, venue or
portfolio. Nothing references a real facility, company, location or network, and no model searches for
"best" things to disrupt: disruptions are exogenous random events, and the levers offered to the user are
defensive or managerial (inventory, diversification, redundancy, maintenance, staffing, efficiency,
recovery planning). Results are illustrative, not predictions.

Every model is seeded (same parameters + seed = same result), every parameter is bounded, and each returns
`time`, `series` (bands p5/p50/p95/mean across Monte Carlo runs where stochastic), `summary` and a single
`headline` number used by sensitivity analysis and scenario comparison.
"""
from __future__ import annotations

import math
from typing import Any

import networkx as nx
import numpy as np
import simpy
from pydantic import BaseModel, Field


def _band(a: np.ndarray, digits: int = 2) -> dict[str, list[float]]:
    """Percentile band across runs (axis 0) for each time step."""
    p5, p50, p95 = np.percentile(a, [5, 50, 95], axis=0)
    return {"p5": np.round(p5, digits).tolist(), "p50": np.round(p50, digits).tolist(), "p95": np.round(p95, digits).tolist(),
            "mean": np.round(a.mean(axis=0), digits).tolist()}


def _stat(a: np.ndarray, digits: int = 3) -> dict[str, float]:
    return {"mean": round(float(a.mean()), digits), "p5": round(float(np.percentile(a, 5)), digits),
            "p95": round(float(np.percentile(a, 95)), digits)}


def _lognormal(rng: np.random.Generator, mean: float, sigma: float, size: int) -> np.ndarray:
    mu = math.log(max(mean, 1e-9)) - sigma**2 / 2
    return rng.lognormal(mu, sigma, size=size)


# =========================================================================== 1. Supply chain resilience
class SupplyChainParams(BaseModel):
    horizon_days: int = Field(120, ge=30, le=365, title="Horizon (days)")
    runs: int = Field(400, ge=50, le=2000, title="Monte Carlo runs")
    demand_variability: float = Field(0.15, ge=0, le=0.5, title="Daily demand variability (coefficient of variation)")
    supplier_capacity_margin: float = Field(0.10, ge=0, le=1, title="Supplier capacity above average demand (share)")
    safety_stock_days: float = Field(5, ge=0, le=60, title="Safety stock (days of demand)")
    disruption_probability: float = Field(0.8, ge=0, le=1, title="Probability a disruption occurs in the horizon")
    disruption_depth: float = Field(0.6, ge=0, le=1, title="Share of primary supply lost during a disruption")
    disruption_duration_mean: float = Field(18, ge=1, le=120, title="Average disruption length (days)")
    lead_time_days: float = Field(4, ge=0, le=30, title="Replenishment lead time (days)")
    supplier_diversification: float = Field(0.0, ge=0, le=0.8, title="Share sourced from an unaffected alternate supplier")
    alternate_surge_capacity: float = Field(0.0, ge=0, le=1, title="Alternate supplier surge capacity (share of demand)")
    recovery_planning: float = Field(0.0, ge=0, le=1, title="Recovery planning maturity (0 none - 1 rehearsed)")


def supply_chain_resilience(p: SupplyChainParams, seed: int) -> dict[str, Any]:
    """Monte Carlo of a fictional store network replenished from one primary supplier."""
    rng = np.random.default_rng(seed)
    n, T, mean_demand = p.runs, p.horizon_days, 100.0
    capacity = mean_demand * (1 + p.supplier_capacity_margin)
    primary_cap = capacity * (1 - p.supplier_diversification)
    second_cap = capacity * p.supplier_diversification
    surge = mean_demand * p.alternate_surge_capacity
    target = p.safety_stock_days * mean_demand
    occurs = rng.random(n) < p.disruption_probability
    start = rng.integers(10, max(11, T // 2), size=n)
    duration = np.maximum(1, _lognormal(rng, p.disruption_duration_mean, 0.5, n) * (1 - 0.4 * p.recovery_planning))
    ramp = np.maximum(1.0, duration * 0.25)
    depth = np.where(occurs, np.clip(rng.normal(p.disruption_depth, 0.08, size=n), 0, 1), 0.0)
    lag = max(0, int(round(p.lead_time_days)))
    pipeline = np.zeros((n, lag + 1))
    pipeline[:, :] = mean_demand
    inventory = np.full(n, target)
    inv_h, unmet_h, sup_h = (np.empty((n, T)) for _ in range(3))
    demand_total = np.zeros(n)
    for t in range(T):
        demand = np.maximum(0, rng.normal(mean_demand, mean_demand * p.demand_variability, size=n))
        since = t - start
        active = (since >= 0) & (since < duration)
        ramping = (since >= duration) & (since < duration + ramp)
        loss = np.where(active, depth, np.where(ramping, depth * (1 - (since - duration) / ramp), 0.0))
        surge_now = np.where((since >= 3) & (active | ramping) & occurs, surge, 0.0)
        available = primary_cap * (1 - loss) + second_cap + surge_now
        arriving = pipeline[:, 0].copy()
        on_hand = inventory + arriving
        shipped = np.minimum(on_hand, demand)
        inventory = on_hand - shipped
        order = np.minimum(available, demand + np.maximum(0, target - inventory))
        pipeline = np.concatenate([pipeline[:, 1:], order[:, None]], axis=1) if lag else order[:, None]
        inv_h[:, t], unmet_h[:, t], sup_h[:, t] = inventory, demand - shipped, arriving
        demand_total += demand
    unmet_total = unmet_h.sum(axis=1)
    fill = 1 - unmet_total / demand_total
    stockout_days = (unmet_h > 1e-6).sum(axis=1)
    return {
        "time": list(range(T)), "time_label": "Day",
        "series": {"inventory": _band(inv_h), "lost_sales": _band(unmet_h), "deliveries": _band(sup_h)},
        "summary": {"fill_rate": _stat(fill, 4), "stockout_days": _stat(stockout_days.astype(float), 1),
                    "probability_of_any_stockout": round(float((stockout_days > 0).mean()), 3),
                    "total_lost_sales": _stat(unmet_total, 0),
                    "disruption_duration_days": _stat(duration[occurs], 1) if occurs.any() else None},
        "headline": {"label": "Average fill rate", "value": round(float(fill.mean()) * 100, 2), "unit": "%"},
        "units": "abstract units per day (average demand = 100)",
    }


# =========================================================================== 2. Retail inventory dynamics
class RetailInventoryParams(BaseModel):
    horizon_days: int = Field(120, ge=30, le=365, title="Horizon (days)")
    promotion_lift_pct: float = Field(40, ge=0, le=200, title="Promotion demand lift (%)")
    promotion_start_day: int = Field(20, ge=1, le=200, title="Promotion starts on day")
    promotion_days: int = Field(14, ge=1, le=60, title="Promotion length (days)")
    delivery_delay: float = Field(6, ge=1, le=30, title="Delivery delay from the distribution center (days)")
    adjustment_time: float = Field(4, ge=1, le=30, title="Time to correct an inventory gap (days)")
    supply_line_weight: float = Field(0.3, ge=0, le=1, title="Attention paid to orders already in transit (0-1)")
    desired_cover_days: float = Field(7, ge=1, le=30, title="Desired shelf and backroom cover (days of demand)")
    forecast_smoothing: float = Field(5, ge=1, le=30, title="Demand forecast smoothing time (days)")
    forecast_visibility: float = Field(0.0, ge=0, le=1, title="Promotion shared with replenishment in advance (0-1)")


def retail_inventory(p: RetailInventoryParams, seed: int) -> dict[str, Any]:
    """System dynamics of store replenishment around a promotion (bullwhip effect). Deterministic."""
    dt, base = 0.25, 100.0
    steps = int(p.horizon_days / dt)
    inventory, supply_line, forecast = p.desired_cover_days * base, p.delivery_delay * base, base
    lift = 1 + p.promotion_lift_pct / 100
    t_out, inv_o, ord_o, dem_o, lost_o = [], [], [], [], []
    lost_total = demand_total = 0.0
    for i in range(steps):
        t = i * dt
        in_promo = p.promotion_start_day <= t < p.promotion_start_day + p.promotion_days
        demand = base * lift if in_promo else base
        # Advance visibility: replenishment plans for part of the lift one delivery delay ahead.
        ahead = p.promotion_start_day - p.delivery_delay <= t < p.promotion_start_day + p.promotion_days - p.delivery_delay
        planned = base * (lift - 1) * p.forecast_visibility if ahead else 0.0
        desired_inv = p.desired_cover_days * forecast
        desired_sl = p.delivery_delay * forecast
        orders = max(0.0, forecast + planned + (desired_inv - inventory) / p.adjustment_time
                     + p.supply_line_weight * (desired_sl - supply_line) / p.adjustment_time)
        arrivals = supply_line / p.delivery_delay
        sales = min(demand, inventory / dt + arrivals)
        lost = demand - sales
        lost_total += lost * dt
        demand_total += demand * dt
        if i % int(1 / dt) == 0:
            t_out.append(int(t)); inv_o.append(round(inventory, 2)); ord_o.append(round(orders, 2))
            dem_o.append(round(demand, 2)); lost_o.append(round(lost, 2))
        inventory += (arrivals - sales) * dt
        supply_line += (orders - arrivals) * dt
        forecast += (demand - forecast) / p.forecast_smoothing * dt
    peak_order = max(ord_o)
    amplification = (peak_order - base) / (base * (lift - 1)) if p.promotion_lift_pct > 0 else None
    return {
        "time": t_out, "time_label": "Day",
        "series": {"inventory": {"mean": inv_o}, "orders": {"mean": ord_o}, "demand": {"mean": dem_o}, "lost_sales": {"mean": lost_o}},
        "summary": {"peak_orders": round(peak_order, 1), "minimum_inventory": round(min(inv_o), 1), "maximum_inventory": round(max(inv_o), 1),
                    "inventory_swing": round(max(inv_o) - min(inv_o), 1), "total_lost_sales": round(lost_total, 1),
                    "service_level_pct": round(100 * (1 - lost_total / demand_total), 2),
                    "order_amplification": round(amplification, 2) if amplification is not None else None},
        "headline": {"label": "Order amplification (peak order increase / demand increase)",
                     "value": round(amplification, 2) if amplification is not None else None, "unit": "x"},
        "units": "abstract units (base demand = 100 per day)", "deterministic": True,
    }


# =========================================================================== 3. Hotel revenue
class HotelRevenueParams(BaseModel):
    rooms: int = Field(200, ge=20, le=2000, title="Rooms in the fictional hotel")
    horizon_days: int = Field(90, ge=30, le=365, title="Horizon (nights)")
    runs: int = Field(300, ge=50, le=2000, title="Monte Carlo runs")
    base_demand_share: float = Field(0.80, ge=0.1, le=1.5, title="Average unconstrained demand (share of rooms)")
    seasonality_amplitude: float = Field(0.15, ge=0, le=0.5, title="Seasonality amplitude (share)")
    weekend_effect: float = Field(0.10, ge=-0.3, le=0.3, title="Weekend demand effect (share)")
    demand_variability: float = Field(0.12, ge=0, le=0.5, title="Night-to-night demand variability (CV)")
    base_rate: float = Field(160, ge=40, le=1000, title="Base room rate (illustrative currency units)")
    price_elasticity: float = Field(-1.2, ge=-3, le=0, title="Price elasticity of demand")
    rate_adjustment: float = Field(0.0, ge=-0.3, le=0.3, title="Rate change versus base (share)")
    cancellation_rate: float = Field(0.08, ge=0, le=0.4, title="Cancellation and no-show rate")
    overbooking_pct: float = Field(0.0, ge=0, le=0.15, title="Overbooking allowance (share of rooms)")
    walk_cost: float = Field(250, ge=0, le=2000, title="Cost of relocating a guest who cannot be housed")
    demand_shock_depth: float = Field(0.0, ge=0, le=0.9, title="Demand shock depth (e.g. event cancellation)")
    demand_shock_days: int = Field(0, ge=0, le=120, title="Demand shock length (nights)")
    channel_diversification: float = Field(0.3, ge=0, le=1, title="Channel diversification (cushions demand shocks)")


def hotel_revenue(p: HotelRevenueParams, seed: int) -> dict[str, Any]:
    rng = np.random.default_rng(seed)
    n, T = p.runs, p.horizon_days
    rate = p.base_rate * (1 + p.rate_adjustment)
    price_factor = (1 + p.rate_adjustment) ** p.price_elasticity
    days = np.arange(T)
    season = 1 + p.seasonality_amplitude * np.sin(2 * np.pi * days / 365.0)
    weekend = 1 + p.weekend_effect * np.isin(days % 7, (4, 5))
    mean_demand = p.rooms * p.base_demand_share * season * weekend * price_factor
    shock_start = T // 3
    shock = np.ones(T)
    if p.demand_shock_days and p.demand_shock_depth:
        shock[shock_start:shock_start + p.demand_shock_days] = 1 - p.demand_shock_depth * (1 - 0.5 * p.channel_diversification)
    demand = np.maximum(0, rng.normal(mean_demand * shock, mean_demand * shock * p.demand_variability, size=(n, T)))
    limit = p.rooms * (1 + p.overbooking_pct)
    booked = np.minimum(demand, limit)
    shows = rng.binomial(np.round(booked).astype(int), 1 - p.cancellation_rate)
    occupied = np.minimum(shows, p.rooms)
    walked = np.maximum(0, shows - p.rooms)
    occupancy = occupied / p.rooms
    room_revenue = occupied * rate
    revpar = room_revenue / p.rooms - walked * p.walk_cost / p.rooms
    total_rev = room_revenue.sum(axis=1)
    sold = occupied.sum(axis=1)
    adr = np.where(sold > 0, total_rev / np.maximum(sold, 1), 0.0)
    period_revpar = revpar.sum(axis=1) / T
    return {
        "time": days.tolist(), "time_label": "Night",
        "series": {"occupancy_pct": _band(occupancy * 100, 1), "revpar": _band(revpar, 2)},
        "summary": {"occupancy_pct": _stat(occupancy.mean(axis=1) * 100, 2), "adr": _stat(adr, 2), "revpar_net_of_walk_costs": _stat(period_revpar, 2),
                    "guests_walked_per_period": _stat(walked.sum(axis=1).astype(float), 1),
                    "nights_sold_out_share": round(float((occupied >= p.rooms).mean()), 3),
                    "identity_check": "RevPAR = occupancy x ADR (before walk costs)"},
        "headline": {"label": "Average RevPAR net of walk costs", "value": round(float(period_revpar.mean()), 2), "unit": "currency units"},
        "units": "fictional hotel; illustrative currency units",
    }


# =========================================================================== 4. Building energy
class BuildingEnergyParams(BaseModel):
    floor_area_sqft: float = Field(100_000, ge=5_000, le=2_000_000, title="Floor area (sq ft)")
    runs: int = Field(200, ge=20, le=1000, title="Weather scenarios (Monte Carlo)")
    heating_degree_days: float = Field(4500, ge=0, le=10_000, title="Annual heating degree days (65 F base)")
    cooling_degree_days: float = Field(1500, ge=0, le=6_000, title="Annual cooling degree days (65 F base)")
    weather_variability: float = Field(0.10, ge=0, le=0.4, title="Year-to-year weather variability (CV)")
    envelope_ua_per_sqft: float = Field(0.12, ge=0.03, le=0.4, title="Envelope heat-loss coefficient (Btu/h-F per sq ft)")
    heating_efficiency: float = Field(0.82, ge=0.5, le=4.0, title="Heating efficiency or COP")
    cooling_cop: float = Field(3.2, ge=1.5, le=7.0, title="Cooling COP")
    lighting_w_per_sqft: float = Field(0.9, ge=0.2, le=2.5, title="Lighting power density (W/sq ft)")
    plug_w_per_sqft: float = Field(0.8, ge=0.2, le=4.0, title="Plug and process load (W/sq ft)")
    operating_hours_per_week: float = Field(70, ge=20, le=168, title="Operating hours per week")
    controls_savings: float = Field(0.0, ge=0, le=0.4, title="Scheduling and controls savings (share of HVAC and lighting)")
    envelope_improvement: float = Field(0.0, ge=0, le=0.6, title="Envelope improvement (reduction in heat loss)")
    onsite_solar_share: float = Field(0.0, ge=0, le=0.6, title="On-site solar (share of electricity)")
    electricity_price: float = Field(0.13, ge=0.03, le=0.6, title="Electricity price (illustrative, per kWh)")
    fuel_price: float = Field(1.0, ge=0.2, le=5.0, title="Heating fuel price (illustrative, per therm)")


def building_energy(p: BuildingEnergyParams, seed: int) -> dict[str, Any]:
    """Annual degree-day energy balance of a fictional commercial building, by month, across weather scenarios."""
    rng = np.random.default_rng(seed)
    n = p.runs
    months = np.arange(12)
    hdd_shape = np.array([0.18, 0.15, 0.12, 0.07, 0.03, 0.005, 0.0, 0.0, 0.015, 0.06, 0.12, 0.17])
    cdd_shape = np.array([0.0, 0.0, 0.01, 0.03, 0.09, 0.17, 0.24, 0.22, 0.14, 0.07, 0.03, 0.0])
    hdd_shape, cdd_shape = hdd_shape / hdd_shape.sum(), cdd_shape / cdd_shape.sum()
    w = np.clip(rng.normal(1, p.weather_variability, size=(n, 1)), 0.4, 1.6)
    hdd = p.heating_degree_days * hdd_shape * w
    cdd = p.cooling_degree_days * cdd_shape * w * rng.normal(1, p.weather_variability / 2, size=(n, 1))
    ua = p.envelope_ua_per_sqft * p.floor_area_sqft * (1 - p.envelope_improvement)
    ctrl = 1 - p.controls_savings
    heat_btu = ua * hdd * 24 / p.heating_efficiency * ctrl
    cool_kwh = ua * np.maximum(cdd, 0) * 24 / p.cooling_cop / 3412.14 * ctrl * 1.6  # internal gains add to cooling load
    hours_month = p.operating_hours_per_week * 52 / 12
    light_kwh = np.full((n, 12), p.lighting_w_per_sqft * p.floor_area_sqft * hours_month / 1000 * ctrl)
    plug_kwh = np.full((n, 12), p.plug_w_per_sqft * p.floor_area_sqft * (hours_month + 0.3 * (730 - hours_month)) / 1000)
    elec_kwh = (cool_kwh + light_kwh + plug_kwh) * (1 - p.onsite_solar_share)
    total_kbtu = elec_kwh * 3.41214 + heat_btu / 1000
    annual_kbtu = total_kbtu.sum(axis=1)
    eui = annual_kbtu / p.floor_area_sqft
    cost = elec_kwh.sum(axis=1) * p.electricity_price + heat_btu.sum(axis=1) / 100_000 * p.fuel_price
    return {
        "time": (months + 1).tolist(), "time_label": "Month",
        "series": {"site_energy_kbtu": _band(total_kbtu, 0), "electricity_kwh": _band(elec_kwh, 0), "heating_kbtu": _band(heat_btu / 1000, 0)},
        "summary": {"site_eui_kbtu_per_sqft": _stat(eui, 2), "annual_energy_cost": _stat(cost, 0),
                    "energy_cost_per_sqft": _stat(cost / p.floor_area_sqft, 3),
                    "end_use_share_pct": {
                        "heating": round(float(heat_btu.sum() / 1000 / total_kbtu.sum() * 100), 1),
                        "cooling": round(float((cool_kwh * (1 - p.onsite_solar_share)).sum() * 3.41214 / total_kbtu.sum() * 100), 1),
                        "lighting": round(float((light_kwh * (1 - p.onsite_solar_share)).sum() * 3.41214 / total_kbtu.sum() * 100), 1),
                        "plug_and_process": round(float((plug_kwh * (1 - p.onsite_solar_share)).sum() * 3.41214 / total_kbtu.sum() * 100), 1)}},
        "headline": {"label": "Average site energy use intensity", "value": round(float(eui.mean()), 1), "unit": "kBtu/sq ft/yr"},
        "units": "fictional building; simplified degree-day model, not an energy audit",
    }


# =========================================================================== 5. Preventive maintenance
class MaintenanceParams(BaseModel):
    assets: int = Field(40, ge=5, le=300, title="Fictional equipment assets (chillers, AHUs, pumps...)")
    horizon_days: int = Field(365, ge=90, le=1095, title="Horizon (days)")
    runs: int = Field(200, ge=30, le=1000, title="Monte Carlo runs")
    mean_life_days: float = Field(400, ge=50, le=3000, title="Characteristic life without maintenance (days)")
    wear_out_shape: float = Field(2.2, ge=1.0, le=5.0, title="Wear-out shape (Weibull beta; 1 = random failures)")
    pm_interval_days: float = Field(120, ge=15, le=730, title="Preventive maintenance interval (days)")
    pm_effectiveness: float = Field(0.7, ge=0, le=1, title="Age restored by each PM visit (share)")
    condition_monitoring: float = Field(0.0, ge=0, le=0.9, title="Share of impending failures caught by condition monitoring")
    repair_days_mean: float = Field(4, ge=0.5, le=60, title="Average repair time after failure (days)")
    spare_parts_on_hand: float = Field(0.5, ge=0, le=1, title="Spare parts availability (shortens repairs)")
    pm_cost: float = Field(1, ge=0, le=50, title="Cost of one PM visit (relative units)")
    failure_cost: float = Field(12, ge=0, le=500, title="Cost of one failure incl. repair and disruption (relative units)")


def preventive_maintenance(p: MaintenanceParams, seed: int) -> dict[str, Any]:
    """Age-based Weibull failures with imperfect PM and condition monitoring, per fictional asset, per day."""
    rng = np.random.default_rng(seed)
    n, A, T = p.runs, p.assets, p.horizon_days
    beta, eta = p.wear_out_shape, p.mean_life_days / math.gamma(1 + 1 / p.wear_out_shape)
    age = rng.uniform(0, p.pm_interval_days, size=(n, A))
    down = np.zeros((n, A))
    phase = rng.uniform(0, p.pm_interval_days, size=(n, A))
    avail_h = np.empty((n, T))
    failures = np.zeros(n)
    pms = np.zeros(n)
    caught = np.zeros(n)
    repair_mean = p.repair_days_mean * (1 - 0.5 * p.spare_parts_on_hand)
    for t in range(T):
        up = down <= 0
        h = (beta / eta) * (np.maximum(age, 1e-6) / eta) ** (beta - 1)  # daily hazard
        fail = up & (rng.random((n, A)) < np.clip(h, 0, 1))
        detect = fail & (rng.random((n, A)) < p.condition_monitoring)
        real = fail & ~detect
        failures += real.sum(axis=1)
        caught += detect.sum(axis=1)
        down = np.where(real, np.maximum(1, rng.exponential(repair_mean, size=(n, A))), down)
        age = np.where(detect, age * (1 - p.pm_effectiveness), age)
        pm_due = up & (((t + phase) % p.pm_interval_days) < 1)
        pms += pm_due.sum(axis=1) + detect.sum(axis=1)
        age = np.where(pm_due, age * (1 - p.pm_effectiveness), age)
        age = np.where(real, 0.0, age + 1)
        down = np.maximum(0, down - 1)
        avail_h[:, t] = (down <= 0).mean(axis=1)
    availability = avail_h.mean(axis=1)
    cost = failures * p.failure_cost + pms * p.pm_cost
    return {
        "time": list(range(T)), "time_label": "Day",
        "series": {"availability_pct": _band(avail_h * 100, 2)},
        "summary": {"availability_pct": _stat(availability * 100, 3), "failures": _stat(failures, 1), "pm_visits": _stat(pms, 0),
                    "failures_avoided_by_monitoring": _stat(caught, 1), "maintenance_cost": _stat(cost, 0),
                    "mtbf_days_per_asset": _stat(A * T / np.maximum(failures, 1), 0)},
        "headline": {"label": "Average equipment availability", "value": round(float(availability.mean()) * 100, 3), "unit": "%"},
        "units": "fictional asset fleet; relative cost units",
    }


# =========================================================================== 6. Business continuity
class ContinuityParams(BaseModel):
    runs: int = Field(500, ge=50, le=3000, title="Monte Carlo runs")
    horizon_days: int = Field(60, ge=14, le=180, title="Horizon (days)")
    outage_days_mean: float = Field(7, ge=0.5, le=90, title="Average outage of the critical function (days)")
    outage_variability: float = Field(0.6, ge=0.1, le=1.2, title="Outage length variability (lognormal sigma)")
    impact_depth: float = Field(0.8, ge=0, le=1, title="Share of operations lost while the function is down")
    rto_days: float = Field(3, ge=0.5, le=60, title="Recovery time objective (days)")
    mtpd_days: float = Field(14, ge=1, le=120, title="Maximum tolerable period of disruption (days)")
    plan_tested: float = Field(0.0, ge=0, le=1, title="Continuity plan exercised (0 untested - 1 regularly exercised)")
    alternate_site_capacity: float = Field(0.0, ge=0, le=1, title="Alternate site or workaround capacity (share)")
    alternate_activation_days: float = Field(2, ge=0, le=30, title="Time to activate the alternate (days)")
    backup_restore_reliability: float = Field(0.7, ge=0, le=1, title="Probability backups restore cleanly")
    insurance_share: float = Field(0.0, ge=0, le=0.9, title="Share of lost operating income insured")


def business_continuity(p: ContinuityParams, seed: int) -> dict[str, Any]:
    """Resilience curve of a fictional facility after a disruption to a critical function."""
    rng = np.random.default_rng(seed)
    n, T, steps = p.runs, p.horizon_days, 4
    out = _lognormal(rng, p.outage_days_mean, p.outage_variability, n) * (1 - 0.35 * p.plan_tested)
    clean = rng.random(n) < p.backup_restore_reliability + (1 - p.backup_restore_reliability) * 0.5 * p.plan_tested
    out = np.where(clean, out, out * 1.8)
    activation = p.alternate_activation_days * (1 - 0.5 * p.plan_tested)
    t = np.arange(T * steps) / steps
    perf = np.ones((n, len(t)))
    start = 2.0
    for i in range(n):
        down = (t >= start) & (t < start + out[i])
        recover = (t >= start + out[i]) & (t < start + out[i] * 1.25)
        alt = np.where(t >= start + activation, p.alternate_site_capacity, 0.0)
        level_down = np.maximum(1 - p.impact_depth, alt)
        perf[i] = np.where(down, level_down, perf[i])
        ramp = level_down + (1 - level_down) * (t - start - out[i]) / max(out[i] * 0.25, 1e-6)
        perf[i] = np.where(recover, np.maximum(ramp, level_down), perf[i])
    loss = (1 - perf).sum(axis=1) / steps  # lost operating days
    recovered_at = out * 1.25
    within_rto = (out <= p.rto_days).mean()
    beyond_mtpd = ((out > p.mtpd_days) & (p.alternate_site_capacity < 0.5)).mean()
    return {
        "time": np.round(t, 2).tolist(), "time_label": "Day",
        "series": {"operating_capacity_pct": _band(perf * 100, 1)},
        "summary": {"lost_operating_days": _stat(loss, 2), "uninsured_lost_operating_days": _stat(loss * (1 - p.insurance_share), 2),
                    "time_to_full_recovery_days": _stat(recovered_at, 1), "probability_recovered_within_rto": round(float(within_rto), 3),
                    "probability_beyond_mtpd_without_workaround": round(float(beyond_mtpd), 3),
                    "resilience_index": round(float(perf.mean()), 4)},
        "headline": {"label": "Average lost operating days", "value": round(float(loss.mean()), 2), "unit": "days"},
        "units": "share of normal operating capacity of a fictional facility",
    }


# =========================================================================== 7. Synthetic network resilience
class NetworkResilienceParams(BaseModel):
    suppliers: int = Field(4, ge=2, le=8, title="Fictional suppliers")
    distribution_centers: int = Field(4, ge=2, le=10, title="Fictional distribution centers")
    service_providers: int = Field(5, ge=2, le=10, title="Fictional shared service providers (IT, payments, logistics)")
    facilities: int = Field(16, ge=4, le=40, title="Fictional facilities (stores, hotels, venues)")
    redundancy: float = Field(0.3, ge=0, le=1, title="Added redundancy (probability of an extra dependency path per node)")
    trials: int = Field(150, ge=30, le=800, title="Random trials per interruption level")


def _layered_network(rng: np.random.Generator, p: NetworkResilienceParams, extra: float) -> nx.DiGraph:
    g = nx.DiGraph()
    layers = [("S", "Supplier", p.suppliers), ("D", "Distribution center", p.distribution_centers),
              ("P", "Service provider", p.service_providers), ("F", "Facility", p.facilities)]
    names: list[list[str]] = []
    for li, (prefix, label, count) in enumerate(layers):
        row = [f"{prefix}{i + 1}" for i in range(count)]
        names.append(row)
        for i, nid in enumerate(row):
            g.add_node(nid, layer=li, label=f"{label} {i + 1}")
    for li in range(1, 4):
        for nid in names[li]:
            upstream = names[li - 1]
            first = upstream[int(rng.integers(len(upstream)))]
            g.add_edge(first, nid, base=True)
            for other in upstream:
                if other != first and rng.random() < extra / max(1, len(upstream) - 1) * 2:
                    g.add_edge(other, nid, base=False)
    for li in range(3):
        for nid in names[li]:
            if g.out_degree(nid) == 0:
                g.add_edge(nid, names[li + 1][int(rng.integers(len(names[li + 1])))], base=True)
    return g


def _served_curve(rng: np.random.Generator, g: nx.DiGraph, fractions: np.ndarray, trials: int) -> np.ndarray:
    edges = list(g.edges())
    sources = [n for n, d in g.nodes(data=True) if d["layer"] == 0]
    sinks = [n for n, d in g.nodes(data=True) if d["layer"] == 3]
    out = np.empty((trials, len(fractions)))
    for fi, f in enumerate(fractions):
        k = int(round(f * len(edges)))
        for tr in range(trials):
            keep = np.ones(len(edges), dtype=bool)
            if k:
                keep[rng.choice(len(edges), size=k, replace=False)] = False  # random, independent interruptions only
            h = nx.DiGraph()
            h.add_nodes_from(g.nodes())
            h.add_edges_from(e for e, kp in zip(edges, keep) if kp)
            reach: set[str] = set()
            for s in sources:
                reach |= nx.descendants(h, s)
            out[tr, fi] = sum(c in reach for c in sinks) / len(sinks)
    return out


def network_resilience(p: NetworkResilienceParams, seed: int) -> dict[str, Any]:
    rng = np.random.default_rng(seed)
    base = _layered_network(np.random.default_rng(seed), p, 0.0)
    redundant = _layered_network(np.random.default_rng(seed), p, p.redundancy)  # same seed: same backbone
    fractions = np.round(np.linspace(0, 0.6, 13), 2)
    cb = _served_curve(rng, base, fractions, p.trials)
    cr = _served_curve(rng, redundant, fractions, p.trials)
    at30 = int(np.argmin(np.abs(fractions - 0.3)))
    und = redundant.to_undirected()
    return {
        "time": fractions.tolist(), "time_label": "Share of dependency links interrupted at random",
        "series": {"baseline": _band(cb), "with_redundancy": _band(cr)},
        "network": {"nodes": [{"id": n, "label": d["label"], "layer": d["layer"]} for n, d in redundant.nodes(data=True)],
                    "edges": [{"source": a, "target": b, "added": not d["base"]} for a, b, d in redundant.edges(data=True)]},
        "summary": {"links_baseline": base.number_of_edges(), "links_with_redundancy": redundant.number_of_edges(),
                    "average_degree_with_redundancy": round(2 * und.number_of_edges() / und.number_of_nodes(), 2),
                    "facilities_served_at_30pct_baseline": _stat(cb[:, at30]), "facilities_served_at_30pct_with_redundancy": _stat(cr[:, at30]),
                    "improvement_at_30pct_points": round(float((cr[:, at30].mean() - cb[:, at30].mean()) * 100), 1)},
        "headline": {"label": "Facilities still served when 30% of links are interrupted (with redundancy)",
                     "value": round(float(cr[:, at30].mean()) * 100, 1), "unit": "%"},
        "units": "share of fictional facilities with at least one remaining dependency path",
    }


# =========================================================================== 8. Commercial real estate market
class CreMarketParams(BaseModel):
    horizon_quarters: int = Field(40, ge=8, le=120, title="Horizon (quarters)")
    runs: int = Field(300, ge=50, le=2000, title="Monte Carlo runs")
    initial_vacancy: float = Field(0.12, ge=0.01, le=0.5, title="Initial vacancy rate")
    natural_vacancy: float = Field(0.10, ge=0.02, le=0.3, title="Natural (equilibrium) vacancy rate")
    demand_growth_pct: float = Field(1.0, ge=-5, le=8, title="Trend space-demand growth (% per year)")
    demand_shock_pct: float = Field(-8, ge=-40, le=20, title="One-time demand shift (e.g. remote work) (%)")
    shock_quarter: int = Field(4, ge=1, le=100, title="Quarter of the demand shift")
    demand_volatility_pct: float = Field(1.0, ge=0, le=5, title="Quarterly demand volatility (%)")
    rent_adjustment_speed: float = Field(0.25, ge=0.02, le=1, title="Rent response to vacancy gap")
    construction_lag_quarters: int = Field(8, ge=1, le=20, title="Construction lag (quarters)")
    developer_response: float = Field(0.5, ge=0, le=2, title="New supply response to rent above replacement")
    conversion_rate_pct: float = Field(0.0, ge=0, le=3, title="Adaptive reuse of vacant space (% of stock per year)")
    operating_expense_ratio: float = Field(0.40, ge=0.1, le=0.8, title="Operating expense ratio")


def cre_market(p: CreMarketParams, seed: int) -> dict[str, Any]:
    """Stylised stock-flow office market (DiPasquale-Wheaton style) with a construction pipeline. Index units."""
    rng = np.random.default_rng(seed)
    n, Q, L = p.runs, p.horizon_quarters, p.construction_lag_quarters
    stock = np.full(n, 100.0)
    occupied = stock * (1 - p.initial_vacancy)
    demand = occupied.copy()
    rent = np.full(n, 100.0)
    pipeline = np.zeros((n, L))
    vac_h, rent_h, noi_h = (np.empty((n, Q)) for _ in range(3))
    g = p.demand_growth_pct / 400
    for q in range(Q):
        shock = p.demand_shock_pct / 100 if q == p.shock_quarter else 0.0
        demand = demand * (1 + g + shock + rng.normal(0, p.demand_volatility_pct / 100, n))
        stock = stock + pipeline[:, 0]
        pipeline = np.concatenate([pipeline[:, 1:], np.zeros((n, 1))], axis=1)
        vacant = np.maximum(stock - demand, 0)
        stock = stock - vacant * p.conversion_rate_pct / 400
        occupied = np.minimum(demand, stock)
        vacancy = 1 - occupied / stock
        rent = rent * (1 - p.rent_adjustment_speed * (vacancy - p.natural_vacancy))
        starts = np.maximum(0, p.developer_response * (rent / 100 - 1)) * stock * 0.01
        pipeline[:, -1] += starts
        noi = rent * (1 - vacancy) * (1 - p.operating_expense_ratio)
        vac_h[:, q], rent_h[:, q], noi_h[:, q] = vacancy * 100, rent, noi
    base_noi = 100 * (1 - p.initial_vacancy) * (1 - p.operating_expense_ratio)
    return {
        "time": list(range(1, Q + 1)), "time_label": "Quarter",
        "series": {"vacancy_pct": _band(vac_h, 2), "rent_index": _band(rent_h, 2), "noi_index": _band(noi_h / base_noi * 100, 2)},
        "summary": {"peak_vacancy_pct": _stat(vac_h.max(axis=1), 2), "final_vacancy_pct": _stat(vac_h[:, -1], 2),
                    "final_rent_index": _stat(rent_h[:, -1], 2), "final_noi_index": _stat(noi_h[:, -1] / base_noi * 100, 2),
                    "quarters_above_natural_vacancy": _stat((vac_h > p.natural_vacancy * 100).sum(axis=1).astype(float), 1)},
        "headline": {"label": "Average peak vacancy", "value": round(float(vac_h.max(axis=1).mean()), 2), "unit": "%"},
        "units": "fictional market; rent and NOI are indices (start = 100)",
    }


# =========================================================================== 9. Service queueing (discrete-event)
class QueueParams(BaseModel):
    hours: float = Field(4, ge=1, le=12, title="Service window (hours)")
    replications: int = Field(30, ge=5, le=200, title="Replications")
    arrivals_per_hour: float = Field(240, ge=10, le=3000, title="Average guest arrivals per hour")
    arrival_peak_share: float = Field(0.4, ge=0, le=0.9, title="Share of arrivals in the first hour (peaking)")
    staffed_positions: int = Field(6, ge=1, le=60, title="Staffed service positions")
    service_seconds: float = Field(60, ge=5, le=900, title="Average service time per guest (seconds)")
    self_service_share: float = Field(0.0, ge=0, le=0.9, title="Share using self-service or mobile options")
    self_service_seconds: float = Field(20, ge=5, le=300, title="Self-service time per guest (seconds)")
    self_service_points: int = Field(4, ge=0, le=60, title="Self-service points")
    staggered_arrivals: float = Field(0.0, ge=0, le=1, title="Arrival time-slot staggering (0 none - 1 fully smoothed)")


def _queue_once(p: QueueParams, rng: np.random.Generator) -> tuple[np.ndarray, list[float]]:
    env = simpy.Environment()
    horizon = p.hours * 3600.0
    staff = simpy.Resource(env, capacity=p.staffed_positions)
    kiosks = simpy.Resource(env, capacity=max(1, p.self_service_points))
    waits: list[float] = []
    samples = np.zeros(int(p.hours * 12))  # every five minutes
    state = {"q": 0}
    peak = p.arrival_peak_share * (1 - p.staggered_arrivals) + (1 / p.hours) * p.staggered_arrivals
    total = p.arrivals_per_hour * p.hours

    def rate_at(t: float) -> float:
        if t < 3600:
            return total * max(peak, 1 / p.hours) / 3600
        rest = max(p.hours - 1, 1e-6)
        return total * (1 - max(peak, 1 / p.hours)) / (rest * 3600)

    def guest():
        arrived = env.now
        state["q"] += 1
        use_self = p.self_service_points > 0 and rng.random() < p.self_service_share
        res, mean = (kiosks, p.self_service_seconds) if use_self else (staff, p.service_seconds)
        with res.request() as req:
            yield req
            waits.append(env.now - arrived)
            state["q"] -= 1
            yield env.timeout(rng.exponential(mean))

    def arrivals():
        while env.now < horizon:
            yield env.timeout(rng.exponential(1 / max(rate_at(env.now), 1e-9)))
            if env.now < horizon:
                env.process(guest())

    def sampler():
        for i in range(len(samples)):
            samples[i] = state["q"]
            yield env.timeout(300)

    env.process(arrivals())
    env.process(sampler())
    env.run(until=horizon + 3 * 3600)
    return samples, waits


def service_queueing(p: QueueParams, seed: int) -> dict[str, Any]:
    rng = np.random.default_rng(seed)
    runs, waits_all, p95s = [], [], []
    for _ in range(p.replications):
        q, w = _queue_once(p, rng)
        runs.append(q)
        waits_all.extend(w)
        p95s.append(np.percentile(w, 95) / 60 if w else 0.0)
    arr = np.array(runs)
    waits = np.array(waits_all) / 60 if waits_all else np.zeros(1)
    staffed_share = 1 - p.self_service_share if p.self_service_points else 1.0
    rho = p.arrivals_per_hour * staffed_share * p.service_seconds / (3600 * p.staffed_positions)
    return {
        "time": [round(i * 5 / 60, 3) for i in range(arr.shape[1])], "time_label": "Hour",
        "series": {"guests_waiting": _band(arr, 1)},
        "summary": {"average_wait_minutes": round(float(waits.mean()), 2), "p95_wait_minutes": _stat(np.array(p95s), 2),
                    "peak_queue": _stat(arr.max(axis=1), 1), "average_staffed_utilisation": round(rho, 3),
                    "littles_law_note": "Average queue length = arrival rate x average wait (Little's law)."},
        "headline": {"label": "Average wait", "value": round(float(waits.mean()), 2), "unit": "minutes"},
        "units": "fictional guest service point (check-in, ticketing, checkout)",
    }


# =========================================================================== 10. Sustainability transition
class SustainabilityParams(BaseModel):
    buildings: int = Field(50, ge=5, le=500, title="Fictional portfolio size (buildings)")
    years: int = Field(25, ge=5, le=40, title="Horizon (years)")
    runs: int = Field(300, ge=50, le=2000, title="Monte Carlo runs")
    retrofit_rate_pct: float = Field(4, ge=0, le=20, title="Buildings retrofitted per year (% of portfolio)")
    retrofit_savings: float = Field(0.30, ge=0.05, le=0.7, title="Energy savings per deep retrofit (share)")
    electrification_share: float = Field(0.5, ge=0, le=1, title="Share of retrofits that electrify heating")
    grid_decarbonisation_pct: float = Field(3, ge=0, le=10, title="Grid emissions decline (% per year)")
    retrofit_cost: float = Field(100, ge=10, le=1000, title="Cost per retrofit (relative units)")
    cost_decline_pct: float = Field(2, ge=0, le=10, title="Retrofit cost decline (% per year)")
    cost_uncertainty: float = Field(0.25, ge=0, le=0.8, title="Retrofit cost uncertainty (CV)")
    target_reduction_pct: float = Field(50, ge=10, le=100, title="Emissions reduction target (%)")
    target_year: int = Field(15, ge=3, le=40, title="Target year (years from now)")
    onsite_renewables_pct: float = Field(0, ge=0, le=5, title="On-site renewables added per year (% of electricity)")


def sustainability_transition(p: SustainabilityParams, seed: int) -> dict[str, Any]:
    """Portfolio decarbonisation pathway under retrofit, electrification and grid assumptions. Index units."""
    rng = np.random.default_rng(seed)
    n, Y = p.runs, p.years
    elec_share0, fuel_share0 = 0.6, 0.4  # illustrative baseline emissions split
    retrofitted = np.zeros(n)
    electrified = np.zeros(n)
    em_h, cost_h = np.empty((n, Y + 1)), np.empty((n, Y + 1))
    em_h[:, 0], cost_h[:, 0] = 100, 0
    cum_cost = np.zeros(n)
    for y in range(1, Y + 1):
        k = rng.binomial(np.maximum(p.buildings - retrofitted, 0).astype(int), p.retrofit_rate_pct / 100)
        retrofitted += k
        electrified += rng.binomial(k.astype(int), p.electrification_share)
        unit = p.retrofit_cost * (1 - p.cost_decline_pct / 100) ** y
        cum_cost += k * unit * np.clip(rng.normal(1, p.cost_uncertainty, n), 0.2, 3)
        share_r, share_e = retrofitted / p.buildings, electrified / p.buildings
        grid = (1 - p.grid_decarbonisation_pct / 100) ** y
        renew = max(0.0, 1 - p.onsite_renewables_pct / 100 * y)
        efficiency = 1 - p.retrofit_savings * share_r
        fuel = fuel_share0 * efficiency * (1 - share_e)
        elec = (elec_share0 + fuel_share0 * share_e * 0.35) * efficiency * grid * renew  # heat pumps use ~1/3 the energy
        em_h[:, y] = (fuel + elec) * 100
        cost_h[:, y] = cum_cost
    ty = min(p.target_year, Y)
    meets = em_h[:, ty] <= 100 - p.target_reduction_pct
    return {
        "time": list(range(Y + 1)), "time_label": "Year",
        "series": {"emissions_index": _band(em_h, 2), "cumulative_cost": _band(cost_h, 0)},
        "summary": {"emissions_index_at_target_year": _stat(em_h[:, ty], 2), "probability_target_met": round(float(meets.mean()), 3),
                    "final_emissions_index": _stat(em_h[:, -1], 2), "cumulative_cost": _stat(cost_h[:, -1], 0),
                    "share_retrofitted_at_end_pct": _stat(retrofitted / p.buildings * 100, 1)},
        "headline": {"label": "Emissions index in the target year (start = 100)", "value": round(float(em_h[:, ty].mean()), 2), "unit": "index"},
        "units": "fictional portfolio; emissions and costs are indices",
    }


# --------------------------------------------------------------------------- registry and helpers
MODELS: dict[str, tuple[type[BaseModel], Any]] = {
    "supply-chain-resilience": (SupplyChainParams, supply_chain_resilience),
    "retail-inventory": (RetailInventoryParams, retail_inventory),
    "hotel-revenue": (HotelRevenueParams, hotel_revenue),
    "building-energy": (BuildingEnergyParams, building_energy),
    "preventive-maintenance": (MaintenanceParams, preventive_maintenance),
    "business-continuity": (ContinuityParams, business_continuity),
    "network-resilience": (NetworkResilienceParams, network_resilience),
    "cre-market": (CreMarketParams, cre_market),
    "service-queueing": (QueueParams, service_queueing),
    "sustainability-transition": (SustainabilityParams, sustainability_transition),
}
METHODS = {
    "supply-chain-resilience": "Monte Carlo simulation", "retail-inventory": "System dynamics", "hotel-revenue": "Monte Carlo simulation",
    "building-energy": "Degree-day energy balance with Monte Carlo weather", "preventive-maintenance": "Monte Carlo reliability (Weibull)",
    "business-continuity": "Monte Carlo resilience curve", "network-resilience": "Network science (random percolation)",
    "cre-market": "Stock-flow system dynamics with Monte Carlo demand", "service-queueing": "Discrete-event simulation",
    "sustainability-transition": "Monte Carlo pathway model",
}
# Parameters that are defensive or managerial levers (highlighted in the UI and varied by sensitivity analysis).
LEVERS = {
    "supply-chain-resilience": ["safety_stock_days", "supplier_diversification", "alternate_surge_capacity", "recovery_planning", "supplier_capacity_margin"],
    "retail-inventory": ["supply_line_weight", "adjustment_time", "desired_cover_days", "forecast_visibility"],
    "hotel-revenue": ["rate_adjustment", "overbooking_pct", "channel_diversification"],
    "building-energy": ["envelope_improvement", "controls_savings", "lighting_w_per_sqft", "cooling_cop", "onsite_solar_share"],
    "preventive-maintenance": ["pm_interval_days", "pm_effectiveness", "condition_monitoring", "spare_parts_on_hand"],
    "business-continuity": ["plan_tested", "alternate_site_capacity", "alternate_activation_days", "backup_restore_reliability", "insurance_share"],
    "network-resilience": ["redundancy"],
    "cre-market": ["conversion_rate_pct", "developer_response", "operating_expense_ratio"],
    "service-queueing": ["staffed_positions", "self_service_share", "self_service_points", "staggered_arrivals"],
    "sustainability-transition": ["retrofit_rate_pct", "electrification_share", "onsite_renewables_pct", "retrofit_savings"],
}
LIGHT = {"runs": 120, "trials": 50, "replications": 8}
NOTICE = ("Synthetic, illustrative simulation on a fictional system. Not a prediction about any real facility, company, "
          "market or supply chain.")


def parameter_schema(slug: str) -> list[dict[str, Any]]:
    cls, _ = MODELS[slug]
    out = []
    for name, f in cls.model_fields.items():
        meta = {type(x).__name__: x for x in f.metadata}
        lo = getattr(meta.get("Ge"), "ge", None)
        hi = getattr(meta.get("Le"), "le", None)
        is_int = f.annotation is int
        span = (hi - lo) if (hi is not None and lo is not None) else 1
        step = 1 if is_int else (0.01 if span <= 2 else (0.1 if span <= 20 else (1 if span <= 2000 else 100)))
        out.append({"name": name, "title": f.title or name, "type": "integer" if is_int else "number", "default": f.default,
                    "min": lo, "max": hi, "step": step, "lever": name in LEVERS.get(slug, [])})
    return out


def run_model(slug: str, params: dict[str, Any], seed: int) -> dict[str, Any]:
    if slug not in MODELS:
        raise KeyError(slug)
    cls, fn = MODELS[slug]
    p = cls(**params)
    result = fn(p, int(seed))
    result.update({"model": slug, "method": METHODS[slug], "seed": int(seed), "params": p.model_dump(), "synthetic": True, "notice": NOTICE})
    return result


def _headline_number(result: dict[str, Any]) -> float | None:
    return result["headline"]["value"]


def sensitivity(slug: str, params: dict[str, Any], seed: int) -> dict[str, Any]:
    """One-at-a-time sensitivity of the headline result to each lever (low / base / high)."""
    cls, _ = MODELS[slug]
    base_params = cls(**params)

    def run(overrides: dict[str, Any]) -> float | None:
        merged = base_params.model_dump() | {k: min(v, getattr(base_params, k)) for k, v in LIGHT.items() if k in cls.model_fields} | overrides
        return _headline_number(run_model(slug, merged, seed))

    base_value = run({})
    rows = []
    for field in parameter_schema(slug):
        if not field["lever"]:
            continue
        name, lo, hi = field["name"], field["min"], field["max"]
        cur = getattr(base_params, name)
        span = (hi - lo) * 0.25
        low_v, high_v = max(lo, cur - span), min(hi, cur + span)
        if field["type"] == "integer":
            low_v, high_v = int(round(low_v)), int(round(high_v))
        rows.append({"parameter": name, "title": field["title"], "low_setting": round(low_v, 3), "high_setting": round(high_v, 3),
                     "low_result": run({name: low_v}), "high_result": run({name: high_v})})
    rows.sort(key=lambda r: -abs((r["high_result"] or 0) - (r["low_result"] or 0)))
    return {"model": slug, "seed": seed, "base_result": base_value, "rows": rows, "synthetic": True,
            "method": "One-at-a-time: each lever is moved a quarter of its allowed range down and up while everything else stays at your settings."}


def compare(slug: str, scenarios: list[dict[str, Any]], seed: int) -> dict[str, Any]:
    """Run up to four named scenarios with the same seed (common random numbers) and compare headline and series."""
    if slug not in MODELS:
        raise KeyError(slug)
    out = []
    for i, sc in enumerate(scenarios[:4]):
        r = run_model(slug, sc.get("params") or {}, seed)
        out.append({"name": str(sc.get("name") or f"Scenario {i + 1}")[:60], "params": r["params"], "headline": r["headline"],
                    "summary": r["summary"], "time": r["time"], "series": r["series"]})
    return {"model": slug, "seed": seed, "scenarios": out, "synthetic": True, "notice": NOTICE,
            "method": "Every scenario uses the same random seed (common random numbers), so differences reflect the parameter changes rather than chance."}
