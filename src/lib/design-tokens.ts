/**
 * Centralized Design System Tokens — Neighborhood Sustainability Hub
 * Derived from the Awwards-caliber editorial design language:
 * Natural deep ink loam base, Cormorant Garamond serif display, Work Sans UI,
 * and the strictly functional 7-category waste accent system.
 */

export const PALETTE = {
  // Core Natural Neutral System
  inkLoam: "#161D18", // Dominant background base
  inkSurface: "#19211B", // Slightly elevated section base
  oliveSlate: "#232B25", // Card / panel elevated surface
  oliveElevated: "#2A342D", // Hover / active surface state
  earthLine: "#333D35", // Hairline borders and dividers
  naturalBone: "#EBE7DF", // Primary typography and high-contrast accents
  boneMuted: "#DCD7CD", // Hover / secondary bone
  sageAsh: "#9FA99D", // Secondary editorial text and quiet labels
  sageSubtle: "#6E776C", // Footnotes and timestamp metadata
} as const;

export const WASTE_CATEGORIES = [
  {
    id: "organic",
    name: "Organic",
    color: "#5B7B54",
    bgClass: "bg-[#5B7B54]",
    textClass: "text-[#5B7B54]",
    borderClass: "border-[#5B7B54]",
    desc: "Compost & wet biomass",
  },
  {
    id: "plastic",
    name: "Plastic",
    color: "#4A7A8C",
    bgClass: "bg-[#4A7A8C]",
    textClass: "text-[#4A7A8C]",
    borderClass: "border-[#4A7A8C]",
    desc: "Rigid & film polymers",
  },
  {
    id: "paper",
    name: "Paper",
    color: "#A89874",
    bgClass: "bg-[#A89874]",
    textClass: "text-[#A89874]",
    borderClass: "border-[#A89874]",
    desc: "Newsprint, tetra & pulp",
  },
  {
    id: "metal",
    name: "Metal",
    color: "#889098",
    bgClass: "bg-[#889098]",
    textClass: "text-[#889098]",
    borderClass: "border-[#889098]",
    desc: "Aluminium, tin & scrap",
  },
  {
    id: "glass",
    name: "Glass",
    color: "#4E8580",
    bgClass: "bg-[#4E8580]",
    textClass: "text-[#4E8580]",
    borderClass: "border-[#4E8580]",
    desc: "Flint, amber & culinary",
  },
  {
    id: "cardboard",
    name: "Cardboard",
    color: "#987352",
    bgClass: "bg-[#987352]",
    textClass: "text-[#987352]",
    borderClass: "border-[#987352]",
    desc: "Corrugated shipping cartons",
  },
  {
    id: "mixed",
    name: "Mixed",
    color: "#8A6D7C",
    bgClass: "bg-[#8A6D7C]",
    textClass: "text-[#8A6D7C]",
    borderClass: "border-[#8A6D7C]",
    desc: "Inert residual non-hazardous",
  },
] as const;

export type WasteCategoryId = typeof WASTE_CATEGORIES[number]["id"];

export const CATEGORY_COLORS: Record<string, string> = {
  organic: "#5B7B54",
  plastic: "#4A7A8C",
  paper: "#A89874",
  metal: "#889098",
  glass: "#4E8580",
  cardboard: "#987352",
  mixed: "#8A6D7C",
  hazardous: "#8A6D7C",
};

export function getCategoryToken(id: string) {
  const normalized = id.toLowerCase();
  return WASTE_CATEGORIES.find((c) => c.id === normalized || c.name.toLowerCase() === normalized) || {
    id: "mixed",
    name: id,
    color: "#8A6D7C",
    bgClass: "bg-[#8A6D7C]",
    textClass: "text-[#8A6D7C]",
    borderClass: "border-[#8A6D7C]",
    desc: "Unclassified stream",
  };
}
