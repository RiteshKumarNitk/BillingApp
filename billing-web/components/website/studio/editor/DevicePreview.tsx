'use client';

import { forwardRef, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/ui/cn';

export type Device = 'desktop' | 'tablet' | 'mobile';
export const DEVICE_WIDTH: Record<Device, number> = { desktop: 1280, tablet: 820, mobile: 390 };

// Renders the site at a real device width (so its responsive layout is the one visitors get) and
// scales it down to fit the pane. Switching device only changes the frame size; the iframe and
// its state are kept.
const DevicePreview = forwardRef<HTMLIFrameElement, { src: string; device: Device; title?: string; className?: string }>(function DevicePreview(
  { src, device, title = 'Website preview', className }, ref
) {
  const wrap = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    // Ignore the 0x0 size the pane reports while it is hidden (Edit view on tablets and phones), so
    // the iframe stays mounted and switching back to Preview doesn't reload the whole site.
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize({ w: width, h: height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pad = device === 'desktop' ? 16 : 28;
  const width = DEVICE_WIDTH[device];
  const scale = size.w ? Math.min(1, (size.w - pad * 2) / width) : 0;
  const availH = Math.max(0, size.h - pad * 2);
  const frameH = scale ? (device === 'mobile' ? Math.min(844, availH / scale) : availH / scale) : 0;

  return (
    <div ref={wrap} className={cn('relative h-full w-full overflow-hidden', className)}>
      {scale > 0 && (
        <div
          className={cn('absolute left-1/2 overflow-hidden bg-white shadow-xl ring-1 ring-black/10', device === 'desktop' ? 'rounded-lg' : 'rounded-[1.6rem] ring-[6px] ring-gray-900')}
          style={{ width: width * scale, height: frameH * scale, top: pad, transform: 'translateX(-50%)' }}
        >
          <iframe
            ref={ref}
            src={src}
            title={title}
            className="block border-0 bg-white"
            style={{ width, height: frameH, transform: `scale(${scale})`, transformOrigin: '0 0' }}
          />
        </div>
      )}
    </div>
  );
});

export default DevicePreview;
