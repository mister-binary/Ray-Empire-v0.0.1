import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { formatTimeDisplay } from '../lib/scheduling';
import { BusinessHour, BusinessSettings, StaffMember } from '../types';
import { ResilientImage } from './ResilientImage';

interface AboutViewProps {
  staff: StaffMember[];
  onBookNow: () => void;
}

export function AboutView({ staff, onBookNow }: AboutViewProps) {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-12 sm:space-y-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
        <div className="lg:col-span-6 space-y-5 sm:space-y-6 py-2 sm:py-4">
          <p className="text-xs tracking-[0.2em] uppercase text-[#9D6B67]">
            Our Philosophy
          </p>
          <h1 className="font-serif-display text-3xl sm:text-5xl font-medium text-[#2C201B] text-balance">
            Quiet Luxury Built Around Care and Precision
          </h1>
          <p className="text-sm text-[#6B584E] leading-relaxed">
            Located at Shandam Close Gate, Abacha Road, Maraba,
            Ray Empire was created for discerning guests who seek world-class
            hair artistry, nail health, and skin-first makeup in a calm,
            unhurried environment.
          </p>
          <p className="text-sm text-[#6B584E] leading-relaxed">
            Every suite is designed with natural travertine, diffused daylight,
            and hospital-grade sterilization protocols. We honour your schedule
            through measured booking intervals and thoughtful one-on-one
            consultations.
          </p>
          <button
            type="button"
            onClick={onBookNow}
            className="w-full sm:w-auto min-h-[48px] px-6 py-3 bg-[#2C201B] text-[#FAF7F2] text-xs font-medium hover:bg-[#3F2E27]"
          >
            Reserve an Appointment
          </button>
        </div>

        <div className="lg:col-span-6 h-[280px] sm:min-h-[340px] lg:h-auto bg-[#EAE0D5] overflow-hidden">
          <ResilientImage
            src="/src/assets/images/about_complex_lounge_1795956356167.jpg"
            alt="Ray Empire private sanctuary lounge"
          />
        </div>
      </div>

      <div className="space-y-8">
        <div className="pb-4 border-b border-[#E2D6C8]">
          <p className="text-xs tracking-[0.2em] uppercase text-[#9D6B67] mb-1">
            Artisan Collective
          </p>
          <h2 className="font-serif-display text-3xl text-[#2C201B]">
            Lead Specialists
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {staff.map((member) => (
            <div
              key={member.id}
              className="p-6 bg-white border border-[#E2D6C8] space-y-2"
            >
              <p className="text-xs text-[#9D6B67]">{member.specialty}</p>
              <h3 className="font-serif-display text-2xl text-[#2C201B]">
                {member.fullName}
              </h3>
              <p className="text-xs text-[#6B584E] leading-relaxed">
                {member.bio}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

interface ContactViewProps {
  settings: BusinessSettings | null;
  businessHours: BusinessHour[];
  onBookNow: () => void;
}

export function ContactView({
  settings,
  businessHours,
  onBookNow,
}: ContactViewProps) {
  const rawWhatsapp = (settings?.whatsapp || '07039345605').replace(
    /[^0-9]/g,
    '',
  );
  const whatsappDigits =
    rawWhatsapp.startsWith('0') && rawWhatsapp.length === 11
      ? `234${rawWhatsapp.slice(1)}`
      : rawWhatsapp;
  const displayAddress =
    settings?.address ||
    'Shandam Close Gate, Abacha Road, Maraba';

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-8 sm:space-y-12">
      <div className="pb-6 sm:pb-8 border-b border-[#E2D6C8]">
        <p className="text-xs tracking-[0.2em] uppercase text-[#9D6B67] mb-2">
          Concierge &amp; Location
        </p>
        <h1 className="font-serif-display text-3xl sm:text-5xl font-medium text-[#2C201B]">
          Connect With Ray Empire
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
        <div className="lg:col-span-5 space-y-6 bg-white border border-[#E2D6C8] p-5 sm:p-8">
          <div className="space-y-4 text-sm text-[#6B584E]">
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#9D6B67] shrink-0 mt-1" />
              <div>
                <p className="font-medium text-[#2C201B]">Sanctuary Address</p>
                <p>{displayAddress}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-4 h-4 text-[#9D6B67] shrink-0 mt-1" />
              <div>
                <p className="font-medium text-[#2C201B]">Telephone</p>
                <a
                  href={`tel:${(settings?.phone || '07039345605').replace(/[^+\d]/g, '')}`}
                  className="tabular-nums underline underline-offset-4 hover:text-[#2C201B] inline-block py-1"
                >
                  {settings?.phone || '07039345605'}
                </a>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MessageCircle className="w-4 h-4 text-[#9D6B67] shrink-0 mt-1" />
              <div>
                <p className="font-medium text-[#2C201B]">WhatsApp Concierge</p>
                <a
                  href={`https://wa.me/${whatsappDigits}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#9D6B67] underline underline-offset-4 tabular-nums inline-block py-1"
                >
                  {settings?.whatsapp || '07039345605'}
                </a>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-[#9D6B67] shrink-0 mt-1" />
              <div>
                <p className="font-medium text-[#2C201B]">Email</p>
                <a
                  href={`mailto:${settings?.email || 'concierge@rayempire.ng'}`}
                  className="underline underline-offset-4 hover:text-[#2C201B] inline-block py-1"
                >
                  {settings?.email || 'concierge@rayempire.ng'}
                </a>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#E2D6C8] space-y-2">
            <h2 className="font-serif-display text-2xl text-[#2C201B]">
              Opening Hours
            </h2>
            <div className="divide-y divide-[#E2D6C8] text-xs">
              {businessHours.map((h) => (
                <div
                  key={h.dayOfWeek}
                  className="py-2 flex items-center justify-between"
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

          <button
            type="button"
            onClick={onBookNow}
            className="w-full min-h-[48px] py-3 bg-[#2C201B] text-[#FAF7F2] text-xs font-medium hover:bg-[#3F2E27]"
          >
            Book an Appointment
          </button>
        </div>

        {/* Architectural Map Layout */}
        <div className="lg:col-span-7 bg-[#F2ECE3] border border-[#E2D6C8] p-5 sm:p-8 flex flex-col justify-between min-h-[340px] sm:min-h-[380px]">
          <div className="space-y-2">
            <p className="text-xs tracking-[0.2em] uppercase text-[#9D6B67]">
              Maraba · Map Location
            </p>
            <h2 className="font-serif-display text-2xl sm:text-3xl text-[#2C201B] leading-snug">
              {displayAddress}
            </h2>
            <p className="text-xs text-[#6B584E] max-w-md">
              Convenient guest parking is available right by Shandam Close Gate
              along Abacha Road. Please arrive 10 minutes prior to
              your scheduled ritual for check-in and botanical tea service.
            </p>
          </div>

          <div className="my-6 flex-1 border border-[#D8CBB8] bg-[#FAF7F2] relative overflow-hidden flex items-center justify-center p-4 sm:p-6 min-h-[230px]">
            {/* Architectural street grid SVG for Shandam Close Gate, Abacha Road, Maraba */}
            <svg
              viewBox="0 0 420 220"
              className="w-full h-full max-h-60 text-[#D8CBB8]"
              aria-label="Map layout showing Ray Empire at Shandam Close Gate, Abacha Road, Maraba"
              role="img"
            >
              {/* Secondary district lanes */}
              <line x1="0" y1="45" x2="420" y2="45" stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" />
              <line x1="0" y1="168" x2="420" y2="168" stroke="currentColor" strokeWidth="1.5" />
              <line x1="95" y1="0" x2="95" y2="220" stroke="currentColor" strokeWidth="1.5" />
              <line x1="315" y1="0" x2="315" y2="220" stroke="currentColor" strokeWidth="1.5" />

              {/* Main corridors: Abacha Road & Shandam Close Gate turnoff */}
              <line x1="0" y1="108" x2="420" y2="108" stroke="#C6B299" strokeWidth="6" />
              <line x1="0" y1="108" x2="420" y2="108" stroke="#FAF7F2" strokeWidth="1" strokeDasharray="8 6" />
              <line x1="175" y1="0" x2="175" y2="220" stroke="#D8CBB8" strokeWidth="4" />

              {/* District / street labels */}
              <text
                x="18"
                y="96"
                fill="#6B584E"
                fontSize="10"
                fontWeight="600"
                letterSpacing="1.8"
              >
                ABACHA ROAD
              </text>
              <text
                x="332"
                y="96"
                fill="#6B584E"
                fontSize="10"
                fontWeight="600"
                letterSpacing="1.8"
              >
                MARABA
              </text>
              <text
                x="185"
                y="26"
                fill="#9D6B67"
                fontSize="9"
                fontWeight="600"
                letterSpacing="1.2"
              >
                SHANDAM CLOSE GATE
              </text>

              {/* Ray Empire Pin (right before Abacha junction) */}
              <circle cx="175" cy="108" r="24" fill="#EAE0D5" fillOpacity="0.85" stroke="#9D6B67" strokeWidth="1.5" />
              <circle cx="175" cy="108" r="7" fill="#2C201B" />
              <circle cx="175" cy="108" r="2.5" fill="#FAF7F2" />
            </svg>
            <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:bottom-4 sm:left-4 bg-white/95 border border-[#E2D6C8] px-3.5 py-2 text-xs shadow-sm max-w-sm">
              <p className="font-semibold text-[#2C201B]">Ray Empire Sanctuary</p>
              <p className="text-[#6B584E]">{displayAddress}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B584E]">
            <span>9.0294° N, 7.6085° E · Shandam Close Gate, Abacha Road, Maraba</span>
            <a
              href={`https://maps.google.com/?q=${encodeURIComponent(displayAddress)}`}
              target="_blank"
              rel="noreferrer"
              className="text-[#2C201B] underline underline-offset-4 font-medium min-h-[40px] inline-flex items-center"
            >
              Open in Google Maps
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
