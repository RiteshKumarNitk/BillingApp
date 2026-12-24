import type { SiteConfig } from './types';

// Checks shared by the Studio editor (shown before publishing) and the publish action (enforced).
// Kept apart from schema.ts so the editor can use them without bundling the zod schema.

/** Things a live site must have, beyond a valid shape. */
export function publishProblems(config: Pick<SiteConfig, 'brand' | 'sections' | 'contact'>, productCount: number): string[] {
  const problems: string[] = [];
  if (!config.brand.siteName.trim()) problems.push('Add your restaurant name (Brand identity).');
  const hero = config.sections.find((s) => s.type === 'hero');
  if (hero && hero.type === 'hero' && !hero.data.heading.trim()) problems.push('Add a headline to the hero banner (Pages & sections).');
  if (!config.contact.phone.trim() && !config.contact.email.trim()) problems.push('Add a phone number or email so customers can reach you (Website content).');
  if (productCount === 0) problems.push('Add at least one available product so the menu is not empty (Products page).');
  return problems;
}

const AREA: Record<string, string> = {
  brand: 'Brand identity', appearance: 'Brand identity', header: 'Header', footer: 'Footer', menu: 'Menu & categories',
  contact: 'Website content', seo: 'Website settings', pages: 'Website settings', theme: 'Theme', sections: 'Pages & sections',
};

/** Where in the Studio a validation path points, for error messages ("Website content → email"). */
export function describePath(path: (string | number | symbol)[]): string {
  const [root, ...rest] = path.map(String);
  const area = AREA[root] ?? root;
  const field = rest.filter((p) => !/^\d+$/.test(p) && p !== 'data').pop();
  return field && field !== root ? `${area} → ${field}` : area;
}
