export interface SiteSettings {
  siteName: string;
  siteTagline: string;
  logo: string | null;
  logoDark: string | null;
  favicon: string;
  ogDefaultImage: string;
  seoDescription: string;
  seoKeywords: string;
  instagramUrl: string;
  facebookUrl: string;
  youtubeUrl: string;
  substackUrl: string;
  tiktokUrl: string;
  linkedinUrl: string;
  podcastUrl: string;
  maxSubcategoriesPerMenu: number;
  email: string;
  phone: string;
  address: string;
  mapLatitude: number;
  mapLongitude: number;
  stripePublishableKey: string;
  notificationEmail: string;
  shopEmail: string;
  googleAnalyticsId: string;
  cookieBannerText: string;
  footerCopyright: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  freeShippingThreshold: number;
  freeShippingLabel: string;
  shippingFlatRate: number;
  giftWrapEnabled: boolean;
  giftWrapPrice: number;
  giftWrapLabel: string;
  giftWrapDescription: string;
  facebookPixelId: string;
  googleSiteVerification: string;
  bingSiteVerification: string;
  pinterestSiteVerification: string;
}

export interface NavItem {
  label: string;
  href: string;
  colour?: string;
  children?: NavItem[];
}

export interface FooterLinks {
  explore: NavItem[];
  connect: NavItem[];
}

export const siteSettings: SiteSettings = {
  siteName: "Anna Lou Wellness",
  siteTagline: "Beautifully Whole",
  logo: null as string | null,
  logoDark: null as string | null,
  favicon: "/favicon.svg",
  ogDefaultImage: "/og-default.jpg",
  seoDescription: "Coaching, healing, and transformation for women ready to step into a more aligned, elevated version of themselves. Beautifully Whole.",
  seoKeywords: "wellness coaching, somatic healing, trauma release, TRE, coaching for women, Anna Lou Wellness, emotional support jewellery, reset stories",
  instagramUrl: "https://instagram.com/annalouwellness",
  facebookUrl: "",
  youtubeUrl: "",
  substackUrl: "",
  tiktokUrl: "",
  linkedinUrl: "",
  podcastUrl: "",
  maxSubcategoriesPerMenu: 4,
  email: "hello@annalouwellness.com",
  phone: "07738 470156",
  address: "Half Mile, Taggs Island, Hampton TW12 2HA",
  mapLatitude: 51.4500,
  mapLongitude: -0.3300,
  stripePublishableKey: "",
  notificationEmail: "hello@annalouwellness.com",
  shopEmail: "hello@annalouwellness.com",
  googleAnalyticsId: "",
  cookieBannerText: "We use cookies to improve your experience. By continuing to visit this site, you agree to our use of cookies.",
  footerCopyright: "Anna Lou Wellness. All rights reserved.",
  maintenanceMode: false,
  maintenanceMessage: "We're making some improvements. Please check back shortly.",
  freeShippingThreshold: 50,
  freeShippingLabel: "Free UK shipping on orders over £50",
  shippingFlatRate: 4.95,
  giftWrapEnabled: true,
  giftWrapPrice: 3.5,
  giftWrapLabel: "Add gift wrap",
  giftWrapDescription: "Hand-tied with a satin ribbon and a card you can personalise.",
  facebookPixelId: "",
  googleSiteVerification: "",
  bingSiteVerification: "",
  pinterestSiteVerification: "",
};

