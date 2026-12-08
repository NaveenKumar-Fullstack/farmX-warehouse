/**
 * Figma image assets shipped in `public/`. Every page reads images from here,
 * never from a hard-coded path, so a renamed or replaced file changes in one place.
 * File names contain spaces, so they are URL-encoded once here.
 */
const pub = (file: string) => `/${encodeURIComponent(file)}`;

export const ASSETS = {
  /** Isometric FarmX warehouse (dashboard heroes, empty state). */
  warehouse: {src: pub('Warehouse Isometric Exterior.png'), w: 579, h: 225, alt: 'FarmX warehouse building'},
  /** "Smart Warehouse for Agri Commerce" banner (Warehouse Dashboard variant). */
  smartHero: {src: pub('Smart warehouse hero artwork.png'), w: 813, h: 279, alt: 'Smart Warehouse for Agri Commerce: FarmX warehouse with stacked feed and fertilizer'},
  /** "Inbound Operations" banner: Dock A1 / A2, forklift with FarmX pallets (Receiving & Inbound Management). Text is part of the artwork. */
  inboundHero: {src: pub('Inbound operations hero.png'), w: 759, h: 264, alt: 'Inbound Operations: receive, verify, and put away inventory with speed and accuracy'},
  /** FarmX truck photo (Alert information, shipment detail). */
  truckPhoto: {src: pub('Frame 2147225387.png'), w: 364, h: 212, alt: 'FarmX delivery truck'},
  /** Orange container truck cut-out (Inbound & Gate tile, active trucks). */
  truck: {src: pub('Untitled design (53) 1.png'), w: 137, h: 67, alt: 'FarmX container truck'},
  /** Forklift carrying pallets (Put-away tile). */
  forklift: {src: pub('Forklift with Pallets.png'), w: 92, h: 97, alt: 'Forklift with pallets'},
  /** Rack with cartons (Pick & Pack tile). */
  rack: {src: pub('Forklift with Pallets (1).png'), w: 86, h: 91, alt: 'Storage rack with cartons'},
  /** Truck on dock weighbridge (Dock Capacity tile). */
  dock: {src: pub('Forklift with Pallets (2).png'), w: 124, h: 84, alt: 'Truck at loading dock'},
  /** Labelled carton (Storage & Expiry tile). */
  box: {src: pub('Forklift with Pallets (4).png'), w: 100, h: 87, alt: 'Labelled carton'},
} as const;

export type AssetKey = keyof typeof ASSETS;
