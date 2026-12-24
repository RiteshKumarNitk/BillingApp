import type { SiteConfig, SiteData, SiteSection } from '@/lib/website/studio/types';

export type Updater = (fn: (c: SiteConfig) => SiteConfig) => void;

export interface PanelProps {
  config: SiteConfig;
  update: Updater;
  data: SiteData;
  /** The showcase customizer: same editor, nothing is saved. */
  demo: boolean;
}

export function updateSection(config: SiteConfig, id: string, fn: (s: SiteSection) => SiteSection): SiteConfig {
  return { ...config, sections: config.sections.map((s) => (s.id === id ? fn(s) : s)) };
}

/** Patch a section's `data` keeping its discriminated type. */
export function withData<S extends SiteSection>(s: S, patch: Partial<S['data']>): S {
  return { ...s, data: { ...s.data, ...patch } };
}

export const SECTION_LABELS: Record<SiteSection['type'], { label: string; hint: string }> = {
  hero: { label: 'Hero banner', hint: 'The big first screen with your headline' },
  featured: { label: 'Featured dishes', hint: 'Hand-picked products from your menu' },
  popular: { label: 'Popular items', hint: 'Best sellers, picked by you' },
  categories: { label: 'Food categories', hint: 'Links into each part of your menu' },
  offers: { label: 'Special offers', hint: 'Deals and promotions' },
  menu: { label: 'Menu preview', hint: 'A few items from each category' },
  about: { label: 'About the restaurant', hint: 'Your story and a photo' },
  gallery: { label: 'Photo gallery', hint: 'Up to 12 photos' },
  hours: { label: 'Opening hours', hint: 'Your weekly timings' },
  contact: { label: 'Contact information', hint: 'Phone, email and a message form' },
  location: { label: 'Location & map', hint: 'Address with a map' },
  social: { label: 'Social links', hint: 'Instagram, Facebook and more' },
};

export function availableCount(data: SiteData) {
  return data.products.length;
}