export const navigation: NavItem[] = [
  {
    label: "Reset Stories", href: "/reset-stories", colour: "#6E3A5A",
    children: [
      { label: "All Stories", href: "/reset-stories" },
      { label: "Holding Everything", href: "/reset-stories/holding-everything" },
      { label: "The Strong One", href: "/reset-stories/the-strong-one" },
      { label: "Signal vs Noise", href: "/reset-stories/signal-vs-noise" },
    ],
  },
  {
    label: "Life", href: "/life", colour: "#FAA21B",
    children: [
      { label: "Rituals and Energy", href: "/life/rituals-and-energy" },
      { label: "Home and Space", href: "/life/home-and-space" },
      { label: "Style and Beauty", href: "/life/style-and-beauty" },
      { label: "Food and Nourishment", href: "/life/food-and-nourishment" },
      { label: "Weekend Finds", href: "/life/weekend-finds" },
    ],
  },
  {
    label: "Love & Relationships", href: "/love-and-relationships", colour: "#F280AA",
    children: [
      { label: "Dating and Patterns", href: "/love-and-relationships/dating-and-patterns" },
      { label: "Breakups and Reset", href: "/love-and-relationships/breakups-and-reset" },
      { label: "Friendship", href: "/love-and-relationships/friendship" },
      { label: "Motherhood", href: "/love-and-relationships/motherhood" },
      { label: "Self Worth and Identity", href: "/love-and-relationships/self-worth-and-identity" },
    ],
  },
  {
    label: "Work & Money", href: "/work-and-money", colour: "#FFD07A",
    children: [
      { label: "Founder Reset", href: "/work-and-money/founder-reset" },
      { label: "Burnout and Nervous System", href: "/work-and-money/burnout-and-nervous-system" },
      { label: "Signal Method\u2122", href: "/work-and-money/signal-method" },
      { label: "Career and Direction", href: "/work-and-money/career-and-direction" },
      { label: "Money and Worth", href: "/work-and-money/money-and-worth" },
    ],
  },
  {
    label: "Experiences", href: "/experiences", colour: "#7BAFDD",
    children: [
      { label: "Retreats", href: "/experiences/retreats" },
      { label: "Workshops", href: "/experiences/workshops" },
      { label: "Corporate Wellbeing", href: "/experiences/corporate-wellbeing" },
      { label: "Speaking", href: "/experiences/speaking" },
    ],
  },
  {
    label: "Work with Anna", href: "/p/work-with-anna", colour: "#F280AA",
    children: [
      { label: "Take the Quiz", href: "/the-work/quiz" },
      { label: "The Reset · 6 weeks", href: "/the-work/the-reset" },
      { label: "Signal · 12 weeks", href: "/the-work/signal" },
      { label: "Signal & Build · Founders", href: "/the-work/signal-and-build" },
      { label: "One Day · Intensive", href: "/the-work/one-day" },
      { label: "Signal Collective · Mastermind", href: "/the-work/signal-collective" },
      { label: "1:1 Reset Sessions", href: "/the-work/sessions" },
      { label: "Recovery Coaching", href: "/the-work/recovery" },
      { label: "Client Stories", href: "/the-work/client-stories" },
    ],
  },
  {
    label: "Shop", href: "/shop", colour: "#5DCAA5",
    children: [
      { label: "Jewellery", href: "/shop?category=jewellery" },
      { label: "Crystals", href: "/shop?category=crystals" },
      { label: "Sage & Palo Santo", href: "/shop?category=sage-and-palo-santo" },
      { label: "Gifts", href: "/shop?category=gifts" },
    ],
  },
  {
    label: "Community", href: "/p/community", colour: "#231F20",
    children: [
      { label: "The Returning Circle", href: "/p/the-returning-circle" },
      { label: "The Reset Room", href: "/community/reset-room" },
      { label: "Events Calendar", href: "/community/events" },
      { label: "Resource Library", href: "/community/resources" },
    ],
  },
  {
    label: "About", href: "/p/about-1", colour: "#231F20",
    children: [
      { label: "Anna's Story", href: "/p/about-1" },
      { label: "Client Stories", href: "/testimonials" },
      { label: "Practitioners", href: "/practitioners" },
      { label: "Press", href: "/about/press" },
      { label: "Work With Me", href: "/about/partnerships" },
      { label: "Contact", href: "/contact" },
    ],
  },
];

export const footerLinks: FooterLinks = {
  explore: [
    { label: "Reset Stories", href: "/reset-stories" },
    { label: "Life", href: "/life" },
    { label: "Love & Relationships", href: "/love-and-relationships" },
    { label: "Work & Money", href: "/work-and-money" },
    { label: "Experiences", href: "/experiences" },
  ],
  connect: [
    { label: "Work with Anna", href: "/p/work-with-anna" },
    { label: "Shop", href: "/shop" },
    { label: "Community", href: "/p/community" },
    { label: "About", href: "/p/about-1" },
    { label: "Contact", href: "/contact" },
  ],
};

export const siteConfig = {
  name: siteSettings.siteName,
  tagline: siteSettings.siteTagline,
  email: siteSettings.email,
  phone: siteSettings.phone,
  address: siteSettings.address,
  instagram: siteSettings.instagramUrl,
  mapLatitude: siteSettings.mapLatitude,
  mapLongitude: siteSettings.mapLongitude,
};
