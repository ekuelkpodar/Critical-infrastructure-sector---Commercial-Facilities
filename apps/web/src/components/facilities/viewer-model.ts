// Conceptual, fictional massing models for the Building Systems Viewer.
// Every profile is an abstract arrangement of simple volumes invented for teaching. None is derived from, or
// represents, a real building, floor plan, entrance, or security arrangement. Units are arbitrary.

export type Block = {
  /** box: rectangular volume; cyl: round volume (arena); ring: open bowl around a field (stadium); tent: temporary low structure. */
  kind: "box" | "cyl" | "ring" | "tent";
  x: number; z: number;          // centre on the ground plane
  w: number; d: number;          // footprint (for cyl/ring w = outer diameter, d = inner diameter for ring)
  floors: number; floorH: number;
  base?: number;                 // starting floor index when stacked on another block (e.g. tower on podium)
  label: string;                 // generic role, e.g. "Podium", "Tower" - never a real room or space name
};

export type Profile = { key: string; label: string; description: string; blocks: Block[] };

const FH = 0.9;

export const PROFILES: Profile[] = [
  { key: "tower", label: "High-rise tower", description: "A generic podium with a tall tower above, typical of downtown office towers.", blocks: [
    { kind: "box", x: 0, z: 0, w: 14, d: 12, floors: 2, floorH: FH * 1.3, label: "Podium" },
    { kind: "box", x: 0, z: 0, w: 8, d: 8, floors: 14, floorH: FH, base: 2, label: "Tower" },
  ]},
  { key: "midrise", label: "Mid-rise building", description: "A generic mid-rise block of a handful of floors, typical of suburban offices and mixed-use buildings.", blocks: [
    { kind: "box", x: 0, z: 0, w: 14, d: 10, floors: 6, floorH: FH, label: "Main block" },
  ]},
  { key: "lowrise-box", label: "Low-rise box", description: "A generic single-storey big box with a large roof, typical of stores, warehouses and supermarkets.", blocks: [
    { kind: "box", x: 0, z: 0, w: 22, d: 15, floors: 1, floorH: FH * 2.2, label: "Sales floor and back of house" },
  ]},
  { key: "campus", label: "Campus", description: "A generic group of separate low and mid-rise buildings sharing utilities, typical of office parks and studio lots.", blocks: [
    { kind: "box", x: -9, z: -4, w: 9, d: 7, floors: 4, floorH: FH, label: "Building A" },
    { kind: "box", x: 4, z: -5, w: 10, d: 6, floors: 3, floorH: FH, label: "Building B" },
    { kind: "box", x: -2, z: 7, w: 12, d: 6, floors: 2, floorH: FH * 1.4, label: "Building C" },
  ]},
  { key: "arena", label: "Indoor arena", description: "A generic round enclosed arena with a roof over the event floor and seating.", blocks: [
    { kind: "cyl", x: 0, z: 0, w: 22, d: 0, floors: 4, floorH: FH * 1.2, label: "Arena bowl" },
  ]},
  { key: "stadium", label: "Open-air stadium", description: "A generic open bowl of seating tiers around a playing field.", blocks: [
    { kind: "ring", x: 0, z: 0, w: 30, d: 18, floors: 4, floorH: FH * 1.3, label: "Seating bowl" },
  ]},
  { key: "theater", label: "Theater", description: "A generic auditorium block with a taller stage house, typical of performing arts centers and cinemas.", blocks: [
    { kind: "box", x: -3, z: 0, w: 12, d: 12, floors: 3, floorH: FH * 1.2, label: "Auditorium" },
    { kind: "box", x: 6, z: 0, w: 6, d: 10, floors: 6, floorH: FH * 1.1, label: "Stage house" },
  ]},
  { key: "hall", label: "Exhibition hall", description: "A generic long-span hall with a large open floor, typical of convention centers and expo halls.", blocks: [
    { kind: "box", x: 0, z: 0, w: 26, d: 16, floors: 1, floorH: FH * 3, label: "Exhibit hall" },
    { kind: "box", x: 0, z: 10.5, w: 26, d: 5, floors: 2, floorH: FH * 1.5, label: "Meeting rooms and concourse" },
  ]},
  { key: "mall", label: "Shopping center", description: "A generic two-level mall with a central concourse and larger anchor blocks at each end.", blocks: [
    { kind: "box", x: 0, z: 0, w: 22, d: 8, floors: 2, floorH: FH * 1.3, label: "Concourse and shops" },
    { kind: "box", x: -15, z: 0, w: 8, d: 12, floors: 2, floorH: FH * 1.5, label: "Anchor block" },
    { kind: "box", x: 15, z: 0, w: 8, d: 12, floors: 2, floorH: FH * 1.5, label: "Anchor block" },
  ]},
  { key: "outdoor-site", label: "Outdoor event site", description: "A generic open site with temporary structures, typical of festivals, fairs and outdoor events.", blocks: [
    { kind: "tent", x: -8, z: -4, w: 8, d: 6, floors: 1, floorH: FH * 1.6, label: "Temporary stage" },
    { kind: "tent", x: 6, z: -6, w: 6, d: 5, floors: 1, floorH: FH * 1.2, label: "Temporary pavilion" },
    { kind: "tent", x: 4, z: 6, w: 9, d: 4, floors: 1, floorH: FH * 1.1, label: "Temporary pavilion" },
  ]},
  { key: "hotel-tower", label: "Hotel tower", description: "A generic hotel with a public podium (lobby, meeting rooms, restaurants) and a slab of guest floors above.", blocks: [
    { kind: "box", x: 0, z: 0, w: 18, d: 12, floors: 2, floorH: FH * 1.3, label: "Public podium" },
    { kind: "box", x: 0, z: 0, w: 15, d: 5, floors: 16, floorH: FH * 0.85, base: 2, label: "Guest floors" },
  ]},
  { key: "resort", label: "Resort", description: "A generic resort with a mid-rise main building and low wings spread across a site.", blocks: [
    { kind: "box", x: 0, z: 0, w: 12, d: 8, floors: 6, floorH: FH, label: "Main building" },
    { kind: "box", x: -12, z: 4, w: 10, d: 5, floors: 3, floorH: FH, label: "Low wing" },
    { kind: "box", x: 12, z: 4, w: 10, d: 5, floors: 3, floorH: FH, label: "Low wing" },
    { kind: "box", x: 0, z: 11, w: 8, d: 6, floors: 1, floorH: FH * 1.6, label: "Amenity pavilion" },
  ]},
];
export const PROFILE_KEYS = PROFILES.map((p) => p.key);
export const getProfile = (key: string) => PROFILES.find((p) => p.key === key) ?? PROFILES[0];

