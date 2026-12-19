# Canonical slug registry

Every cross-reference in the content files must use a slug from this list (or `industry:<NAICS code>`
for codes listed under "NAICS nodes", or `sector:<slug>`, or `source:<slug>`). Incident slugs are defined
only in `incidents.yaml`; other files must not reference incidents. Glossary terms (`term:`) are free-form.

## subsector (subsectors.yaml)
entertainment-and-media, gaming, lodging, outdoor-events, public-assembly, real-estate, retail, sports-leagues

## sector (fixed)
chemical, commercial-facilities, communications, critical-manufacturing, dams, defense-industrial-base,
emergency-services, energy, financial-services, food-and-agriculture, government-services-and-facilities,
healthcare-and-public-health, information-technology, nuclear, transportation-systems, water-and-wastewater

## buildingtype (building_types.yaml)
office, retail-store, enclosed-mall, strip-shopping-center, food-sales, food-service, hotel, motel-inn,
entertainment-culture, recreation, social-meeting, convention-exhibition, stadium-arena, warehouse-distribution,
mixed-use, outdoor-venue, temporary-event-site, parking-structure, production-studio

## archetype (facility_archetypes_*.yaml) — subsector in brackets (+ secondary)
Entertainment and Media: movie-theater, film-production-studio, television-production-facility, recording-studio,
performing-arts-theater [+public-assembly], live-music-venue [+public-assembly], broadcast-production-center,
family-entertainment-center, amusement-park, theme-park, water-park, esports-venue [+sports-leagues]
Gaming: commercial-casino, casino-resort [+lodging], tribal-gaming-facility, card-room, racino [+sports-leagues],
pari-mutuel-racetrack [+sports-leagues], distributed-gaming-location, riverboat-casino
Lodging: full-service-hotel, limited-service-hotel, motel, resort-hotel, extended-stay-hotel, boutique-hotel,
conference-hotel [+public-assembly], airport-hotel, hostel, bed-and-breakfast-inn, vacation-rental-property,
timeshare-resort [+real-estate]
Outdoor Events: music-festival-site, cultural-festival, outdoor-amphitheater [+entertainment-and-media],
fairgrounds [+public-assembly], parade-route, road-race-event [+sports-leagues], temporary-event-venue,
seasonal-holiday-market [+retail], outdoor-trade-fair, community-celebration
Public Assembly: convention-center, conference-center, exhibition-hall, multipurpose-arena [+sports-leagues],
auditorium, museum, art-gallery, cultural-center, performing-arts-center [+entertainment-and-media],
community-center, zoo-or-aquarium, banquet-event-hall
Real Estate: high-rise-office-tower, mid-rise-office-building, suburban-office-park, corporate-campus,
mixed-use-development [+retail], flex-business-park, coworking-center, medical-office-building,
multifamily-apartment-community, commercial-parking-structure, self-storage-facility
Retail: regional-enclosed-mall [+real-estate], strip-shopping-center [+real-estate], lifestyle-center [+real-estate],
outlet-center, power-center, department-store, supermarket, convenience-store, specialty-retail-store,
luxury-flagship-store, consumer-electronics-store, home-improvement-store, warehouse-club, micro-fulfillment-dark-store
Sports Leagues: open-air-stadium [+public-assembly], domed-stadium [+public-assembly], indoor-sports-arena [+public-assembly],
ballpark [+public-assembly], soccer-specific-stadium [+public-assembly], collegiate-athletic-complex,
team-training-facility, motorsports-speedway [+outdoor-events]

## system (building_systems.yaml)
Envelope and structure: building-envelope, structural-systems, roofing-systems
Mechanical: hvac, air-handling-units, ventilation, heating-plant, cooling-plant, commercial-refrigeration,
indoor-air-quality-monitoring, thermal-comfort-controls
Electrical and energy: electrical-distribution, lighting-and-controls, backup-power, onsite-solar-pv,
battery-energy-storage, power-quality-management, ev-charging
Water: potable-water-systems, plumbing-and-drainage, water-conservation-fixtures, water-metering-monitoring, water-reuse-systems
Vertical transportation: elevators, escalators-moving-walkways, accessibility-lifts
Building automation: building-management-system, building-automation-controllers, energy-management-system,
sensors-and-actuators, submetering
Life safety: fire-detection-alarm, fire-suppression-sprinklers, emergency-communication-systems,
emergency-lighting-egress, smoke-control
Security systems (conceptual only): access-control-systems, video-surveillance-systems

## technology (technologies.yaml)
Business applications: property-management-system, reservation-systems, ticketing-platforms, crm, point-of-sale,
payment-processing, erp, cafm-software, cmms, iwms, tenant-experience-platforms, digital-signage, guest-wifi,
casino-management-systems, inventory-management-systems, workforce-management-systems, ecommerce-platforms,
loyalty-platforms, broadcast-production-systems, media-asset-management
Infrastructure: enterprise-it, operational-technology, cloud-infrastructure, iot-platforms, network-infrastructure,
identity-platforms
Emerging (route /emerging-tech): artificial-intelligence, machine-learning-analytics, digital-twins, robotics-automation,
computer-vision-analytics, predictive-maintenance-analytics, smart-building-platforms, generative-ai-assistants

