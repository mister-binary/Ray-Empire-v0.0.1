import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  CalendarCheck,
  Home,
  Image as ImageIcon,
  Menu,
  Scissors,
  User,
  X,
} from 'lucide-react';
import { auth } from './lib/firebase';
import { apiRequest, setAuthToken } from './lib/api';
import { Profile, PublicOverview } from './types';
import { HomeView } from './components/HomeView';
import { ServicesView } from './components/ServicesView';
import { GalleryView } from './components/GalleryView';
import { AboutView, ContactView } from './components/AboutContactView';
import { CustomerPortal } from './components/CustomerPortal';
import { AdminDashboard } from './components/AdminDashboard';
import { BookingModal } from './components/BookingModal';
import { AuthModal } from './components/AuthModal';

type PageRoute =
  | 'home'
  | 'services'
  | 'gallery'
  | 'about'
  | 'contact'
  | 'portal'
  | 'admin';

export default function App() {
  const [page, setPage] = useState<PageRoute>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [overview, setOverview] = useState<PublicOverview | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  const [currentUser, setCurrentUser] = useState<Profile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<
    'login' | 'register' | 'reset' | 'admin'
  >('login');

  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingServiceId, setBookingServiceId] = useState<number | null>(null);
  const [portalRefreshSignal, setPortalRefreshSignal] = useState(0);

  const loadOverview = useCallback(async () => {
    setOverviewError(null);
    try {
      const data = await apiRequest<PublicOverview>('/api/public/overview');
      setOverview(data);
    } catch (err: unknown) {
      setOverviewError(
        err instanceof Error
          ? err.message
          : 'Unable to load Ray Empire catalogue.',
      );
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) return;
      try {
        const token = await fbUser.getIdToken();
        setAuthToken(token);
        const { profile } = await apiRequest<{ profile: Profile }>('/api/auth/me');
        setCurrentUser(profile);
      } catch {
        // Ignore silent sync errors when user signs in via local session
      }
    });
    return () => unsub();
  }, []);

  function navigate(target: PageRoute) {
    setPage(target);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openBooking(serviceId?: number) {
    setBookingServiceId(serviceId ?? null);
    setBookingModalOpen(true);
    setMobileMenuOpen(false);
  }

  function openAuth(mode: 'login' | 'register' | 'reset' | 'admin' = 'login') {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
    setMobileMenuOpen(false);
  }

  async function handleSignOut() {
    setAuthToken(null);
    setCurrentUser(null);
    try {
      await signOut(auth);
    } catch {
      // Ignore if not Firebase session
    }
    if (page === 'portal' || page === 'admin') {
      navigate('home');
    }
  }

  const accountNavLabel = !currentUser
    ? 'Account'
    : currentUser.role === 'admin'
      ? 'Admin'
      : 'My Portal';

  function handleAccountNavClick() {
    if (!currentUser) {
      openAuth('login');
    } else if (currentUser.role === 'admin') {
      navigate('admin');
    } else {
      navigate('portal');
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#2C201B] pb-16 md:pb-0">
      {/* TOP NAVIGATION BAR (3-Zone Contract) */}
      <header className="sticky top-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#E2D6C8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand Logo */}
          <button
            type="button"
            onClick={() => navigate('home')}
            aria-label="Ray Empire"
            className="flex items-center shrink-0 min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C201B]"
          >
            <img
              src="/assets/aistudio/Ray_Empire_Beauty_Salon_Logo_fe196b1b.png"
              alt="Ray Empire Beauty Salon"
              className="h-10 sm:h-14 w-auto object-contain"
            />
          </button>

          {/* Zone 2: 5 Concise Single-Line Navigation Links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-7 text-xs font-medium text-[#6B584E]"
          >
            <button
              type="button"
              onClick={() => navigate('services')}
              className={`hover:text-[#2C201B] transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                page === 'services'
                  ? 'text-[#2C201B] border-b border-[#2C201B]'
                  : ''
              }`}
            >
              Services
            </button>
            <button
              type="button"
              onClick={() => navigate('gallery')}
              className={`hover:text-[#2C201B] transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                page === 'gallery'
                  ? 'text-[#2C201B] border-b border-[#2C201B]'
                  : ''
              }`}
            >
              Gallery
            </button>
            <button
              type="button"
              onClick={() => navigate('about')}
              className={`hover:text-[#2C201B] transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                page === 'about'
                  ? 'text-[#2C201B] border-b border-[#2C201B]'
                  : ''
              }`}
            >
              About
            </button>
            <button
              type="button"
              onClick={() => navigate('contact')}
              className={`hover:text-[#2C201B] transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                page === 'contact'
                  ? 'text-[#2C201B] border-b border-[#2C201B]'
                  : ''
              }`}
            >
              Contact
            </button>
            <button
              type="button"
              onClick={handleAccountNavClick}
              className={`hover:text-[#2C201B] transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                page === 'portal' || page === 'admin'
                  ? 'text-[#2C201B] border-b border-[#2C201B]'
                  : ''
              }`}
            >
              {accountNavLabel}
            </button>
          </nav>

          {/* Zone 3: Single Primary Action + Mobile Menu Trigger */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openBooking()}
              className="px-3.5 sm:px-4 min-h-[40px] sm:min-h-[38px] bg-[#2C201B] text-[#FAF7F2] text-xs font-medium hover:bg-[#3F2E27] transition-colors whitespace-nowrap shrink-0 flex items-center justify-center"
            >
              <span className="sm:hidden">Book Now</span>
              <span className="hidden sm:inline">Book Appointment</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center text-[#2C201B] -mr-2"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile Navigation"
            className="md:hidden border-t border-[#E2D6C8] bg-[#FAF7F2] px-4 py-3 divide-y divide-[#E2D6C8]/60 shadow-lg"
          >
            {(
              [
                ['home', 'Home'],
                ['services', 'Services'],
                ['gallery', 'Gallery'],
                ['about', 'About Us'],
                ['contact', 'Contact & Hours'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => navigate(key)}
                className={`w-full text-left min-h-[48px] px-2 text-sm flex items-center justify-between transition-colors ${
                  page === key
                    ? 'font-semibold text-[#2C201B]'
                    : 'text-[#6B584E] hover:text-[#2C201B]'
                }`}
              >
                <span>{label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={handleAccountNavClick}
              className="w-full text-left min-h-[48px] px-2 text-sm font-medium text-[#9D6B67] flex items-center justify-between"
            >
              <span>{accountNavLabel}</span>
            </button>
          </nav>
        )}
      </header>

      {/* MAIN CONTENT */}
      <main className="flex-1">
        {loadingOverview ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-8 py-16 space-y-6">
            <div className="h-96 bg-[#F2ECE3] animate-pulse border border-[#E2D6C8]" />
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-6">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-64 bg-[#F2ECE3] animate-pulse border border-[#E2D6C8]"
                />
              ))}
            </div>
          </div>
        ) : overviewError ? (
          <div className="max-w-xl mx-auto my-20 p-8 bg-white border border-[#D8B4B0] text-center space-y-4">
            <h1 className="font-serif-display text-3xl text-[#2C201B]">
              Sanctuary Temporarily Unavailable
            </h1>
            <p className="text-sm text-[#6B584E]">{overviewError}</p>
            <button
              type="button"
              onClick={loadOverview}
              className="px-5 py-2.5 bg-[#2C201B] text-[#FAF7F2] text-xs font-medium"
            >
              Retry Connection
            </button>
          </div>
        ) : overview ? (
          <>
            {page === 'home' && (
              <HomeView
                settings={overview.settings}
                businessHours={overview.businessHours}
                services={overview.services}
                gallery={overview.gallery}
                reviews={overview.reviews}
                onBookService={openBooking}
                onNavigate={(p) => navigate(p)}
              />
            )}

            {page === 'services' && (
              <ServicesView
                categories={overview.categories}
                services={overview.services}
                onBookService={(id) => openBooking(id)}
              />
            )}

            {page === 'gallery' && (
              <GalleryView
                gallery={overview.gallery}
                services={overview.services}
                onBookNow={() => openBooking()}
              />
            )}

            {page === 'about' && (
              <AboutView
                staff={overview.staff}
                onBookNow={() => openBooking()}
              />
            )}

            {page === 'contact' && (
              <ContactView
                settings={overview.settings}
                businessHours={overview.businessHours}
                onBookNow={() => openBooking()}
              />
            )}

            {page === 'portal' &&
              (currentUser ? (
                <CustomerPortal
                  profile={currentUser}
                  settings={overview.settings}
                  refreshSignal={portalRefreshSignal}
                  onProfileUpdated={setCurrentUser}
                  onBookNew={() => openBooking()}
                  onSignOut={handleSignOut}
                />
              ) : (
                <div className="max-w-lg mx-auto my-20 p-8 bg-white border border-[#E2D6C8] text-center space-y-4">
                  <h1 className="font-serif-display text-3xl text-[#2C201B]">
                    Guest Portal Sign-In
                  </h1>
                  <p className="text-sm text-[#6B584E]">
                    Sign in to view upcoming appointments, manage reservations,
                    or leave a review.
                  </p>
                  <button
                    type="button"
                    onClick={() => openAuth('login')}
                    className="px-6 py-2.5 bg-[#2C201B] text-[#FAF7F2] text-xs font-medium"
                  >
                    Sign In or Register
                  </button>
                </div>
              ))}

            {page === 'admin' &&
              (currentUser && currentUser.role === 'admin' ? (
                <AdminDashboard
                  profile={currentUser}
                  onDataChanged={loadOverview}
                  onSignOut={handleSignOut}
                />
              ) : (
                <div className="max-w-lg mx-auto my-20 p-8 bg-white border border-[#D8B4B0] text-center space-y-4">
                  <h1 className="font-serif-display text-3xl text-[#2C201B]">
                    Administrator Access Required
                  </h1>
                  <p className="text-sm text-[#6B584E]">
                    This console is restricted to Ray Empire administrators.
                  </p>
                  <div className="flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => openAuth('admin')}
                      className="px-5 py-2.5 bg-[#2C201B] text-[#FAF7F2] text-xs font-medium"
                    >
                      Administrator Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('home')}
                      className="px-5 py-2.5 bg-white border border-[#D8CBB8] text-xs font-medium"
                    >
                      Return Home
                    </button>
                  </div>
                </div>
              ))}
          </>
        ) : null}
      </main>

      {/* QUIET EDITORIAL FOOTER */}
      <footer className="border-t border-[#E2D6C8] bg-[#F2ECE3] py-10 sm:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 grid grid-cols-2 md:grid-cols-4 gap-8 text-xs text-[#6B584E]">
          <div className="col-span-2 space-y-3">
            <img
              src="/assets/aistudio/Ray_Empire_Beauty_Salon_Logo_fe196b1b.png"
              alt="Ray Empire Beauty Salon"
              className="h-14 sm:h-20 w-auto object-contain"
            />
            <p className="max-w-sm leading-relaxed">
              {overview?.settings?.tagline ||
                'Quiet Luxury Hair, Nail & Beauty Sanctuary'}.
            </p>
            <p>
              {overview?.settings?.address ||
                'Shandam Close Gate, Abacha Road, Maraba'}
            </p>
          </div>

          <div className="space-y-2">
            <p className="font-medium text-[#2C201B]">Sanctuary</p>
            <ul className="space-y-1">
              <li>
                <button
                  type="button"
                  onClick={() => navigate('services')}
                  className="py-1.5 hover:text-[#2C201B] text-left"
                >
                  Services Menu
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('gallery')}
                  className="py-1.5 hover:text-[#2C201B] text-left"
                >
                  Lookbook Gallery
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('about')}
                  className="py-1.5 hover:text-[#2C201B] text-left"
                >
                  About Us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('contact')}
                  className="py-1.5 hover:text-[#2C201B] text-left"
                >
                  Location &amp; Hours
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <p className="font-medium text-[#2C201B]">Connect</p>
            <ul className="space-y-1">
              <li>
                <a
                  href={overview?.settings?.instagramUrl || 'https://instagram.com'}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block py-1.5 hover:text-[#2C201B]"
                >
                  Instagram
                </a>
              </li>
              <li>
                <a
                  href={overview?.settings?.tiktokUrl || 'https://tiktok.com'}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block py-1.5 hover:text-[#2C201B]"
                >
                  TikTok
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openAuth('admin')}
                  className="py-1.5 hover:text-[#2C201B] text-left"
                >
                  Director Console
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-8 mt-8 sm:mt-10 pt-6 border-t border-[#E2D6C8] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#6B584E]">
          <span>© {new Date().getFullYear()} Ray Empire. All rights reserved.</span>
          <span>Hair · Nails · Beauty &amp; Wellness</span>
        </div>
      </footer>

      {/* MOBILE BOTTOM THUMB BAR */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-md border-t border-[#E2D6C8] pb-safe"
      >
        <div className="grid grid-cols-5 h-14 items-center">
          <button
            type="button"
            onClick={() => navigate('home')}
            className={`flex flex-col items-center justify-center h-full gap-0.5 text-[10px] font-medium transition-colors ${
              page === 'home' ? 'text-[#2C201B]' : 'text-[#6B584E]'
            }`}
          >
            <Home className={`w-5 h-5 ${page === 'home' ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
            <span>Home</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('services')}
            className={`flex flex-col items-center justify-center h-full gap-0.5 text-[10px] font-medium transition-colors ${
              page === 'services' ? 'text-[#2C201B]' : 'text-[#6B584E]'
            }`}
          >
            <Scissors className={`w-5 h-5 ${page === 'services' ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
            <span>Services</span>
          </button>
          <button
            type="button"
            onClick={() => openBooking()}
            className="flex flex-col items-center justify-center h-full gap-0.5 text-[10px] font-semibold text-[#9D6B67]"
          >
            <CalendarCheck className="w-5 h-5 stroke-[2.25]" />
            <span>Book</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('gallery')}
            className={`flex flex-col items-center justify-center h-full gap-0.5 text-[10px] font-medium transition-colors ${
              page === 'gallery' ? 'text-[#2C201B]' : 'text-[#6B584E]'
            }`}
          >
            <ImageIcon className={`w-5 h-5 ${page === 'gallery' ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
            <span>Gallery</span>
          </button>
          <button
            type="button"
            onClick={handleAccountNavClick}
            className={`flex flex-col items-center justify-center h-full gap-0.5 text-[10px] font-medium transition-colors ${
              page === 'portal' || page === 'admin' ? 'text-[#2C201B]' : 'text-[#6B584E]'
            }`}
          >
            <User
              className={`w-5 h-5 ${
                page === 'portal' || page === 'admin' ? 'stroke-[2.25]' : 'stroke-[1.75]'
              }`}
            />
            <span className="truncate max-w-[60px]">{accountNavLabel}</span>
          </button>
        </div>
      </nav>

      {/* MODALS */}
      {overview && (
        <BookingModal
          isOpen={bookingModalOpen}
          initialServiceId={bookingServiceId}
          categories={overview.categories}
          services={overview.services}
          staff={overview.staff}
          settings={overview.settings}
          currentUser={currentUser}
          onClose={() => setBookingModalOpen(false)}
          onRequireAuth={() => openAuth('login')}
          onBookingComplete={() => setPortalRefreshSignal((n) => n + 1)}
          onGoToPortal={() => navigate('portal')}
        />
      )}

      <AuthModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(profile) => {
          setCurrentUser(profile);
          setPortalRefreshSignal((n) => n + 1);
          if (profile.role === 'admin' && authModalMode === 'admin') {
            navigate('admin');
          }
        }}
      />
    </div>
  );
}