/** Viewer layers. `systemLayers` are the building_systems `layer` values whose records belong to this viewer layer. */
export type ViewerLayer = { key: string; label: string; color: string; systemLayers: string[]; drawn: string };
export const VIEWER_LAYERS: ViewerLayer[] = [
  { key: "envelope", label: "Envelope and structure", color: "--series-1", systemLayers: ["envelope", "structural"], drawn: "The outer shell and floor plates of each volume." },
  { key: "hvac", label: "HVAC and mechanical", color: "--series-2", systemLayers: ["mechanical", "environmental"], drawn: "Generic rooftop units and a vertical air riser." },
  { key: "electrical", label: "Electrical", color: "--series-4", systemLayers: ["electrical"], drawn: "A schematic distribution spine at ground level with a vertical riser." },
  { key: "plumbing", label: "Plumbing and water", color: "--series-3", systemLayers: ["plumbing"], drawn: "A schematic water riser and ground-level main." },
  { key: "vertical", label: "Vertical transport", color: "--series-7", systemLayers: ["vertical-transport"], drawn: "A generic core shaft through multi-storey volumes." },
  { key: "lifesafety", label: "Life safety", color: "--series-8", systemLayers: ["life-safety"], drawn: "A band at every floor showing that fire alarm, sprinkler, egress lighting and smoke control cover each level. Device locations are not shown." },
  { key: "automation", label: "Building automation and network", color: "--highlight", systemLayers: ["digital", "facility-management"], drawn: "An abstract plane linking the other systems, representing monitoring and control. No network details are shown." },
  { key: "sustainability", label: "Energy and sustainability", color: "--series-6", systemLayers: ["energy", "sustainability"], drawn: "Generic rooftop solar and an energy storage block." },
];
export const LAYER_KEYS = VIEWER_LAYERS.map((l) => l.key);
export const viewerLayerFor = (systemLayer: string) => VIEWER_LAYERS.find((l) => l.systemLayers.includes(systemLayer))?.key ?? null;

/** Top of a block (in floor units * floorH), including any base it sits on. */
export function blockBaseY(b: Block, blocks: Block[]): number {
  if (!b.base) return 0;
  const under = blocks.find((o) => o !== b && !o.base && Math.abs(o.x - b.x) < o.w / 2 && Math.abs(o.z - b.z) < o.d / 2);
  return under ? under.floors * under.floorH : b.base * FH;
}
export function profileExtent(p: Profile) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, maxY = 0;
  for (const b of p.blocks) {
    minX = Math.min(minX, b.x - b.w / 2); maxX = Math.max(maxX, b.x + b.w / 2);
    const dd = b.kind === "cyl" || b.kind === "ring" ? b.w : b.d;
    minZ = Math.min(minZ, b.z - dd / 2); maxZ = Math.max(maxZ, b.z + dd / 2);
    maxY = Math.max(maxY, blockBaseY(b, p.blocks) + b.floors * b.floorH);
  }
  return { minX, maxX, minZ, maxZ, maxY, span: Math.max(maxX - minX, maxZ - minZ, maxY) };
}
