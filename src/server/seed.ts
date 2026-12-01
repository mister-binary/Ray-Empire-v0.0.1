import { count } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  businessHours,
  businessSettings,
  galleryImages,
  profiles,
  serviceCategories,
  services,
  staffMembers,
} from '../db/schema.ts';
import { getInitialAdminEmail } from './auth.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeedData(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const [{ value: catCount }] = await db
    .select({ value: count() })
    .from(serviceCategories);

  if (catCount > 0) {
    return;
  }

  // 1. Business Settings
  await db.insert(businessSettings).values({
    businessName: 'Ray Empire',
    tagline: 'Quiet Luxury Hair, Nail & Beauty Sanctuary',
    address: 'Shandam Close Gate, Abacha Road, Maraba',
    phone: '07039345605',
    whatsapp: '07039345605',
    email: 'concierge@rayempire.ng',
    instagramUrl: 'https://instagram.com',
    tiktokUrl: 'https://tiktok.com',
    bookingNoticeHours: 2,
    cancellationNoticeHours: 12,
    slotIntervalMinutes: 30,
    concurrentCapacity: 2,
    cancellationPolicy:
      'Appointments may be cancelled or rescheduled up to 12 hours before your scheduled ritual without penalty.',
    reschedulingPolicy:
      'Complimentary rescheduling is available within the Ray Empire portal at least 12 hours prior to arrival.',
  });

  // 2. Business Hours (0=Sun ... 6=Sat)
  await db.insert(businessHours).values([
    {
      dayOfWeek: 0,
      dayName: 'Sunday',
      isOpen: true,
      openTime: '12:00',
      closeTime: '18:00',
      breakStart: null,
      breakEnd: null,
    },
    {
      dayOfWeek: 1,
      dayName: 'Monday',
      isOpen: true,
      openTime: '09:00',
      closeTime: '19:00',
      breakStart: '13:30',
      breakEnd: '14:15',
    },
    {
      dayOfWeek: 2,
      dayName: 'Tuesday',
      isOpen: true,
      openTime: '09:00',
      closeTime: '19:00',
      breakStart: '13:30',
      breakEnd: '14:15',
    },
    {
      dayOfWeek: 3,
      dayName: 'Wednesday',
      isOpen: true,
      openTime: '09:00',
      closeTime: '19:00',
      breakStart: '13:30',
      breakEnd: '14:15',
    },
    {
      dayOfWeek: 4,
      dayName: 'Thursday',
      isOpen: true,
      openTime: '09:00',
      closeTime: '19:30',
      breakStart: '13:30',
      breakEnd: '14:15',
    },
    {
      dayOfWeek: 5,
      dayName: 'Friday',
      isOpen: true,
      openTime: '09:00',
      closeTime: '20:00',
      breakStart: '13:30',
      breakEnd: '14:15',
    },
    {
      dayOfWeek: 6,
      dayName: 'Saturday',
      isOpen: true,
      openTime: '08:30',
      closeTime: '20:00',
      breakStart: null,
      breakEnd: null,
    },
  ]);

  // 3. Service Categories
  const insertedCategories = await db
    .insert(serviceCategories)
    .values([
      {
        name: 'Hair',
        slug: 'hair',
        description:
          'Bespoke silk presses, architectural braiding, custom lace artistry, and restorative scalp rituals.',
        sortOrder: 1,
      },
      {
        name: 'Nails',
        slug: 'nails',
        description:
          'Couture manicures, spa pedicures, structured builder gel, and refined minimalist nail art.',
        sortOrder: 2,
      },
      {
        name: 'Beauty & Makeup',
        slug: 'beauty-makeup',
        description:
          'Luminous editorial makeup, brow lamination, feathery lash artistry, and bespoke facials.',
        sortOrder: 3,
      },
    ])
    .returning();

  const catMap = Object.fromEntries(insertedCategories.map((c) => [c.slug, c.id]));

  const hairImg = '/src/assets/images/service_hair_atelier_1795956354186.jpg';
  const nailImg = '/src/assets/images/service_nails_manicure_1795956355260.jpg';
  const makeupImg = '/src/assets/images/service_makeup_glow_1795956356813.jpg';
  const bridalImg = '/src/assets/images/gallery_bridal_glam_1795956355795.jpg';
  const heroImg = '/src/assets/images/hero_beauty_sanctuary_1795956355176.jpg';
  const loungeImg = '/src/assets/images/about_complex_lounge_1795956356167.jpg';

  // 4. Ray Empire Signature 10 Services
  await db
    .insert(services)
    .values([
      // Hair (5 services)
      {
        categoryId: catMap['hair'],
        name: 'Stitch Braiding of All Kind',
        slug: 'stitch-braiding-of-all-kind',
        description:
          'Precision stitch braiding, feed-in cornrows, and custom braided patterns finished with scalp-soothing botanical mist.',
        priceNgn: 45000,
        durationMinutes: 150,
        imageUrl: '/assets/aistudio/IMG-20261112-WA0017_90d82a1f.jpg',
        isActive: true,
        isFeatured: true,
      },
      {
        categoryId: catMap['hair'],
        name: 'Hair Installation',
        slug: 'hair-installation',
        description:
          'Seamless HD lace customization, hairline tinting, melted secure installation, and editorial styling.',
        priceNgn: 65000,
        durationMinutes: 120,
        imageUrl: '/assets/aistudio/IMG-20261112-WA0020_dcf360bd.jpg',
        isActive: true,
        isFeatured: true,
      },
      {
        categoryId: catMap['hair'],
        name: 'Hair Revamp & Styling',
        slug: 'hair-revamp-styling',
        description:
          'Complete unit wash, deep conditioning restoration, lace cleaning, and custom silk press or editorial waves.',
        priceNgn: 35000,
        durationMinutes: 90,
        imageUrl: '/assets/aistudio/IMG-20261112-WA0019_e39d9ec6.jpg',
        isActive: true,
        isFeatured: false,
      },
      {
        categoryId: catMap['hair'],
        name: 'Hair Colouring & Treatment',
        slug: 'hair-colouring-treatment',
        description:
          'Dimensional custom hair colouring paired with steam hydration and keratin bond-repair therapy.',
        priceNgn: 70000,
        durationMinutes: 150,
        imageUrl: '/assets/aistudio/images_f7473f6e.jpg',
        isActive: true,
        isFeatured: false,
      },
      {
        categoryId: catMap['hair'],
        name: 'Machine Wigging',
        slug: 'machine-wigging',
        description:
          'Precision sewing-machine wig construction tailored to your head measurements for flat, durable, natural density.',
        priceNgn: 50000,
        durationMinutes: 120,
        imageUrl: '/assets/aistudio/download_10a7778e.jpg',
        isActive: true,
        isFeatured: false,
      },
      // Nails (2 services)
      {
        categoryId: catMap['nails'],
        name: 'Nails of All Kind',
        slug: 'nails-of-all-kind',
        description:
          'Bespoke acrylic, hard gel, builder gel, and custom nail extensions crafted in your preferred silhouette and finish.',
        priceNgn: 38000,
        durationMinutes: 90,
        imageUrl: '/assets/aistudio/IMG-20261112-WA0021_d9e6ee82.jpg',
        isActive: true,
        isFeatured: false,
      },
      {
        categoryId: catMap['nails'],
        name: 'Pedicure & Manicure',
        slug: 'pedicure-manicure',
        description:
          'Restorative dry manicure, warm mineral spa pedicure, gentle exfoliation, cuticle care, and sheer gel finish.',
        priceNgn: 32000,
        durationMinutes: 90,
        imageUrl: '/assets/aistudio/IMG-20261112-WA0022_d3eff9d3.jpg',
        isActive: true,
        isFeatured: true,
      },
      // Beauty & Makeup (3 services)
      {
        categoryId: catMap['beauty-makeup'],
        name: 'Eye Lash Extension',
        slug: 'eye-lash-extension',
        description:
          'Weightless classic, hybrid, or volume cashmere lash extensions mapped seamlessly to frame your natural eye shape.',
        priceNgn: 45000,
        durationMinutes: 90,
        imageUrl: '/assets/aistudio/All_training_courses_c3fcea9e.jpg',
        isActive: true,
        isFeatured: true,
      },
      {
        categoryId: catMap['beauty-makeup'],
        name: 'Tattoo & Brow',
        slug: 'tattoo-brow',
        description:
          'Architectural brow lamination, ombre shading, microblading, and delicate cosmetic tattooing with healed precision.',
        priceNgn: 55000,
        durationMinutes: 90,
        imageUrl: '/assets/aistudio/IMG-20261112-WA0016_5371e36d.jpg',
        isActive: true,
        isFeatured: false,
      },
      {
        categoryId: catMap['beauty-makeup'],
        name: 'Sales of Wigs & Beauty Products',
        slug: 'sales-of-wigs-beauty-products',
        description:
          'Private showroom consultation to select luxury raw-hair wigs, lace adhesives, edge serums, and curated beauty essentials.',
        priceNgn: 15000,
        durationMinutes: 30,
        imageUrl: '/assets/aistudio/IMG-20261112-WA0023_11bd6eba.jpg',
        isActive: true,
        isFeatured: false,
      },
    ])
    .returning();

  // 5. Staff Members (Future-ready)
  await db
    .insert(staffMembers)
    .values([
      {
        fullName: 'Amaka Okafor',
        specialty: 'Creative Hair Director',
        bio: '12 years crafting editorial silk presses, couture lace installations, and tension-free braiding.',
        isActive: true,
      },
      {
        fullName: 'Tolu Adeyemi',
        specialty: 'Lead Nail Couturier',
        bio: 'Certified in Russian cuticle care and architectural Japanese hard-gel nail artistry.',
        isActive: true,
      },
      {
        fullName: 'Zainab Bello',
        specialty: 'Principal Makeup & Skin Artist',
        bio: 'Specializes in luminous skin-first bridal beauty, brow architecture, and sculpting facials.',
        isActive: true,
      },
    ])
    .returning();

  // 6. Gallery Portfolio (1 entry per actual service rendered for client showcase)
  await db.insert(galleryImages).values([
    {
      title: 'Stitch Braiding Client Showcase',
      category: 'Stitch Braiding of All Kind',
      caption: 'Precision curved stitch braids with neat scalp parting and sculpted edges.',
      imageUrl: '/assets/aistudio/IMG-20261112-WA0017_90d82a1f.jpg',
      isFeatured: true,
      sortOrder: 1,
    },
    {
      title: 'Seamless Frontal Installation',
      category: 'Hair Installation',
      caption: 'Melted HD lace installation finished with layered chestnut waves.',
      imageUrl: '/assets/aistudio/IMG-20261112-WA0020_dcf360bd.jpg',
      isFeatured: true,
      sortOrder: 2,
    },
    {
      title: 'Luxury Wig Revamp & Styling',
      category: 'Hair Revamp & Styling',
      caption: 'Deep conditioning restoration, lace refresh, and voluminous bouncy curls.',
      imageUrl: '/assets/aistudio/IMG-20261112-WA0019_e39d9ec6.jpg',
      isFeatured: true,
      sortOrder: 3,
    },
    {
      title: 'Rich Crimson Colour & Treatment',
      category: 'Hair Colouring & Treatment',
      caption: 'Vibrant dimensional colour paired with restorative curl hydration therapy.',
      imageUrl: '/assets/aistudio/images_f7473f6e.jpg',
      isFeatured: false,
      sortOrder: 4,
    },
    {
      title: 'Custom Machine-Sewn Wig Unit',
      category: 'Machine Wigging',
      caption: 'Flat, tailored machine-constructed wig unit styled with sleek movement.',
      imageUrl: '/assets/aistudio/download_10a7778e.jpg',
      isFeatured: false,
      sortOrder: 5,
    },
    {
      title: 'Bespoke Stiletto & Couture Nails',
      category: 'Nails of All Kind',
      caption: 'Hand-sculpted red, blush, and gold-embellished stiletto nail artistry.',
      imageUrl: '/assets/aistudio/IMG-20261112-WA0021_d9e6ee82.jpg',
      isFeatured: true,
      sortOrder: 6,
    },
    {
      title: 'Signature Spa Pedicure & Manicure',
      category: 'Pedicure & Manicure',
      caption: 'Soothing floral mineral foot soak, gentle scrub, and crisp French toes.',
      imageUrl: '/assets/aistudio/IMG-20261112-WA0022_d3eff9d3.jpg',
      isFeatured: false,
      sortOrder: 7,
    },
    {
      title: 'Wispy Cashmere Lash Extensions',
      category: 'Eye Lash Extension',
      caption: 'Soft, featherlight lash mapping tailored for effortless everyday definition.',
      imageUrl: '/assets/aistudio/All_training_courses_c3fcea9e.jpg',
      isFeatured: false,
      sortOrder: 8,
    },
    {
      title: 'Ombre Brow & Cosmetic Tattoo',
      category: 'Tattoo & Brow',
      caption: 'Balanced brow mapping and semi-permanent shading for soft natural fullness.',
      imageUrl: '/assets/aistudio/IMG-20261112-WA0016_5371e36d.jpg',
      isFeatured: false,
      sortOrder: 9,
    },
    {
      title: 'Ray Empire Luxury Wig Showroom',
      category: 'Sales of Wigs & Beauty Products',
      caption: 'Ready-to-wear HD lace wigs, bob units, and salon-grade beauty essentials.',
      imageUrl: '/assets/aistudio/IMG-20261112-WA0023_11bd6eba.jpg',
      isFeatured: false,
      sortOrder: 10,
    },
  ]);

  // 7. Initial Admin Profile placeholder
  const adminEmail = getInitialAdminEmail();
  await db.insert(profiles).values({
    uid: `admin_${adminEmail}`,
    fullName: 'Ray Empire Director',
    email: adminEmail,
    phone: '07039345605',
    role: 'admin',
  });
}
