# Jhumur Hut — Luxury Skincare E-commerce

A premium Bengali-language beauty & skincare e-commerce PWA built with vanilla JavaScript, featuring a complete admin dashboard and customer experience.

## Features

### Customer Experience
- **Product Catalog**: 80+ products across 4 categories (Skincare, Makeup, Haircare, Bodycare)
- **Smart Cart & Checkout**: Multi-step with COD, bKash, Nagad, Rocket payment
- **Wishlist**: Category-grouped, shareable, bulk add-to-cart
- **Loyalty Program**: Tiered rewards (Bronze→Silver→Gold→Platinum), referral system
- **Subscriptions**: Recurring orders with 15% discount, pause/skip/swap frequency
- **Skin Quiz**: 8-step AI-powered product matching
- **Virtual Try-On**: Camera-based makeup testing
- **Order Tracking**: Real-time timeline with invoice download
- **AI Recommendations**: Related products, bundles, cross-sell

### Admin Dashboard
- **Analytics**: Chart.js revenue trends + category distribution
- **Inventory Management**: Add/edit/delete products with stock badges
- **Order Management**: Status workflow (PROCESSING→SHIPPED→DELIVERED/CANCELLED)
- **Stock Alerts**: Low-stock notifications
- **Secure Login**: admin@jhumurhut.com / jhumur2026

### Technical Stack
- **PWA**: Service Worker (sw.js), manifest.json, offline caching, background sync
- **SEO**: JSON-LD structured data, sitemap.xml, robots.txt, Open Graph
- **Performance**: Core Web Vitals monitoring, lazy loading, preload hints
- **Design System**: OKLCH color tokens, fluid typography (clamp()), dark/light theme
- **Storage**: 16 localStorage keys for full offline capability
- **Integrations**: Google Sheets webhook for orders/leads

## Quick Start

```bash
# Serve locally
npx serve -s . -l 8000
# Open http://localhost:8000
```

## GitHub Pages Deployment

1. Push to GitHub
2. Settings → Pages → Source: "Deploy from branch" → `main` / `/ (root)`
3. Visit `https://<username>.github.io/<repo>/`

## Admin Access
- URL: `/admin.html`
- Email: `admin@jhumurhut.com`
- Password: `jhumur2026`

## Project Structure
```
├── index.html           # Homepage with hero, categories, cart
├── category.html        # Filtered product grid with pagination
├── product.html         # Product detail with tabs, reviews, try-on
├── checkout.html        # 4-step checkout flow
├── account.html         # 7-tab user dashboard
├── wishlist.html        # Category-grouped wishlist
├── subscription.html    # Subscription management
├── skin-quiz.html       # 8-step skin analysis
├── tracking.html        # Order tracking
├── login.html           # Auth with social login
├── order.html           # Admin order management
├── admin.html           # Admin dashboard & inventory
├── shared-utils.js      # Core config, products, storage, utils
├── header-utils.js      # Shared header/account rendering
├── loyalty-engine.js    # Loyalty tiers, referrals, progress
├── recommendation-engine.js # AI product matching
├── accessibility-seo.js # JSON-LD, a11y enhancements
├── performance.js       # Core Web Vitals, monitoring
├── touch-gestures.js    # Swipe, pull-to-refresh, haptics
├── virtual-tryon.js     # Camera-based makeup try-on
├── sw.js                # Service worker (PWA)
├── manifest.json        # PWA manifest
├── design-system.css    # OKLCH tokens, components, animations
├── brand-colors.css     # Color palette definitions
├── robots.txt           # SEO
├── sitemap.xml          # SEO
├── assetlinks.json      # Android app linking
├── speculationrules.json # Prefetching hints
├── Logo.png / logo.svg  # Brand assets
└── symbol.png / symbol.svg # Favicon assets
```

## Business Rules (shared-utils.js)
- Free shipping: ৳2,500+
- Delivery: Dhaka ৳60, Outside ৳120
- Subscription discount: 15%
- Loyalty: 1 point per ৳1 spent
- Points redemption: 100 pts = ৳1

## Browser Support
- Modern browsers (ES2020+)
- PWA features require HTTPS (localhost exempt)

---

Built with vanilla JS — no framework dependencies.
