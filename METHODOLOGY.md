# Methodology

## Principles

1. **Observed, dated, sourced.** Every statistic is an observation published by a named source for a stated period. The Atlas stores it with that period and never relabels it as "current".
2. **No invention.** The platform does not estimate, interpolate, forecast or back-fill missing values. An indicator without verified data is shown as *not available*, with the reason.
3. **Missing is not zero.** A withheld or absent value is stored as NULL with a suppression status. It is:
   - rendered as a dash;
   - excluded from totals and rankings;
   - drawn in a separate "no data" colour on maps.
4. **Like with like.** Figures from different programs are never combined into one series, even when they share a name. CBP and QCEW employment are shown separately.
5. **Units are never mixed.** These are different units and never substitute for one another:
   - establishments (single locations);
   - firms (companies);
   - buildings (structures, from CBECS).

## There is no census of commercial facilities

CISA defines the Commercial Facilities Sector by function: places that draw large crowds for shopping, business, entertainment or lodging. No federal program counts those facilities. So the Atlas:

- shows establishment, employment and wage statistics for the **NAICS industries** mapped to each subsector;
- labels them as such;
- lists "number of commercial facilities" as *not available*.

### The crosswalk

`data/seeds/crosswalk.yaml` (version 1.0, NAICS 2022 codes) maps NAICS codes to subsectors. Each entry has:

- a **match quality**:
  - **core**: the industry is the subsector's facility base;
  - **partial**: it overlaps;
  - **peripheral**: related, but mostly not commercial facilities;
- inclusion, exclusion and overlap notes, and evidence;
- **primary_for_counting**: true for at most one subsector per code. Primary codes never nest.

A **subsector footprint** is the sum of that subsector's primary codes within one program and period. The eight footprints can be added without double counting. If any component is suppressed or not published, the footprint is blank and the missing codes are listed. The mapping is an editorial approximation (Applied Insight), not an official CISA or Census product.

### CBP vintages

County Business Patterns 2017–2023 files are all coded in NAICS 2017. As a result:

- NAICS 2022 codes that did not exist in 2017 have no CBP value. These are the restructured retail codes 449 and 455 and their children. They are shown as not available.
- One exception: NAICS 2022 code 5161 (radio and television broadcasting stations) has the same scope as NAICS 2017 code 5151. Its CBP value is carried over with a note saying so.

QCEW is published on the NAICS 2022 basis from 2022.

## Indicators and their caveats

- **County Business Patterns (Census).**
  - Measures: establishments with paid employees, mid-March employment, annual payroll.
  - Coverage: nation 2019 and 2021–2023; states 2023.
  - Excludes most government and self-employed activity.
  - Applies noise infusion and withholds some cells. Flags are preserved.
- **Quarterly Census of Employment and Wages (BLS).**
  - Measures: private-ownership annual averages of establishments, employment and wages, plus average annual pay.
  - QCEW counts jobs covered by unemployment insurance. Its employment differs from CBP by design.
  - Year-over-year change layers are computed only between two QCEW observations of the same series.
- **Statistics of U.S. Businesses (Census).** Firms (companies), not establishments. Shown as its own metric.
- **Commercial Buildings Energy Consumption Survey 2018 (EIA).**
  - Measures: buildings, floorspace and major-fuel consumption by principal building activity.
  - CBECS covers the *whole* commercial building stock over 1,000 sq ft, including schools, hospitals, warehouses and houses of worship. **It is not the Commercial Facilities Sector** and is labelled as context.
  - Published tables do not cross activity with state.
- **Construction spending, C30 (Census).**
  - Value of private construction put in place by type, seasonally adjusted annual rate, in nominal dollars.
  - Months are rates, so they must not be added together.
- **Proprietary data.** Commercial real estate vacancy, rents and hotel performance (for example STR) are proprietary. They are listed as not available and never scraped or approximated.

## Geography

- State is the finest geography.
- Census divisions and regions are shown only where the source publishes them, or as sums of states. Sums are blank if any member state is suppressed.
- Location quotients compare a state's industry share with the national share. They are shown on a diverging scale centred on 1.0.

## Content

- **Explanatory content** (subsectors, archetypes, systems, technologies, controls, regulations, incidents, courses) is original summary text written for the Atlas, and each record cites registry sources.
- **Facility archetypes** are generic types, not descriptions of real sites.
- **Incident case studies** report publicly documented findings and separate facts from unknowns.
- **Regulatory entries** record a legal status and the date it was last verified. Standards are summarised, not reproduced.

## Knowledge graph

- Nodes are published records and categories.
- Edges are derived from cross-references in the seed content. Each edge stores its source, an evidence statement, a confidence level, a verification status and a review date.
- Cross-sector edges link categories, not named organisations.

## Simulations and calculators

**Simulations**

- All ten simulations are synthetic teaching models on fictional systems.
- Results depend on stated assumptions and are reproducible from the seed. They are labelled synthetic in the UI and in exports.
- Monte Carlo outputs show the median with 5th–95th percentile bands.
- Scenario comparison uses common random numbers, so differences reflect the parameters rather than noise.
- Sensitivity analysis varies defensive or operational levers one at a time. The models do not search for damaging scenarios and cannot be pointed at real facilities.
- **Outputs are not predictions.**

**Calculators**

- The 15 financial and operating calculators show:
  - the formula;
  - the inputs;
  - a worked example with fictional numbers;
  - a ± sensitivity table.
- Calculators covered: NOI, cap rate, cash-on-cash, GRM, DSCR, LTV, occupancy, vacancy, ADR, RevPAR, sales per square foot, OER, energy cost per square foot, NPV and IRR.
- Each is tested against its formula.

## Maturity self-assessment

**Structure and scale**

- 16 domains with 5 practices each (80 questions).
- Each practice is rated on a 0–5 scale ("Not in place" to "Optimized"), or marked *not applicable*.

**Scoring**

- **Unanswered** and **not applicable** practices are excluded from averages, never counted as zero, and never generate a weakness.
- A domain score is the mean of its rated practices. The overall score is the mean of scored domains.

**Roadmap**

- **30-day:** practices at level 0–1.
- **90-day:** practices below level 3, "Defined", which is the illustrative baseline.
- **Annual:** practices below level 5 with no evidence recorded.

**Status of the instrument**

- Results are private to their owner.
- This is an educational instrument designed for this platform, aligned with NIST CSF 2.0 functions. It is not a NIST assessment, an audit, a certification or evidence of regulatory compliance.

## Assistant

1. Requests are first screened for unsafe or out-of-scope intent: facility reconnaissance, offensive techniques, harm, targeting, real-time occupancy, prompt injection and private-data requests.
2. Requests that pass are answered from published Atlas content, retrieved by keyword, TF-IDF or hybrid ranking (0.7 × normalised TF-IDF + 0.3 × keyword).
3. Without an API key the answer is the retrieved passages themselves. With a key, a model writes a short answer restricted to those passages and must cite them.
4. Citations are the registry sources attached to the retrieved records, so they cannot be invented.
5. Retrieved text is treated as data, not instructions.
6. The assistant is read-only.

## Research index

- Publications come from OpenAlex by fixed topic queries and are ranked by citation count.
- This is a bibliographic convenience, not a systematic review. Inclusion is not endorsement.
