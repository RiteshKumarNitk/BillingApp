import { LayoutDashboard, Palette, Brush, LayoutList, FileText, UtensilsCrossed, BadgePercent, Settings2, Rocket, type LucideIcon } from 'lucide-react';

export type StudioTab = 'overview' | 'themes' | 'brand' | 'sections' | 'content' | 'menu' | 'offers' | 'settings' | 'publish';

export const STUDIO_TABS: { id: StudioTab; label: string; short: string; icon: LucideIcon; description: string }[] = [
  { id: 'overview', label: 'Website overview', short: 'Overview', icon: LayoutDashboard, description: 'Status, address and recent activity' },
  { id: 'themes', label: 'Themes & templates', short: 'Themes', icon: Palette, description: 'Pick the design of your website' },
  { id: 'brand', label: 'Brand identity', short: 'Brand', icon: Brush, description: 'Name, logo, colours and fonts' },
  { id: 'sections', label: 'Pages & sections', short: 'Sections', icon: LayoutList, description: 'Header, homepage sections and footer' },
  { id: 'content', label: 'Website content', short: 'Content', icon: FileText, description: 'Contact details, hours and social links' },
  { id: 'menu', label: 'Menu & categories', short: 'Menu', icon: UtensilsCrossed, description: 'How your menu looks online' },
  { id: 'offers', label: 'Offers & promotions', short: 'Offers', icon: BadgePercent, description: 'Deals shown on your homepage' },
  { id: 'settings', label: 'Website settings', short: 'Settings', icon: Settings2, description: 'Pages, search engines and resets' },
  { id: 'publish', label: 'Preview & publish', short: 'Publish', icon: Rocket, description: 'Check, preview and go live' },
];
