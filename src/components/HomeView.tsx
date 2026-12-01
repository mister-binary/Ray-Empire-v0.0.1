import { ArrowRight, MapPin, Phone, Star, MessageCircle } from 'lucide-react';
import { formatDuration, formatNgn, formatTimeDisplay } from '../lib/scheduling';
import {
  BusinessHour,
  BusinessSettings,
  GalleryItem,
  PublicReview,
  ServiceItem,
} from '../types';
import { ResilientImage } from './ResilientImage';

interface HomeViewProps {
  settings: BusinessSettings | null;
  businessHours: BusinessHour[];
  services: ServiceItem[];
  gallery: GalleryItem[];
  reviews: PublicReview[];
  onBookService: (serviceId?: number) => void;
  onNavigate: (page: 'services' | 'gallery' | 'about' | 'contact') => void;
}

export function HomeView({
  settings,
  businessHours,
  services,
  gallery,
  reviews,
  onBookService,
  onNavigate,
}: HomeViewProps) {
  const featuredServices = services.filter((s) => s.isFeatured).slice(0, 4);
  const displayServices =
    featuredServices.length > 0 ? featuredServices : services.slice(0, 4);
  const featuredGallery = gallery.slice(0, 4);

  return (
    <div className="space-y-14 sm:space-y-24 pb-12 sm:pb-20">
      {/* 1. HERO SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 pt-4 sm:pt-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between py-1 sm:py-4 lg:py-8 space-y-6 sm:space-y-8">
            <div className="space-y-3.5 sm:space-y-5">
              <p className="text-[11px] sm:text-xs tracking-[0.2em] uppercase text-[#9D6B67]">
                {settings?.address ||
                  'Shandam Close Gate, Abacha Road, Maraba'}{' '}
                · By Appointment
              </p>
              <h1 className="font-serif-display text-[clamp(2.25rem,4.5vw,4.25rem)] leading-[1.06] font-medium text-[#2C201B] text-balance">
                A Quiet Sanctuary of Modern Beauty
              </h1>
              <p className="text-sm sm:text-base text-[#6B584E] leading-relaxed max-w-md">
                Ray Empire brings together bespoke hair artistry, nail
                couture, lash &amp; brow artistry, and luxury wigs inside an unhurried
                architectural space.
              </p>
            </div>

            <div className="space-y-5 sm:space-y-6">
              <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={() => onBookService()}
                  className="w-full sm:w-auto min-h-[48px] px-7 py-3 bg-[#2C201B] text-[#FAF7F2] text-sm font-medium hover:bg-[#3F2E27] transition-colors flex items-center justify-center gap-2.5 whitespace-nowrap"
                >
                  <span>Book an Appointment</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('services')}
                  className="w-full sm:w-auto min-h-[48px] px-5 py-3 text-sm font-medium text-[#2C201B] border border-[#D8CBB8] bg-white hover:bg-[#F2ECE3] transition-colors flex items-center justify-center whitespace-nowrap"
                >
                  Explore Service Menu
                </button>
              </div>

              <div className="pt-4 sm:pt-5 border-t border-[#E2D6C8] grid grid-cols-3 gap-3 sm:gap-4 text-xs">
                <div>
                  <p className="font-serif-display text-xl sm:text-2xl text-[#2C201B] tabular-nums">
                    {services.length}
                  </p>
                  <p className="text-[#6B584E]">Curated Rituals</p>
                </div>
                <div>
                  <p className="font-serif-display text-xl sm:text-2xl text-[#2C201B] tabular-nums">
                    3
                  </p>
                  <p className="text-[#6B584E]">Specialist Ateliers</p>
                </div>
                <div>
                  <p className="font-serif-display text-xl sm:text-2xl text-[#2C201B] tabular-nums">
                    7 Days
                  </p>
                  <p className="text-[#6B584E]">Concierge Care</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 relative h-[280px] sm:h-[460px] lg:h-[560px] bg-[#EAE0D5] overflow-hidden">
            <ResilientImage
              src="/assets/aistudio/Salon_30085543.jpg"
              alt="Ray Empire beauty salon interior with styling stations, hooded dryers, and manicure table"
              className="w-full h-full object-cover object-center"
              fallbackTitle="Ray Empire Sanctuary"
            />
            <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#2C201B]/65 to-transparent pointer-events-none" />
            <p className="absolute bottom-4 left-4 right-4 sm:bottom-5 sm:left-6 text-xs text-[#FAF7F2]/95 tracking-wide">
              {settings?.address ||
                'Shandam Close Gate, Abacha Road, Maraba'}{' '}
              · Hair, Nails &amp; Editorial Beauty
            </p>
          </div>
        </div>
      </section>

      {/* 2. FEATURED SERVICES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E2D6C8]">
          <div>
            <p className="text-xs tracking-[0.2em] uppercase text-[#9D6B67] mb-2">
              Signature Menu
            </p>
            <h2 className="font-serif-display text-3xl sm:text-4xl font-medium text-[#2C201B] text-balance">
              Curated Beauty Rituals
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('services')}
            className="text-xs font-medium text-[#2C201B] hover:text-[#9D6B67] flex items-center gap-1.5 underline underline-offset-4 whitespace-nowrap"
          >
            <span>View Full Service Menu</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {displayServices.map((svc) => (
            <article
              key={svc.id}
              className="bg-white border border-[#E2D6C8] flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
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
                <div className="p-5 space-y-2">
                  <div className="flex items-center gap-2 text-xs text-[#6B584E]">
                    <span>{svc.categoryName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {formatDuration(svc.durationMinutes)}
                    </span>
                  </div>
                  <h3 className="font-serif-display text-2xl font-medium text-[#2C201B]">
                    {svc.name}
                  </h3>
                  <p className="text-xs text-[#6B584E] leading-relaxed line-clamp-2">
                    {svc.description}
                  </p>
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-[#E2D6C8]/80 flex items-center justify-between">
                <span className="text-sm font-semibold text-[#2C201B] tabular-nums">
                  {formatNgn(svc.priceNgn)}
                </span>
                <button
                  type="button"
                  onClick={() => onBookService(svc.id)}
                  className="min-h-[40px] px-3 -mr-3 inline-flex items-center text-xs font-medium text-[#2C201B] hover:text-[#9D6B67] underline underline-offset-4"
                >
                  Book Ritual
                </button>
              </div>
            </article>
          ))}
        </div>
        <div className="pt-4 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-serif-display text-2xl font-medium text-[#2C201B]">
              Complete Service Directory
            </h3>
            <span className="text-xs text-[#6B584E] tabular-nums whitespace-nowrap">
              {services.length} Services
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 border-t border-[#E2D6C8]">
            {services.map((svc, idx) => (
              <div
                key={svc.id}
                className="py-3.5 border-b border-[#E2D6C8] flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-12 h-12 shrink-0 overflow-hidden bg-[#F2ECE3] border border-[#E2D6C8]">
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
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="text-xs text-[#9D6B67] tabular-nums shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <h4 className="font-serif-display text-lg sm:text-xl font-medium text-[#2C201B] leading-snug">
                        {svc.name}
                      </h4>
                    </div>
                    <p className="text-xs text-[#6B584E] mt-0.5 tabular-nums">
                      {svc.categoryName} · {formatDuration(svc.durationMinutes)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-4 pl-[62px] sm:pl-0 shrink-0">
                  <span className="text-sm font-semibold text-[#2C201B] tabular-nums">
                    {formatNgn(svc.priceNgn)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onBookService(svc.id)}
                    className="min-h-[40px] px-4 py-2 border border-[#D8CBB8] bg-white hover:bg-[#F2ECE3] text-xs font-medium text-[#2C201B] transition-colors whitespace-nowrap"
                  >
                    Book
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. ABOUT & WHY CHOOSE US */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch bg-[#F2ECE3] border border-[#E2D6C8] p-6 sm:p-10">
          <div className="lg:col-span-6 min-h-[300px] lg:min-h-[440px] bg-[#EAE0D5] overflow-hidden">
            <ResilientImage
              src="/src/assets/images/about_complex_lounge_1795956356167.jpg"
              alt="Ray Empire private guest relaxation lounge"
              fallbackTitle="Ray Empire Lounge"
            />
          </div>

          <div className="lg:col-span-6 flex flex-col justify-between space-y-8 py-2">
            <div className="space-y-4">
              <p className="text-xs tracking-[0.2em] uppercase text-[#9D6B67]">
                The Beauty Complex
              </p>
              <h2 className="font-serif-display text-3xl sm:text-4xl font-medium text-[#2C201B] text-balance">
                Craftsmanship Without the Rush
              </h2>
              <p className="text-sm text-[#6B584E] leading-relaxed">
                Designed as an antidote to hurried salons, Ray Empire pairs
                senior artisans with clinical-grade hygiene, botanical formulations,
                and serene acoustic architecture.
              </p>
            </div>

            <div className="space-y-4 divide-y divide-[#E2D6C8]">
              {[
                {
                  num: '01.',
                  title: 'Measured Appointment Pacing',
                  desc: 'Dedicated one-on-one reservations with buffer intervals so no guest is ever double-booked.',
                },
                {
                  num: '02.',
                  title: 'Master Artisans Across Three Disciplines',
                  desc: 'Specialized hair directors, Russian manicure technicians, and editorial complexion artists.',
                },
                {
                  num: '03.',
                  title: 'Hospitality-First Rituals',
                  desc: 'Complimentary botanical tea service, calming aromatherapy, and private bridal suites.',
                },
                {
                  num: '04.',
                  title: 'Transparent Pricing & Policies',
                  desc: 'Every duration, Naira rate, and rescheduling window is confirmed clearly prior to arrival.',
                },
              ].map((pillar) => (
                <div key={pillar.num} className="pt-4 first:pt-0">
                  <h3 className="text-sm font-semibold text-[#2C201B]">
                    <span className="font-serif-display text-lg text-[#9D6B67] mr-2">
                      {pillar.num}
                    </span>{' '}
                    {pillar.title}
                  </h3>
                  <p className="text-xs text-[#6B584E] mt-1">{pillar.desc}</p>
                </div>
              ))}
            </div>

            <div>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="text-xs font-medium text-[#2C201B] underline underline-offset-4 hover:text-[#9D6B67]"
              >
                Read Our Story
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4. FEATURED PORTFOLIO GALLERY */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E2D6C8]">
          <div>
            <p className="text-xs tracking-[0.2em] uppercase text-[#9D6B67] mb-2">
              Visual Portfolio
            </p>
            <h2 className="font-serif-display text-3xl sm:text-4xl font-medium text-[#2C201B]">
              Recent Editorial Work
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('gallery')}
            className="text-xs font-medium text-[#2C201B] hover:text-[#9D6B67] flex items-center gap-1.5 underline underline-offset-4 whitespace-nowrap"
          >
            <span>Explore Full Gallery</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {featuredGallery.map((item) => (
            <figure
              key={item.id}
              className="bg-white border border-[#E2D6C8] overflow-hidden"
            >
              <div className="aspect-[3/4] overflow-hidden bg-[#F2ECE3]">
                <ResilientImage
                  src={item.imageUrl}
                  alt={item.title}
                  fallbackTitle={item.title}
                />
              </div>
              <figcaption className="p-4">
                <p className="text-xs text-[#9D6B67]">{item.category}</p>
                <p className="font-serif-display text-xl text-[#2C201B] mt-0.5">
                  {item.title}
                </p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* 5. TESTIMONIALS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 space-y-10">
        <div className="pb-6 border-b border-[#E2D6C8]">
          <p className="text-xs tracking-[0.2em] uppercase text-[#9D6B67] mb-2">
            Guest Impressions
          </p>
          <h2 className="font-serif-display text-3xl sm:text-4xl font-medium text-[#2C201B]">
            Verified Reflections
          </h2>
        </div>

        {reviews.length === 0 ? (
          <p className="text-sm text-[#6B584E]">
            Guest impressions appear here once verified by our sanctuary concierge.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {reviews.slice(0, 3).map((r) => (
              <blockquote
                key={r.id}
                className="p-6 bg-white border border-[#E2D6C8] flex flex-col justify-between gap-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-1" aria-label={`${r.rating} out of 5 stars`}>
                    {Array.from({ length: r.rating }).map((_, idx) => (
                      <Star
                        key={idx}
                        className="w-3.5 h-3.5 fill-[#B08D57] text-[#B08D57]"
                      />
                    ))}
                  </div>
                  <p className="text-sm text-[#2C201B] leading-relaxed">
                    “{r.comment}”
                  </p>
                </div>
                <footer className="pt-4 border-t border-[#E2D6C8] text-xs">
                  <p className="font-semibold text-[#2C201B]">{r.customerName}</p>
                  <p className="text-[#6B584E] mt-0.5">{r.serviceName}</p>
                </footer>
              </blockquote>
            ))}
          </div>
        )}
      </section>

      {/* 6. CONTACT & LOCATION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 bg-white border border-[#E2D6C8] p-6 sm:p-10">
          <div className="lg:col-span-6 space-y-6">
            <div>
              <p className="text-xs tracking-[0.2em] uppercase text-[#9D6B67] mb-2">
                Visit Ray Empire
              </p>
              <h2 className="font-serif-display text-3xl sm:text-4xl font-medium text-[#2C201B]">
                Reserve Your Time in Maraba
              </h2>
            </div>

            <div className="space-y-3 text-sm text-[#6B584E]">
              <p className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#9D6B67] shrink-0 mt-1" />
                <span>
                  {settings?.address ||
                    'Shandam Close Gate, Abacha Road, Maraba'}
                </span>
              </p>
              <a
                href={`tel:${(settings?.phone || '07039345605').replace(/[^+\d]/g, '')}`}
                className="flex items-center gap-3 min-h-[40px] hover:text-[#2C201B]"
              >
                <Phone className="w-4 h-4 text-[#9D6B67] shrink-0" />
                <span className="tabular-nums underline underline-offset-4">
                  {settings?.phone || '07039345605'}
                </span>
              </a>
              {(() => {
                const rawWa = (settings?.whatsapp || '07039345605').replace(
                  /[^0-9]/g,
                  '',
                );
                const waDigits =
                  rawWa.startsWith('0') && rawWa.length === 11
                    ? `234${rawWa.slice(1)}`
                    : rawWa;
                return (
                  <a
                    href={`https://wa.me/${waDigits}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-3 min-h-[40px] hover:text-[#2C201B]"
                  >
                    <MessageCircle className="w-4 h-4 text-[#9D6B67] shrink-0" />
                    <span>
                      WhatsApp Concierge:{' '}
                      <span className="tabular-nums underline underline-offset-4">
                        {settings?.whatsapp || '07039345605'}
                      </span>
                    </span>
                  </a>
                );
              })()}
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => onBookService()}
                className="w-full sm:w-auto min-h-[48px] px-6 py-3 bg-[#2C201B] text-[#FAF7F2] text-xs font-medium hover:bg-[#3F2E27]"
              >
                Book an Appointment
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-3">
            <h3 className="font-serif-display text-2xl text-[#2C201B]">
              Sanctuary Hours
            </h3>
            <div className="divide-y divide-[#E2D6C8] border-y border-[#E2D6C8] text-xs">
              {businessHours.map((h) => (
                <div
                  key={h.dayOfWeek}
                  className="py-2.5 flex items-center justify-between"
                >
                  <span className="font-medium text-[#2C201B]">{h.dayName}</span>
                  <span className="text-[#6B584E] tabular-nums">
                    {h.isOpen
                      ? `${formatTimeDisplay(h.openTime)} – ${formatTimeDisplay(h.closeTime)}`
                      : 'Closed'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
