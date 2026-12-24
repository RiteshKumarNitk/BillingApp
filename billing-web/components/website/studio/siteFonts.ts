import { DM_Sans, Nunito, Poppins, Lora, Playfair_Display, Cormorant_Garamond, Bebas_Neue, Outfit, Marcellus, DM_Serif_Display } from 'next/font/google';

// The font presets of lib/website/studio/fonts.ts, self-hosted through next/font (no request to
// Google from a visitor's browser). Inter and Fraunces are already loaded app-wide by app/layout.tsx
// and reused from there. preload is off: a site uses two of these, and the browser only downloads
// the files of the faces that are actually rendered, so the unused ten cost nothing but CSS.

const dmSans = DM_Sans({ subsets: ['latin'], variable: '--site-ff-dm-sans', display: 'swap', preload: false });
const nunito = Nunito({ subsets: ['latin'], variable: '--site-ff-nunito', display: 'swap', preload: false });
const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--site-ff-poppins', display: 'swap', preload: false });
const lora = Lora({ subsets: ['latin'], variable: '--site-ff-lora', display: 'swap', preload: false });
const playfair = Playfair_Display({ subsets: ['latin'], variable: '--site-ff-playfair', display: 'swap', preload: false });
const cormorant = Cormorant_Garamond({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--site-ff-cormorant', display: 'swap', preload: false });
const bebas = Bebas_Neue({ subsets: ['latin'], weight: '400', variable: '--site-ff-bebas', display: 'swap', preload: false });
const outfit = Outfit({ subsets: ['latin'], variable: '--site-ff-outfit', display: 'swap', preload: false });
const marcellus = Marcellus({ subsets: ['latin'], weight: '400', variable: '--site-ff-marcellus', display: 'swap', preload: false });
const dmSerif = DM_Serif_Display({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--site-ff-dm-serif', display: 'swap', preload: false });

export const SITE_FONT_CLASSES = [dmSans, nunito, poppins, lora, playfair, cormorant, bebas, outfit, marcellus, dmSerif]
  .map((f) => f.variable)
  .join(' ');