## process (business_processes.yaml)
site-selection, property-acquisition, development-financing, design-and-construction, commissioning, leasing,
tenant-onboarding, rent-collection, cam-reconciliation, property-management-operations, capital-planning,
renovation-and-repositioning, asset-disposition, property-valuation, lease-administration,
hotel-reservations, revenue-management, guest-check-in-out, housekeeping-operations, food-and-beverage-operations,
group-sales-and-events, franchise-brand-standards,
merchandising-and-assortment, demand-forecasting, inventory-replenishment, store-operations, omnichannel-fulfillment,
returns-processing, loss-prevention-governance, pricing-and-promotions, payment-acceptance,
event-booking-and-scheduling, ticket-sales-and-distribution, venue-changeover, event-planning, vendor-and-concession-management,
occupancy-planning, sponsorship-management, media-rights-management, content-production-workflow,
gaming-floor-operations, gaming-regulatory-reporting, responsible-gaming-programs, cage-and-cash-governance,
preventive-maintenance, work-order-management, energy-management-process, janitorial-services, contractor-management,
space-planning, sustainability-reporting, emergency-planning-process, business-continuity-planning,
insurance-and-risk-transfer, customer-data-management, accessibility-management

## threat (threats.yaml)
ransomware, phishing-social-engineering, payment-card-data-theft, business-email-compromise, credential-compromise,
third-party-compromise, building-technology-compromise, ecommerce-skimming, service-disruption-ddos, insider-misuse,
privacy-exposure, cloud-misconfiguration, iot-device-weaknesses, ai-enabled-fraud, software-supply-chain-compromise,
non-malicious-technology-outage

## control (controls.yaml) — CSF function in brackets
[Govern] cybersecurity-governance, risk-management-program, roles-and-responsibilities, policy-framework,
legal-regulatory-tracking, cyber-supply-chain-risk-management, vendor-assurance, board-reporting,
cyber-insurance-governance, secure-procurement, independent-assurance
[Identify] asset-inventory, building-technology-inventory, data-classification, data-flow-mapping, risk-assessment,
vulnerability-management, threat-intelligence, business-impact-analysis, third-party-inventory, security-assessment,
improvement-tracking
[Protect] identity-access-management, multifactor-authentication, least-privilege, privileged-access-management,
network-segmentation, guest-network-isolation, building-network-separation, secure-configuration, patch-management,
endpoint-protection, encryption-at-rest, encryption-in-transit, payment-data-protection, backup-management,
email-security, security-awareness-training, secure-software-development, cloud-security-governance,
change-management, building-technology-lifecycle, remote-access-security, data-minimization-retention,
privacy-by-design, physical-protection-of-it-spaces
[Detect] centralized-logging, security-monitoring, anomaly-detection, building-system-monitoring, fraud-monitoring,
authorized-vulnerability-scanning, user-reporting
[Respond] incident-response-plan, incident-response-exercises, incident-communications, breach-notification-process,
forensic-readiness, containment-procedures
[Recover] recovery-planning, recovery-testing, service-restoration-priorities, post-incident-review, manual-fallback-operations

## safety (safety.yaml)
safety-management-system, hierarchy-of-controls, bow-tie-risk-analysis, defense-in-depth, fire-prevention-program,
fire-protection-inspection-testing, means-of-egress, occupant-load-management, emergency-action-plans,
fire-alarm-response, sprinkler-impairment-management, hot-work-permits, crowd-management-principles,
event-safety-planning, weather-monitoring-thresholds, temporary-structure-safety, medical-emergency-preparedness,
aed-and-first-aid, workplace-violence-prevention, visitor-management, contractor-safety-management,
occupational-safety-program, slip-trip-fall-prevention, food-safety-management, aquatic-safety,
elevator-escalator-safety, electrical-safety, indoor-air-quality-management, public-health-preparedness,
accessible-evacuation-planning, safety-training-and-drills, incident-reporting-and-learning

## guidance (guidance.yaml) — module in brackets
[physical-security] security-governance, security-risk-assessment, layered-protection-principles, security-awareness,
cyber-physical-convergence, security-operations-governance, cpted-principles, insider-risk-governance
[emergency-preparedness] emergency-management-lifecycle, all-hazards-planning, severe-weather-planning, flood-preparedness,
earthquake-preparedness, extreme-heat-preparedness, power-outage-preparedness, emergency-communications,
coordination-with-responders, tabletop-exercises, family-reunification-planning
[business-continuity] business-continuity-lifecycle, bia-practice, continuity-strategies, recovery-and-reopening,
responsibility-matrices, insurance-and-risk-financing
[resilience] organizational-resilience, supply-chain-resilience, climate-adaptation, community-resilience
[privacy] privacy-program-governance, guest-and-customer-privacy, employee-privacy, biometric-data-governance,
video-data-governance, data-breach-preparedness

