// The Atlas modules, organised into nine navigation groups.
export type Module = { n: number; href: string; title: string; purpose: string; icon: string };
export type NavGroup = { key: string; title: string; blurb: string; modules: Module[] };

export const SUBSECTORS: { slug: string; name: string; icon: string }[] = [
  { slug: "entertainment-and-media", name: "Entertainment and Media", icon: "Clapperboard" },
  { slug: "gaming", name: "Gaming", icon: "Dices" },
  { slug: "lodging", name: "Lodging", icon: "BedDouble" },
  { slug: "outdoor-events", name: "Outdoor Events", icon: "Tent" },
  { slug: "public-assembly", name: "Public Assembly", icon: "Users" },
  { slug: "real-estate", name: "Real Estate", icon: "Building" },
  { slug: "retail", name: "Retail", icon: "ShoppingBag" },
  { slug: "sports-leagues", name: "Sports Leagues", icon: "Trophy" },
];

export const NAV: NavGroup[] = [
  { key: "explore", title: "Explore", blurb: "Start here: the sector at a glance, on the map and as a network of ideas.", modules: [
    { n: 1, href: "/overview", title: "National Overview", purpose: "Sector dashboard with a source behind every number", icon: "LayoutDashboard" },
    { n: 2, href: "/atlas", title: "Geographic Atlas", purpose: "State, division and region statistics", icon: "Map" },
    { n: 3, href: "/graph", title: "Knowledge Graph", purpose: "How subsectors, systems, threats and controls connect", icon: "Share2" },
    { n: 4, href: "/cross-sector", title: "Cross-Sector Dependencies", purpose: "Connections to the other 15 sectors", icon: "Waypoints" },
  ]},
  { key: "subsectors", title: "Subsectors", blurb: "The eight CISA Commercial Facilities subsectors, each with its own dashboard.", modules: [
    { n: 5, href: "/subsectors", title: "All Subsectors", purpose: "Compare the eight subsectors", icon: "LayoutGrid" },
    ...SUBSECTORS.map((s, i) => ({ n: 6 + i, href: `/subsectors/${s.slug}`, title: s.name, purpose: `${s.name} dashboard, encyclopedia and pathway`, icon: s.icon })),
  ]},
  { key: "facilities", title: "Facilities", blurb: "Generic facility archetypes and building types - teaching models, never real sites.", modules: [
    { n: 14, href: "/facilities", title: "Facility Archetypes", purpose: "Generic profiles of commercial facility types", icon: "Building2" },
    { n: 15, href: "/building-types", title: "Building Types", purpose: "CBECS-aligned building activities", icon: "Warehouse" },
    { n: 16, href: "/building-viewer", title: "Building Systems Viewer", purpose: "Conceptual 3D and 2D building systems explorer", icon: "Box" },
    { n: 17, href: "/processes", title: "Operations and Processes", purpose: "How commercial facilities run day to day", icon: "Workflow" },
  ]},
  { key: "intelligence", title: "Intelligence", blurb: "Industries, statistics, supply chains and the workforce - each number with its source.", modules: [
    { n: 18, href: "/industries", title: "Industries and Crosswalk", purpose: "NAICS industries mapped to subsectors", icon: "Network" },
    { n: 19, href: "/economy", title: "Economic Intelligence", purpose: "Establishments, employment, wages and firms", icon: "TrendingUp" },
    { n: 20, href: "/energy", title: "Buildings and Energy", purpose: "Commercial building stock and energy use (CBECS)", icon: "Zap" },
    { n: 21, href: "/construction", title: "Construction Activity", purpose: "Private commercial construction spending (C30)", icon: "Construction" },
    { n: 22, href: "/statistics", title: "Statistics Explorer", purpose: "Every ingested series, with export", icon: "BarChart3" },
    { n: 23, href: "/supply-chain", title: "Supply Chain", purpose: "Category-level supply and service dependencies", icon: "GitBranch" },
    { n: 24, href: "/organizations", title: "Organizations", purpose: "Agencies, standards bodies and associations", icon: "Landmark" },
    { n: 25, href: "/workforce", title: "Workforce", purpose: "Occupations that run commercial facilities", icon: "HardHat" },
  ]},
  { key: "technology", title: "Technology", blurb: "The building systems and business technology commercial facilities depend on.", modules: [
    { n: 26, href: "/building-systems", title: "Building Systems Library", purpose: "HVAC, electrical, life safety, automation and more", icon: "Cpu" },
    { n: 27, href: "/technology", title: "Business Technology", purpose: "POS, property management, ticketing, cloud and OT", icon: "MonitorSmartphone" },
    { n: 28, href: "/emerging-tech", title: "Emerging Technologies", purpose: "AI, digital twins, robotics and smart buildings", icon: "Rocket" },
  ]},
  { key: "security", title: "Security and Safety", blurb: "Defensive, educational guidance on protecting people, operations and data.", modules: [
    { n: 29, href: "/cyber", title: "Cyber Threat Landscape", purpose: "Threat categories and why they matter", icon: "ShieldAlert" },
    { n: 30, href: "/cyber-defense", title: "Cyber Defense Center", purpose: "Controls organised by NIST CSF 2.0", icon: "ShieldCheck" },
    { n: 31, href: "/physical-security", title: "Physical Security", purpose: "Governance and protective principles", icon: "Lock" },
    { n: 32, href: "/public-safety", title: "Public Safety", purpose: "Fire, life safety, crowds and events", icon: "Siren" },
    { n: 33, href: "/emergency", title: "Emergency Preparedness", purpose: "All-hazards planning and exercises", icon: "CloudLightning" },
    { n: 34, href: "/continuity", title: "Business Continuity", purpose: "Impact analysis, strategies and recovery", icon: "RefreshCcw" },
    { n: 35, href: "/resilience", title: "Resilience", purpose: "Organisational, supply and climate resilience", icon: "LifeBuoy" },
    { n: 36, href: "/privacy", title: "Privacy", purpose: "Guest, customer, employee and video data", icon: "EyeOff" },
    { n: 37, href: "/incidents", title: "Incident Lessons", purpose: "Documented incidents and what they taught", icon: "History" },
    { n: 38, href: "/regulations", title: "Regulations and Standards", purpose: "Status-dated laws, codes and standards", icon: "Scale" },
  ]},
  { key: "research", title: "Research and Simulation", blurb: "Experiment with fictional systems, run the numbers and follow the research.", modules: [
    { n: 39, href: "/simulation", title: "Simulation Laboratory", purpose: "Ten seeded, synthetic simulations", icon: "Activity" },
    { n: 40, href: "/calculators", title: "Financial Calculators", purpose: "Fifteen property and hospitality calculators", icon: "Calculator" },
    { n: 41, href: "/research", title: "Research Library", purpose: "Scholarly works from OpenAlex", icon: "BookOpen" },
    { n: 42, href: "/assessment", title: "Maturity Self-Assessment", purpose: "Private, voluntary 16-domain self-assessment", icon: "ClipboardCheck" },
  ]},
  { key: "learn", title: "Learning", blurb: "Courses, learning paths, a glossary and things to share.", modules: [
    { n: 43, href: "/academy", title: "Learning Academy", purpose: "32 courses with quizzes", icon: "GraduationCap" },
    { n: 44, href: "/learning-paths", title: "Learning Paths", purpose: "Seven guided pathways by role", icon: "Route" },
    { n: 45, href: "/glossary", title: "Glossary", purpose: "Plain-language definitions", icon: "BookA" },
    { n: 46, href: "/reports", title: "Reports and Sharing", purpose: "Collections, briefs and exports", icon: "FileText" },
  ]},
  { key: "data", title: "Data and Administration", blurb: "Where every number comes from, how it is reviewed, and the assistant.", modules: [
    { n: 47, href: "/data", title: "Data and Methodology", purpose: "Sources, datasets, definitions and limitations", icon: "Database" },
    { n: 48, href: "/assistant", title: "Commercial Facilities Assistant", purpose: "Questions answered from cited Atlas content", icon: "MessagesSquare" },
  ]},
];

export const MODULE_COUNT = NAV.reduce((n, g) => n + g.modules.length, 0);

export const EXTRA_LINKS = [
  { href: "/assistant", title: "Applied Insight Commercial Facilities Assistant", purpose: "Ask questions answered from Atlas content", icon: "MessagesSquare" },
  { href: "/assessment", title: "Maturity Self-Assessment", purpose: "Private, voluntary organisational self-assessment", icon: "ClipboardCheck" },
];

export const ALL_MODULES: Module[] = NAV.flatMap((g) => g.modules);

export function findModule(pathname: string): { group: NavGroup; module: Module } | null {
  let best: { group: NavGroup; module: Module } | null = null;
  for (const group of NAV) for (const module of group.modules) {
    if (pathname === module.href || pathname.startsWith(module.href + "/")) {
      if (!best || module.href.length > best.module.href.length) best = { group, module };
    }
  }
  return best;
}
