import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { GalleryItem, ServiceItem } from '../types';
import { ResilientImage } from './ResilientImage';

interface GalleryViewProps {
  gallery: GalleryItem[];
  services: ServiceItem[];
  onBookNow: () => void;
}

export function GalleryView({ gallery, services, onBookNow }: GalleryViewProps) {
  const [selectedService, setSelectedService] = useState<string>('All');
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);

  const serviceFilters = useMemo(() => {
    const names = services.map((s) => s.name);
    for (const item of gallery) {
      if (item.category && !names.includes(item.category)) {
        names.push(item.category);
      }
    }
    return ['All', ...names];
  }, [services, gallery]);

  const filtered = useMemo(() => {
    if (selectedService === 'All') return gallery;
    return gallery.filter((g) => g.category === selectedService);
  }, [gallery, selectedService]);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-6 sm:space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 sm:pb-8 border-b border-[#E2D6C8]">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#9D6B67] mb-2">
            Client Lookbook by Service
          </p>
          <h1 className="font-serif-display text-3xl sm:text-5xl font-medium text-[#2C201B]">
            Ray Empire Lookbook
          </h1>
        </div>
        <button
          type="button"
          onClick={onBookNow}
          className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-[#2C201B] text-[#FAF7F2] text-xs font-medium hover:bg-[#3F2E27] whitespace-nowrap"
        >
          Reserve Your Look
        </button>
      </div>

      {/* Service Filter — Horizontal swipeable strip on mobile, wrapped on desktop */}
      <div
        className="flex flex-nowrap sm:flex-wrap gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1 sm:pb-0"
        role="tablist"
      >
        {serviceFilters.map((svcName) => (
          <button
            key={svcName}
            type="button"
            role="tab"
            aria-selected={selectedService === svcName}
            onClick={() => setSelectedService(svcName)}
            className={`min-h-[44px] px-4 py-2 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              selectedService === svcName
                ? 'bg-[#2C201B] text-[#FAF7F2] border-[#2C201B]'
                : 'bg-white text-[#6B584E] border-[#E2D6C8] hover:text-[#2C201B]'
            }`}
          >
            {svcName}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="p-8 sm:p-10 bg-white border border-[#E2D6C8] text-sm text-[#6B584E]">
          No client portfolio images uploaded for this service yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLightboxItem(item)}
              className="text-left bg-white border border-[#E2D6C8] overflow-hidden group transition-transform duration-200 hover:-translate-y-0.5"
            >
              <div className="aspect-[4/3] overflow-hidden bg-[#F2ECE3]">
                <ResilientImage
                  src={item.imageUrl}
                  alt={item.title}
                  fallbackTitle={item.title}
                  className="w-full h-full object-cover object-[50%_22%] transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-5">
                <p className="text-xs text-[#9D6B67]">{item.category}</p>
                <h2 className="font-serif-display text-2xl text-[#2C201B] mt-0.5">
                  {item.title}
                </h2>
                {item.caption && (
                  <p className="text-xs text-[#6B584E] mt-1.5 line-clamp-2">
                    {item.caption}
                  </p>
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C201B]/80 p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.title}
        >
          <div className="relative w-full max-w-2xl bg-[#FAF7F2] border border-[#E2D6C8] overflow-hidden max-h-[90dvh] flex flex-col">
            <button
              type="button"
              onClick={() => setLightboxItem(null)}
              aria-label="Close image preview"
              className="absolute right-3 top-3 z-10 min-h-[44px] min-w-[44px] flex items-center justify-center bg-[#FAF7F2]/95 text-[#2C201B] border border-[#E2D6C8]"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="max-h-[65dvh] overflow-hidden bg-[#F2ECE3] flex items-center justify-center">
              <ResilientImage
                src={lightboxItem.imageUrl}
                alt={lightboxItem.title}
                className="w-full h-full object-contain max-h-[65dvh]"
              />
            </div>
            <div className="p-5 border-t border-[#E2D6C8]">
              <p className="text-xs text-[#9D6B67]">{lightboxItem.category}</p>
              <h3 className="font-serif-display text-2xl text-[#2C201B]">
                {lightboxItem.title}
              </h3>
              {lightboxItem.caption && (
                <p className="text-xs text-[#6B584E] mt-1">
                  {lightboxItem.caption}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
