/**
 * JHUMUR HUT - ACCESSIBILITY & SEO ENGINE
 * WCAG 2.1 AA compliance, JSON-LD structured data, Open Graph, Twitter Cards,
 * Dynamic sitemap, IndexNow, performance monitoring
 */
(function() {
  'use strict';

  // ============================================================
  // CONFIGURATION
  // ============================================================
  const CONFIG = {
    // Site metadata
    site: {
      name: 'Jhumur Hut',
      url: 'https://jhumurhut.com',
      logo: 'https://raw.githubusercontent.com/JhumurHut/global/refs/heads/main/Logo.png',
      description: 'Curated Korean & Global Luxury Skincare for the Modern Beauty Connoisseur',
      locale: 'bn_BD',
      currency: 'BDT',
      priceRange: '৳500 - ৳5000',
      paymentMethods: ['Cash', 'bKash', 'Nagad', 'Rocket']
    },

    // Organization
    organization: {
      '@type': 'Organization',
      name: 'Jhumur Hut',
      url: 'https://jhumurhut.com',
      logo: 'https://raw.githubusercontent.com/JhumurHut/global/refs/heads/main/Logo.png',
      sameAs: [
        'https://facebook.com/jhumurhut',
        'https://instagram.com/jhumurhut',
        'https://tiktok.com/@jhumurhut',
        'https://youtube.com/jhumurhut'
      ],
      contactPoint: {
        '@type': 'ContactPoint',
        telephone: '+880-XXX-XXXXXXX',
        contactType: 'customer service',
        availableLanguage: ['Bengali', 'English'],
        hoursAvailable: 'Mo-Su 09:00-21:00'
      }
    },

    // Color contrast ratios (WCAG AA)
    contrast: {
      aa: {
        normal: 4.5,
        large: 3.0
      },
      aaa: {
        normal: 7.0,
        large: 4.5
      }
    },

    // SEO settings
    seo: {
      indexNowKey: '', // Add your IndexNow key
      indexNowEndpoint: 'https://api.indexnow.org/indexnow',
      sitemapPath: '/sitemap.xml',
      robotsPath: '/robots.txt'
    },

    // Accessibility
    a11y: {
      skipLinks: true,
      focusRingWidth: '3px',
      focusRingColor: 'var(--accent-gold)',
      reducedMotion: true,
      lang: 'bn',
      dir: 'ltr'
    }
  };

  // ============================================================
  // STATE
  // ============================================================
  const state = {
    initialized: false,
    observers: [],
    liveRegions: new Map(),
    focusHistory: []
  };

  // ============================================================
  // JSON-LD STRUCTURED DATA GENERATORS
  // ============================================================
  const Schema = {
    // Organization schema
    organization: () => ({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: CONFIG.site.name,
      url: CONFIG.site.url,
      logo: CONFIG.site.logo,
      description: CONFIG.site.description,
      sameAs: CONFIG.organization.sameAs,
      contactPoint: CONFIG.organization.contactPoint
    }),

    // WebSite schema
    webSite: () => ({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: CONFIG.site.name,
      url: CONFIG.site.url,
      description: CONFIG.site.description,
      publisher: { '@id': CONFIG.site.url + '#organization' },
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: CONFIG.site.url + '/search?q={search_term_string}'
        },
        'query-input': 'required name=search_term_string'
      }
    }),

    // Product schema
    product: (product) => ({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.desc,
      image: product.images?.[0] || product.image,
      brand: {
        '@type': 'Brand',
        name: product.name.split(' ')[0]
      },
      sku: `JH-${product.id}`,
      category: product.category,
      offers: {
        '@type': 'Offer',
        url: `${CONFIG.site.url}/product.html?id=${product.id}`,
        priceCurrency: CONFIG.site.currency,
        price: product.price,
        availability: product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        seller: {
          '@type': 'Organization',
          name: CONFIG.site.name
        },
        priceValidUntil: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0]
      },
      aggregateRating: product.rating ? {
        '@type': 'AggregateRating',
        ratingValue: product.rating,
        reviewCount: product.reviewCount || 0,
        bestRating: '5',
        worstRating: '1'
      } : undefined
    }),

    // CollectionPage for categories
    collectionPage: (category, products) => ({
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `${category} Collection | ${CONFIG.site.name}`,
      description: `Discover our hand-picked selection of premium ${category.toLowerCase()} essentials from Korean and global luxury brands.`,
      url: `${CONFIG.site.url}/category.html?cat=${encodeURIComponent(category)}`,
      isPartOf: {
        '@type': 'WebSite',
        name: CONFIG.site.name,
        url: CONFIG.site.url
      },
      mainEntity: {
        '@type': 'ItemList',
        name: `${category} Products`,
        description: `Curated ${category.toLowerCase()} collection`,
        numberOfItems: products.length,
        itemListElement: products.slice(0, 10).map((product, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          item: Schema.product(product)
        }))
      }
    }),

    // BreadcrumbList
    breadcrumb: (items) => ({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: items.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: item.name,
        item: item.url
      }))
    }),

    // FAQPage
    faqPage: (faqs) => ({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqs.map(faq => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer
        }
      }))
    }),

    // Article/BlogPost
    article: (article) => ({
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: article.title,
      description: article.excerpt,
      image: article.image,
      author: {
        '@type': 'Person',
        name: article.author
      },
      publisher: {
        '@type': 'Organization',
        name: CONFIG.site.name,
        logo: { '@type': 'ImageObject', url: CONFIG.site.logo }
      },
      datePublished: article.publishedAt,
      dateModified: article.updatedAt,
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': article.url
      }
    }),

    // VideoObject
    video: (video) => ({
      '@context': 'https://schema.org',
      '@type': 'VideoObject',
      name: video.title,
      description: video.description,
      thumbnailUrl: video.thumbnail,
      uploadDate: video.uploadedAt,
      duration: video.duration,
      contentUrl: video.url,
      embedUrl: video.embedUrl
    }),

    // LocalBusiness
    localBusiness: () => ({
      '@context': 'https://schema.org',
      '@type': 'LocalBusiness',
      name: CONFIG.site.name,
      url: CONFIG.site.url,
      logo: CONFIG.site.logo,
      description: CONFIG.site.description,
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Dhaka',
        addressCountry: 'BD'
      },
      contactPoint: CONFIG.organization.contactPoint,
      priceRange: CONFIG.site.priceRange,
      currenciesAccepted: CONFIG.site.currency,
      paymentAccepted: CONFIG.site.paymentMethods.join(', ')
    })
  };

  // ============================================================
  // OPEN GRAPH & TWITTER CARDS
  // ============================================================
  const MetaTags = {
    // Generate Open Graph tags
    openGraph: (data) => {
      const tags = [
        { property: 'og:type', content: data.type || 'website' },
        { property: 'og:url', content: data.url },
        { property: 'og:title', content: data.title },
        { property: 'og:description', content: data.description },
        { property: 'og:image', content: data.image || CONFIG.site.logo },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        { property: 'og:site_name', content: CONFIG.site.name },
        { property: 'og:locale', content: CONFIG.site.locale }
      ];

      if (data.price) {
        tags.push({ property: 'og:price:amount', content: data.price });
        tags.push({ property: 'og:price:currency', content: CONFIG.site.currency });
      }

      if (data.availability) {
        tags.push({ property: 'og:availability', content: data.availability });
      }

      return tags;
    },

    // Generate Twitter Card tags
    twitterCard: (data) => {
      const tags = [
        { name: 'twitter:card', content: data.cardType || 'summary_large_image' },
        { name: 'twitter:site', content: '@jhumurhut' },
        { name: 'twitter:creator', content: '@jhumurhut' },
        { name: 'twitter:title', content: data.title },
        { name: 'twitter:description', content: data.description },
        { name: 'twitter:image', content: data.image || CONFIG.site.logo },
        { name: 'twitter:image:alt', content: data.imageAlt || data.title }
      ];

      if (data.price) {
        tags.push({ name: 'twitter:label1', content: 'Price' });
        tags.push({ name: 'twitter:data1', content: `${data.price} ${CONFIG.site.currency}` });
      }

      return tags;
    },

    // Inject meta tags into document head
    inject: (tags) => {
      tags.forEach(tag => {
        // Remove existing
        const selector = tag.property ? `[property="${tag.property}"]` : `[name="${tag.name}"]`;
        const existing = document.querySelector(selector);
        if (existing) existing.remove();

        const meta = document.createElement('meta');
        if (tag.property) meta.setAttribute('property', tag.property);
        if (tag.name) meta.setAttribute('name', tag.name);
        meta.setAttribute('content', tag.content);
        document.head.appendChild(meta);
      });
    }
  };

  // ============================================================
  // ACCESSIBILITY UTILITIES
  // ============================================================
  const A11y = {
    // Initialize skip links
    initSkipLinks: () => {
      const skipLinks = document.createElement('div');
      skipLinks.id = 'skip-links';
      skipLinks.className = 'sr-only focus-visible-fixed';
      skipLinks.innerHTML = `
        <a href="#main-content" class="skip-link">Skip to main content</a>
        <a href="#main-navigation" class="skip-link">Skip to navigation</a>
        <a href="#cart" class="skip-link">Skip to cart</a>
      `;
      document.body.insertBefore(skipLinks, document.body.firstChild);

      // Add CSS for skip links
      const style = document.createElement('style');
      style.textContent = `
        #skip-links { position: fixed; top: 0; left: 0; right: 0; z-index: 9999; }
        .skip-link { display: block; padding: 12px 24px; background: var(--accent-gold); color: var(--bg-primary); font-weight: 600; text-decoration: none; transform: translateY(-100%); transition: transform 0.2s ease; }
        .skip-link:focus { transform: translateY(0); }
        .focus-visible-fixed:focus-within .skip-link { transform: translateY(0); }
      `;
      document.head.appendChild(style);
    },

    // Initialize focus management
    initFocusManagement: () => {
      // Trap focus in modals
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Tab') {
          const modal = document.querySelector('[role="dialog"][aria-modal="true"]:not([hidden])');
          if (modal) {
            const focusable = modal.querySelectorAll(
              'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
            );
            const first = focusable[0];
            const last = focusable[focusable.length - 1];

            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first.focus();
            }
          }
        });
      },

    // Initialize live regions for announcements
    initLiveRegions: () => {
      const regions = {
        polite: 'polite',
        assertive: 'assertive'
      };

      Object.entries(regions).forEach(([name, politeness]) => {
        const region = document.createElement('div');
        region.id = `live-region-${name}`;
        region.setAttribute('role', 'status');
        region.setAttribute('aria-live', politeness);
        region.setAttribute('aria-atomic', 'true');
        region.className = 'sr-only';
        document.body.appendChild(region);
        state.liveRegions.set(name, region);
      });
    },

    // Announce to screen readers
    announce: (message, politeness = 'polite') => {
      const region = state.liveRegions.get(politeness) || state.liveRegions.get('polite');
      if (region) {
        region.textContent = '';
        setTimeout(() => {
          region.textContent = message;
        }, 100);
      }
    },

    // Check color contrast
    checkContrast: (foreground, background) => {
      // Simple luminance-based contrast check
      const lum = (color) => {
        const rgb = color.match(/\d+/g).map(Number);
        return rgb.map(c => {
          c /= 255;
          return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        });
      };

      const l1 = lum(foreground);
      const l2 = lum(background);
      const L1 = 0.2126 * l1[0] + 0.7152 * l1[1] + 0.0722 * l1[2];
      const L2 = 0.2126 * l2[0] + 0.7152 * l2[1] + 0.0722 * l2[2];

      const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      return ratio;
    },

    // Reduced motion support
    initReducedMotion: () => {
      const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

      const handleChange = (e) => {
        document.documentElement.classList.toggle('reduce-motion', e.matches);
        if (e.matches) {
          document.documentElement.style.setProperty('--animation-duration', '0.01ms');
          document.documentElement.style.setProperty('--transition-duration', '0.01ms');
        }
      };

      mediaQuery.addEventListener('change', handleChange);
      handleChange(mediaQuery);
    },

    // Initialize keyboard navigation
    initKeyboardNavigation: () => {
      // Visible focus indicators
      const style = document.createElement('style');
      style.textContent = `
        *:focus-visible {
          outline: ${CONFIG.a11y.focusRingWidth} solid ${CONFIG.a11y.focusRingColor} !important;
          outline-offset: 2px !important;
        }
        .no-focus-ring:focus-visible { outline: none !important; }
      `;
      document.head.appendChild(style);

      // Tab navigation enhancements
      document.addEventListener('keydown', (e) => {
        // Escape key closes modals
        if (e.key === 'Escape') {
          const modal = document.querySelector('[role="dialog"][aria-modal="true"]:not([hidden])');
          if (modal) {
            const closeBtn = modal.querySelector('[aria-label="Close"], .close-btn, .modal-close');
            if (closeBtn) closeBtn.click();
          }
        }
      });
    }
  };

  // ============================================================
  // SITEMAP GENERATION
  // ============================================================
  const Sitemap = {
    // Generate dynamic sitemap XML
    generate: (pages) => {
      const now = new Date().toISOString().split('T')[0];
      let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">\n`;

      pages.forEach(page => {
        xml += `  <url>\n`;
        xml += `    <loc>${escapeXml(page.url)}</loc>\n`;
        xml += `    <lastmod>${page.lastmod || new Date().toISOString().split('T')[0]}</lastmod>\n`;
        xml += `    <changefreq>${page.changefreq || 'weekly'}</changefreq>\n`;
        xml += `    <priority>${page.priority || '0.8'}</priority>\n`;

        if (page.images) {
          page.images.forEach(img => {
            xml += `    <image:image>\n`;
            xml += `      <image:loc>${escapeXml(img.url)}</image:loc>\n`;
            if (img.title) xml += `      <image:title>${escapeXml(img.title)}</image:title>\n`;
            if (img.caption) xml += `      <image:caption>${escapeXml(img.caption)}</image:caption>\n`;
            xml += `    </image:image>\n`;
          });
        }

        if (page.alternates) {
          page.alternates.forEach(alt => {
            xml += `    <xhtml:link rel="alternate" hreflang="${alt.hreflang}" href="${escapeXml(alt.href)}"/>\n`;
          });
        }

        xml += `  </url>\n`;
      });

      xml += '</urlset>';
      return xml;
    },

    // Download sitemap
    download: (pages) => {
      const xml = Sitemap.generate(pages);
      const blob = new Blob([xml], { type: 'application/xml' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'sitemap.xml';
      a.click();
      URL.revokeObjectURL(url);
    },

    // Submit to IndexNow
    submitToIndexNow: async (urls) => {
      if (!CONFIG.seo.indexNowKey) return { success: false, error: 'IndexNow key not configured' };

      try {
        const response = await fetch(CONFIG.seo.indexNowEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            host: CONFIG.site.url.replace(/https?:\/\//, ''),
            key: CONFIG.seo.indexNowKey,
            keyLocation: `${CONFIG.site.url}/${CONFIG.seo.indexNowKey}.txt`,
            urlList: urls
          })
        });

        return { success: response.ok, status: response.status };
      } catch (error) {
        return { success: false, error: error.message };
      }
    }
  };

  // ============================================================
  // PERFORMANCE MONITORING
  // ============================================================
  const Performance = {
    // Core Web Vitals
    measureCoreWebVitals: () => {
      if (!('PerformanceObserver' in window)) return;

      // LCP
      try {
        new PerformanceObserver((list) => {
          const entries = list.getEntries();
          const last = entries[entries.length - 1];
          console.log('[CWV] LCP:', last.startTime);
          // Send to analytics
        }).observe({ type: 'largest-contentful-paint', buffered: true });
      } catch (e) {}

      // FID
      try {
        new PerformanceObserver((list) => {
          const entries = list.getEntries();
          entries.forEach(entry => {
            console.log('[CWV] FID:', entry.processingStart - entry.startTime);
          });
        }).observe({ type: 'first-input', buffered: true });
      } catch (e) {}

      // CLS
      try {
        let cls = 0;
        new PerformanceObserver((list) => {
          const entries = list.getEntries();
          entries.forEach(entry => {
            if (!entry.hadRecentInput) {
              cls += entry.value;
            }
          });
          console.log('[CWV] CLS:', cls);
        }).observe({ type: 'layout-shift', buffered: true });
      } catch (e) {}

      // FCP
      try {
        new PerformanceObserver((list) => {
          const entries = list.getEntries();
          entries.forEach(entry => {
            if (entry.name === 'first-contentful-paint') {
              console.log('[CWV] FCP:', entry.startTime);
            }
          });
        }).observe({ type: 'paint', buffered: true });
      } catch (e) {}
    },

    // Resource timing
    measureResources: () => {
      if (!('PerformanceObserver' in window)) return;

      new PerformanceObserver((list) => {
        list.getEntries().forEach(entry => {
          if (entry.duration > 100) {
            console.warn('[Perf] Slow resource:', entry.name, `${entry.duration.toFixed(2)}ms`);
          }
        });
      }).observe({ type: 'resource', buffered: true });
    }
  };

  // ============================================================
  // INDEXNOW INTEGRATION
  // ============================================================
  const IndexNow = {
    // Submit URL to IndexNow
    submit: async (url) => {
      if (!CONFIG.seo.indexNowKey) return { success: false, error: 'IndexNow key not configured' };

      try {
        const response = await fetch(CONFIG.seo.indexNowEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            host: CONFIG.site.url.replace(/https?:\/\//, ''),
            key: CONFIG.seo.indexNowKey,
            keyLocation: `${CONFIG.site.url}/${CONFIG.seo.indexNowKey}.txt`,
            urlList: [url]
          })
        });

        return { success: response.ok, status: response.status };
      } catch (error) {
        return { success: false, error: error.message };
      }
    },

    // Submit multiple URLs
    submitBatch: async (urls) => {
      if (!CONFIG.seo.indexNowKey) return { success: false, error: 'IndexNow key not configured' };

      try {
        const response = await fetch(CONFIG.seo.indexNowEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            host: CONFIG.site.url.replace(/https?:\/\//, ''),
            key: CONFIG.seo.indexNowKey,
            keyLocation: `${CONFIG.site.url}/${CONFIG.seo.indexNowKey}.txt`,
            urlList: urls
          })
        });

        return { success: response.ok, status: response.status };
      } catch (error) {
        return { success: false, error: error.message };
      }
    }
  };

  // ============================================================
  // HELPER FUNCTIONS
  // ============================================================
  function escapeXml(str) {
    return String(str)
      .replace(/&/g, '&')
      .replace(/</g, '<')
      .replace(/>/g, '>')
      .replace(/"/g, '"')
      .replace(/'/g, '&apos;');
  }

  function getProducts() {
    const saved = localStorage.getItem('jhumur_products');
    return saved ? JSON.parse(saved) : [];
  }

  // ============================================================
  // INITIALIZATION
  // ============================================================
  function init() {
    if (state.initialized) return;

    // Inject Organization schema
    injectSchema(Schema.organization());

    // Inject WebSite schema
    injectSchema(Schema.webSite());

    // Initialize accessibility features
    if (CONFIG.a11y.skipLinks) A11y.initSkipLinks();
    A11y.initFocusManagement();
    A11y.initLiveRegions();
    A11y.initReducedMotion();
    A11y.initKeyboardNavigation();

    // Initialize performance monitoring
    Performance.measureCoreWebVitals();
    Performance.measureResources();

    // Inject Organization and Website schemas on all pages
    injectSchema(Schema.organization());
    injectSchema(Schema.webSite());

    // Initialize page-specific schemas
    initPageSchemas();

    state.initialized = true;
    console.log('[AccessibilitySEO] Initialized');
  }

  function injectSchema(schema) {
    const existing = document.querySelector('script[type="application/ld+json"][data-schema]');
    if (existing) return;

    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-schema', 'true');
    script.textContent = JSON.stringify(schema);
    document.head.appendChild(script);
  }

  function initPageSchemas() {
    const path = window.location.pathname;

    // Home page
    if (path === '/' || path === '/index.html') {
      // Organization and WebSite already injected
    }

    // Product page
    if (path.includes('/product.html')) {
      const productId = new URLSearchParams(window.location.search).get('id');
      const products = getProducts();
      const product = products.find(p => p.id === parseInt(productId));

      if (product) {
        // Product schema
        injectSchema(Schema.product(product));

        // Breadcrumbs
        injectSchema(Schema.breadcrumb([
          { name: 'Home', url: CONFIG.site.url },
          { name: 'Shop', url: `${CONFIG.site.url}/category.html` },
          { name: product.category, url: `${CONFIG.site.url}/category.html?cat=${encodeURIComponent(product.category)}` },
          { name: product.name, url: window.location.href }
        ]));

        // Open Graph & Twitter
        MetaTags.inject(MetaTags.openGraph({
          type: 'product',
          url: window.location.href,
          title: product.name,
          description: product.desc,
          image: product.images?.[0] || product.image,
          price: product.price,
          availability: product.stock > 0 ? 'instock' : 'outofstock'
        }));
        MetaTags.inject(MetaTags.twitterCard({
          cardType: 'summary_large_image',
          title: product.name,
          description: product.desc,
          image: product.images?.[0] || product.image,
          price: product.price
        }));
      }
    }

    // Category page
    if (path.includes('/category.html')) {
      const cat = new URLSearchParams(window.location.search).get('cat') || 'Skincare';
      const products = getProducts().filter(p => p.category === cat);

      injectSchema(Schema.collectionPage(cat, products));

      // Breadcrumbs
      injectSchema(Schema.breadcrumb([
        { name: 'Home', url: CONFIG.site.url },
        { name: 'Shop', url: `${CONFIG.site.url}/category.html` },
        { name: `${cat} Collection`, url: window.location.href }
      ]));

      // Open Graph
      MetaTags.inject(MetaTags.openGraph({
        type: 'website',
        url: window.location.href,
        title: `${cat} Collection | ${CONFIG.site.name}`,
        description: `Discover our hand-picked selection of premium ${cat.toLowerCase()} essentials from Korean and global luxury brands.`,
        image: products[0]?.image || CONFIG.site.logo
      }));
    }

    // Product page already handled above
  }

  // ============================================================
  // PUBLIC API
  // ============================================================
  window.AccessibilitySEO = {
    init,
    Schema,
    MetaTags,
    A11y,
    Sitemap,
    Performance,
    IndexNow,
    Config: CONFIG,
    announce: A11y.announce,
    injectSchema,
    injectMeta: MetaTags.inject,
    checkContrast: A11y.checkContrast
  };

  // Auto-initialize
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();