## regulation (regulations.yaml)
ada-title-iii, ada-2010-standards, osh-act-general-duty, osha-walking-working-surfaces, osha-emergency-action-plans,
osha-fire-prevention-plans, osha-recordkeeping, international-building-code, international-fire-code,
international-energy-conservation-code, nfpa-101, nfpa-72, nfpa-13, nfpa-70, nfpa-25, ashrae-90-1, ashrae-62-1,
epa-section-608, energy-star-portfolio-manager, building-performance-standards, pci-dss, ftc-act-section-5,
state-breach-notification-laws, ccpa-cpra, illinois-bipa, igra, nigc-mics, bank-secrecy-act-casinos,
safety-act, nist-csf-2, nist-sp-800-53, nist-sp-800-82, nist-privacy-framework, cis-controls, iso-27001,
iso-22301, isa-iec-62443, cisa-cpg, nims, fda-food-code

## org (organizations.yaml) / orgcat
dhs, cisa, fema, usfa, nist, osha, doj-civil-rights, us-access-board, census-bureau, bls, bea, eia, epa, doe,
federal-reserve, fdic, ftc, fbi, noaa, bts, nigc, fincen, pci-ssc, nfpa, icc, ashrae, usgbc, boma, ifma, icsc,
nrf, ahla, aga, iavm, uli, nareit, iaapa, asis-international, cf-scc, ul-standards
orgcat: government-agencies, standards-bodies, trade-associations, professional-associations, statistical-agencies,
sector-partnerships

## occupation (occupations.yaml)
facilities-managers, property-managers, lodging-managers, hvac-mechanics, maintenance-workers, electricians,
stationary-engineers, janitors-and-cleaners, security-officers, retail-salespersons, cashiers, retail-supervisors,
hotel-desk-clerks, housekeeping-cleaners, gaming-dealers, ushers-and-ticket-takers, amusement-attendants,
event-planners, information-security-analysts, network-administrators, real-estate-agents, producers-and-directors,
audio-video-technicians, coaches-and-scouts

## category (ecosystem.yaml)
facilities-support-services, janitorial-and-building-services, security-services, property-management-services,
real-estate-brokerage, nonresidential-lessors, hotel-management-and-franchising, promoters-and-ticketing,
convention-and-trade-show-organizers, food-service-contractors, payment-processing-services,
commercial-construction, building-equipment-contractors, architecture-and-engineering

## course (courses_*.yaml)
introduction-to-critical-infrastructure, introduction-to-commercial-facilities, eight-commercial-facilities-subsectors,
commercial-facilities-economics, building-science-fundamentals, commercial-property-management,
infrastructure-interdependencies, introduction-to-facility-management, hospitality-operations, retail-operations,
commercial-real-estate, entertainment-and-media, gaming-industry-fundamentals, sports-business-and-venue-management,
public-assembly-management, outdoor-event-management, smart-buildings, building-automation-systems,
commercial-building-energy, iot-and-connected-buildings, ai-in-facility-management, digital-twins, predictive-maintenance,
sustainable-building-technologies, commercial-facilities-cybersecurity, building-technology-security,
privacy-and-data-protection, physical-security-governance, fire-and-life-safety, emergency-preparedness,
business-continuity, network-science-and-infrastructure-resilience

## path (learning_paths.yaml)
students, facility-managers, engineers, cybersecurity-professionals, researchers, executives, policymakers

## simulation (data/synthetic)
supply-chain-resilience, retail-inventory, hotel-revenue, building-energy, preventive-maintenance, business-continuity,
network-resilience, cre-market, service-queueing, sustainability-transition

## NAICS nodes (industry:<code>, taxonomy.yaml, NAICS 2022)
44-45, 445, 4451, 445110, 445131, 449, 4492, 455, 4551, 455110, 455211, 456, 457, 458, 459,
51, 512, 5121, 512110, 512131, 5122, 516, 5161,
53, 531, 5311, 531120, 531130, 5312, 5313, 531311, 531312,
56, 561, 5612, 5616, 561612, 5617, 561720, 5619, 561920,
71, 711, 7111, 711110, 7112, 711211, 711212, 7113, 7114, 712, 712110, 712130,
713, 7131, 713110, 7132, 713210, 713290, 7139, 713940,
72, 721, 7211, 721110, 721120, 721191, 721199, 7212, 7213

## Application routes usable in `see_also`
/overview /ecosystem /atlas /graph /cross-sector /compare /subsectors/<slug> /facilities /facilities/<slug>
/building-types /building-systems /building-systems/<slug> /lifecycle /facility-management /organizations
/industries /economy /real-estate /markets /workforce /supply-chain /energy /water /environment /construction
/technology /technology/<slug> /emerging-tech /cyber /cyber/<slug> /cyber-defense /cyber-defense/<slug>
/building-security /physical-security /public-safety /fire-life-safety /emergency /incidents /privacy /regulations
/continuity /resilience /assessment /simulation /network-dynamics /scenarios /research /models /academy
/glossary /quizzes /learning-paths /reports /collections /assistant /calculators /data
