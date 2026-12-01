import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { formatDuration, formatNgn } from '../lib/scheduling';
import { ServiceCategory, ServiceItem } from '../types';
import { ResilientImage } from './ResilientImage';

interface ServicesViewProps {
  categories: ServiceCategory[];
  services: ServiceItem[];
  onBookService: (serviceId: number) => void;
}

export function ServicesView({
  categories,
  services,
  onBookService,
}: ServicesViewProps) {
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return services.filter((s) => {
      if (activeCategory !== 'all' && s.categorySlug !== activeCategory) {
        return false;
      }
      if (
        q &&
        !s.name.toLowerCase().includes(q) &&
        !s.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [services, activeCategory, query]);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-6 sm:space-y-10">
      <div className="space-y-3 sm:space-y-4 pb-6 sm:pb-8 border-b border-[#E2D6C8]">
        <p className="text-xs tracking-[0.2em] uppercase text-[#9D6B67]">
          Ray Empire Menu
        </p>
        <h1 className="font-serif-display text-3xl sm:text-5xl font-medium text-[#2C201B] text-balance">
          Hair, Nails, Lashes &amp; Beauty Services
        </h1>
        <p className="text-sm text-[#6B584E] max-w-2xl leading-relaxed">
          Every appointment begins with a personalized consultation and botanical
          preparation. Select any service below to view live availability.
        </p>
      </div>

      {/* Category Filter Tabs & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-4">
        <div
          className="flex flex-nowrap sm:flex-wrap gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1 sm:pb-0"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === 'all'}
            onClick={() => setActiveCategory('all')}
            className={`min-h-[44px] px-4 py-2 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              activeCategory === 'all'
                ? 'bg-[#2C201B] text-[#FAF7F2] border-[#2C201B]'
                : 'bg-white text-[#6B584E] border-[#E2D6C8] hover:text-[#2C201B]'
            }`}
          >
            All Services ({services.length})
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={activeCategory === c.slug}
              onClick={() => setActiveCategory(c.slug)}
              className={`min-h-[44px] px-4 py-2 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                activeCategory === c.slug
                  ? 'bg-[#2C201B] text-[#FAF7F2] border-[#2C201B]'
                  : 'bg-white text-[#6B584E] border-[#E2D6C8] hover:text-[#2C201B]'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#6B584E] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            aria-label="Search services"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search rituals..."
            className="w-full min-h-[44px] pl-10 pr-4 py-2 bg-white border border-[#D8CBB8] text-base sm:text-xs text-[#2C201B] focus:outline-none focus:border-[#2C201B]"
          />
        </div>
      </div>

      {/* Services Grid */}
      {filtered.length === 0 ? (
        <div className="p-8 sm:p-10 bg-white border border-[#E2D6C8] text-center space-y-3">
          <p className="font-serif-display text-2xl text-[#2C201B]">
            No matching services found
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveCategory('all');
              setQuery('');
            }}
            className="min-h-[44px] px-4 text-xs text-[#9D6B67] underline"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {filtered.map((svc) => (
            <article
              key={svc.id}
              className="bg-white border border-[#E2D6C8] flex flex-col justify-between"
            >
              <div>
                <div className="aspect-[4/3] overflow-hidden bg-[#F2ECE3]">
                  <ResilientImage
                    src={svc.imageUrl}
                    alt={svc.name}
                    className={`w-full h-full object-cover ${
                      svc.slug === 'tattoo-brow'
                        ? 'object-[50%_58%] scale-[1.08]'
                        : svc.slug === 'hair-revamp-styling'
                          ? 'object-[50%_20%] scale-[1.08]'
                          : svc.slug === 'pedicure-manicure' || svc.slug === 'nails-of-all-kind' || svc.slug === 'sales-of-wigs-beauty-products'
                            ? 'object-center'
                            : 'object-[50%_22%]'
                    }`}
                    fallbackTitle={svc.name}
                  />
                </div>
                <div className="p-5 sm:p-6 space-y-2">
                  <div className="flex items-center gap-2 text-xs text-[#6B584E]">
                    <span>{svc.categoryName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {formatDuration(svc.durationMinutes)}
                    </span>
                  </div>
                  <h2 className="font-serif-display text-2xl font-medium text-[#2C201B]">
                    {svc.name}
                  </h2>
                  <p className="text-xs text-[#6B584E] leading-relaxed">
                    {svc.description}
                  </p>
                </div>
              </div>

              <div className="px-5 sm:px-6 py-4 border-t border-[#E2D6C8] flex items-center justify-between gap-3">
                <span className="text-base font-semibold text-[#2C201B] tabular-nums">
                  {formatNgn(svc.priceNgn)}
                </span>
                <button
                  type="button"
                  onClick={() => onBookService(svc.id)}
                  className="min-h-[44px] px-5 py-2.5 bg-[#2C201B] text-[#FAF7F2] text-xs font-medium hover:bg-[#3F2E27] transition-colors whitespace-nowrap"
                >
                  Book Appointment
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
