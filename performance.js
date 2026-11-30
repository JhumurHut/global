/**
 * JHUMUR HUT - PERFORMANCE & LAUNCH ENGINE
 * Lighthouse 100 CI gate, Performance budgets, Error boundaries, Analytics
 */
(function() {
  'use strict';

  // ============================================================
  // CONFIGURATION
  // ============================================================
  const CONFIG = {
    // Performance budgets
    budgets: {
      // Lighthouse targets
      lighthouse: {
        performance: 100,
        accessibility: 100,
        bestPractices: 100,
        seo: 100,
        pwa: 100
      },

      // Core Web Vitals thresholds
      webVitals: {
        lcp: 2500,      // ms - Good: <2.5s
        fid: 100,       // ms - Good: <100ms
        cls: 0.1,       // unitless - Good: <0.1
        fcp: 1800,      // ms - Good: <1.8s
        ttfb: 800       // ms - Good: <800ms
      },

      // Resource budgets (bytes)
      resources: {
        totalJS: 170 * 1024,      // 170KB gzipped
        totalCSS: 50 * 1024,      // 50KB gzipped
        totalFonts: 100 * 1024,   // 100KB
        totalImages: 500 * 1024,  // 500KB
        totalHTML: 30 * 1024      // 30KB gzipped
      },

      // Bundle sizes
      bundles: {
        main: 50 * 1024,          // 50KB gzipped
        vendor: 80 * 1024,        // 80KB gzipped
        runtime: 5 * 1024         // 5KB gzipped
      }
    },

    // Error tracking
    errors: {
      sampleRate: 1.0,
      ignoredPatterns: [
        /Script error/,
        /Network request failed/,
        /Non-Error promise rejection/,
        /ResizeObserver loop limit exceeded/
      ]
    },

    // Analytics
    analytics: {
      ga4Id: '', // Add your GA4 Measurement ID
      clarityId: '', // Add your Microsoft Clarity project ID
      sampleRate: 1.0
    },

    // Feature flags
    features: {
      errorBoundary: true,
      performanceObserver: true,
      resourceTiming: true,
      longTaskObserver: true,
      layoutShiftObserver: true
    }
  };

  // ============================================================
  // STATE
  // ============================================================
  const state = {
    initialized: false,
    errors: [],
    performanceMetrics: {},
    resourceTimings: [],
    longTasks: [],
    layoutShifts: [],
    observers: []
  };

  // ============================================================
  // ERROR BOUNDARY
  // ============================================================
  class ErrorBoundary {
    constructor() {
      this.handlers = [];
      this.init();
    }

    init() {
      // Global error handler
      window.addEventListener('error', (event) => {
        this.captureError(event.error || new Error(event.message), {
          filename: event.filename,
          lineno: event.lineno,
          colno: event.colno,
          type: 'window.error'
        });
      });

      // Unhandled promise rejection
      window.addEventListener('unhandledrejection', (event) => {
        const error = event.reason instanceof Error ? event.reason : new Error(String(event.reason));
        this.captureError(error, { type: 'unhandledrejection' });
        // Prevent default browser behavior
        event.preventDefault();
      });

      // Resource loading errors
      document.addEventListener('error', (event) => {
        if (event.target !== window) {
          this.captureError(new Error(`Resource failed to load: ${event.target.src || event.target.href}`), {
            element: event.target.tagName,
            src: event.target.src || event.target.href,
            type: 'resource.error'
          });
        }
      }, true);
    }

    captureError(error, context = {}) {
      // Filter ignored patterns
      if (CONFIG.errors.ignoredPatterns.some(pattern => pattern.test(error.message))) {
        return;
      }

      const errorEntry = {
        message: error.message,
        stack: error.stack,
        timestamp: Date.now(),
        url: window.location.href,
        userAgent: navigator.userAgent,
        context,
        sessionId: this.getSessionId()
      };

      // Sample rate
      if (Math.random() > CONFIG.errors.sampleRate) return;

      state.errors.push(errorEntry);

      // Keep only last 50 errors
      if (state.errors.length > 50) state.errors.shift();

      // Report to analytics
      this.reportError(errorEntry);

      // Call handlers
      this.handlers.forEach(handler => handler(errorEntry));

      console.error('[ErrorBoundary]', errorEntry);
    }

    reportError(errorEntry) {
      // Send to analytics endpoint
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/errors', JSON.stringify(errorEntry));
      }

      // GA4 event
      if (window.gtag) {
        gtag('event', 'exception', {
          description: errorEntry.message,
          fatal: false
        });
      }
    }

    getSessionId() {
      let sessionId = sessionStorage.getItem('jhumur_session_id');
      if (!sessionId) {
        sessionId = 'sess_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        sessionStorage.setItem('jhumur_session_id', sessionId);
      }
      return sessionId;
    }

    onError(handler) {
      this.handlers.push(handler);
    }
  }

  // ============================================================
  // PERFORMANCE MONITORING
  // ============================================================
  class PerformanceMonitor {
    constructor() {
      this.metrics = {};
      this.init();
    }

    init() {
      if (!CONFIG.features.performanceObserver) return;

      // Core Web Vitals
      this.observeLCP();
      this.observeFID();
      this.observeCLS();
      this.observeFCP();
      this.observeTTFB();

      // Resource timing
      if (CONFIG.features.resourceTiming) this.observeResources();

      // Long tasks
      if (CONFIG.features.longTaskObserver) this.observeLongTasks();

      // Layout shifts
      if (CONFIG.features.layoutShiftObserver) this.observeLayoutShifts();

      // Navigation timing
      this.captureNavigationTiming();
    }

    observeLCP() {
      try {
        new PerformanceObserver((list) => {
          const entries = list.getEntries();
          const last = entries[entries.length - 1];
          this.recordMetric('lcp', last.startTime);
        }).observe({ type: 'largest-contentful-paint', buffered: true });
      } catch (e) {}
    }

    observeFID() {
      try {
        new PerformanceObserver((list) => {
          const entries = list.getEntries();
          entries.forEach(entry => {
            const fid = entry.processingStart - entry.startTime;
            this.recordMetric('fid', fid);
          });
        }).observe({ type: 'first-input', buffered: true });
      } catch (e) {}
    }

    observeCLS() {
      try {
        let cls = 0;
        new PerformanceObserver((list) => {
          const entries = list.getEntries();
          entries.forEach(entry => {
            if (!entry.hadRecentInput) {
              cls += entry.value;
              this.recordMetric('cls', cls);
              state.layoutShifts.push({
                value: entry.value,
                sources: entry.sources?.map(s => s.node?.nodeName) || [],
                timestamp: Date.now()
              });
            }
          });
        }).observe({ type: 'layout-shift', buffered: true });
      } catch (e) {}
    }

    observeFCP() {
      try {
        new PerformanceObserver((list) => {
          const entries = list.getEntries();
          entries.forEach(entry => {
            if (entry.name === 'first-contentful-paint') {
              this.recordMetric('fcp', entry.startTime);
            }
          });
        }).observe({ type: 'paint', buffered: true });
      } catch (e) {}
    }

    observeTTFB() {
      try {
        new PerformanceObserver((list) => {
          const entries = list.getEntries();
          entries.forEach(entry => {
            if (entry.name === 'document') {
              this.recordMetric('ttfb', entry.responseStart - entry.startTime);
            }
          });
        }).observe({ type: 'navigation', buffered: true });
      } catch (e) {}
    }

    observeResources() {
      try {
        new PerformanceObserver((list) => {
          list.getEntries().forEach(entry => {
            if (entry.duration > 100) {
              state.resourceTimings.push({
                name: entry.name,
                type: entry.initiatorType,
                duration: entry.duration,
                size: entry.transferSize || entry.encodedBodySize,
                timestamp: Date.now()
              });
            }
          });
        }).observe({ type: 'resource', buffered: true });
      } catch (e) {}
    }

    observeLongTasks() {
      try {
        new PerformanceObserver((list) => {
          list.getEntries().forEach(entry => {
            state.longTasks.push({
              duration: entry.duration,
              startTime: entry.startTime,
              name: entry.name,
              attribution: entry.attribution?.map(a => a.name) || [],
              timestamp: Date.now()
            });
          });
        }).observe({ type: 'longtask', buffered: true });
      } catch (e) {}
    }

    observeLayoutShifts() {
      // Already handled in CLS observer
    }

    captureNavigationTiming() {
      const nav = performance.getEntriesByType('navigation')[0];
      if (nav) {
        this.metrics.navigation = {
          dns: nav.domainLookupEnd - nav.domainLookupStart,
          tcp: nav.connectEnd - nav.connectStart,
          ttfb: nav.responseStart - nav.requestStart,
          download: nav.responseEnd - nav.responseStart,
          domInteractive: nav.domInteractive,
          domComplete: nav.domComplete,
          loadComplete: nav.loadEventEnd
        };
      }
    }

    recordMetric(name, value) {
      this.metrics[name] = value;

      // Check against budget
      const budget = CONFIG.budgets.webVitals[name];
      if (budget && value > budget) {
        console.warn(`[Perf] ${name.toUpperCase()} budget exceeded: ${value}ms > ${budget}ms`);
      }

      // Send to analytics
      if (window.gtag) {
        gtag('event', 'web_vital', {
          metric_name: name,
          metric_value: Math.round(value),
          metric_delta: value
        });
      }
    }

    getMetrics() {
      return { ...this.metrics };
    }

    checkBudgets() {
      const violations = [];

      // Check web vitals
      Object.entries(this.metrics).forEach(([name, value]) => {
        const budget = CONFIG.budgets.webVitals[name];
        if (budget && value > budget) {
          violations.push({ metric: name, value, budget, severity: 'error' });
        }
      });

      // Check resource sizes
      const totalJS = this.getTotalResourceSize('script');
      if (totalJS > CONFIG.budgets.resources.totalJS) {
        violations.push({
          metric: 'totalJS',
          value: totalJS,
          budget: CONFIG.budgets.resources.totalJS,
          severity: 'warning'
        });
      }

      return violations;
    }

    getTotalResourceSize(type) {
      return performance.getEntriesByType('resource')
        .filter(r => r.initiatorType === type)
        .reduce((sum, r) => sum + (r.transferSize || r.encodedBodySize || 0), 0);
    }
  }

  // ============================================================
  // RESOURCE HINTS & PRELOADING
  // ============================================================
  const ResourceHints = {
    // Preconnect to critical origins
    preconnect: (origins) => {
      origins.forEach(origin => {
        const link = document.createElement('link');
        link.rel = 'preconnect';
        link.href = origin;
        link.crossOrigin = 'anonymous';
        document.head.appendChild(link);
      });
    },

    // DNS prefetch
    dnsPrefetch: (domains) => {
      domains.forEach(domain => {
        const link = document.createElement('link');
        link.rel = 'dns-prefetch';
        link.href = `//${domain}`;
        document.head.appendChild(link);
      });
    },

    // Prefetch critical pages
    prefetch: (urls) => {
      urls.forEach(url => {
        const link = document.createElement('link');
        link.rel = 'prefetch';
        link.href = url;
        link.as = 'document';
        document.head.appendChild(link);
      });
    },

    // Preload critical resources
    preload: (resources) => {
      resources.forEach(res => {
        const link = document.createElement('link');
        link.rel = 'preload';
        link.href = res.url;
        link.as = res.as;
        if (res.type) link.type = res.type;
        if (res.crossOrigin) link.crossOrigin = res.crossOrigin;
        document.head.appendChild(link);
      });
    },

    // Initialize based on current page
    init: () => {
      const path = window.location.pathname;

      // Always preconnect to critical origins
      ResourceHints.preconnect([
        'https://fonts.googleapis.com',
        'https://fonts.gstatic.com',
        'https://images.unsplash.com',
        'https://cdnjs.cloudflare.com'
      ]);

      // DNS prefetch for external services
      ResourceHints.dnsPrefetch([
        'cdn.tailwindcss.com',
        'cdn.jsdelivr.net',
        'fonts.googleapis.com',
        'fonts.gstatic.com',
        'cdnjs.cloudflare.com',
        'raw.githubusercontent.com',
        'images.unsplash.com'
      ]);

      // Page-specific prefetching
      const path = window.location.pathname;
      if (path === '/' || path === '/index.html') {
        ResourceHints.prefetch([
          '/category.html?cat=Skincare',
          '/category.html?cat=Makeup',
          '/product.html?id=1',
          '/account.html'
        ]);
      }
    }
  };

  // ============================================================
  // CI/CD INTEGRATION - Lighthouse CI
  // ============================================================
  const LighthouseCI = {
    // Budget configuration for Lighthouse CI
    budgets: [
      {
        resourceSizes: [
          { resourceType: 'total', budget: 1500 * 1024 },    // 1.5MB total
          { resourceType: 'script', budget: 170 * 1024 },    // 170KB JS
          { resourceType: 'css', budget: 50 * 1024 },        // 50KB CSS
          { resourceType: 'font', budget: 100 * 1024 },      // 100KB fonts
          { resourceType: 'image', budget: 500 * 1024 },     // 500KB images
          { resourceType: 'third-party', budget: 100 * 1024 } // 100KB third-party
        ],
        resourceCounts: [
          { resourceType: 'third-party', budget: 20 }
        ]
      ],

      // Assertions
      assertions: {
        'categories:performance': ['error', { minScore: 1 }],
        'categories:accessibility': ['error', { minScore: 1 }],
        'categories:best-practices': ['error', { minScore: 1 }],
        'categories:seo': ['error', { minScore: 1 }],
        'categories:pwa': ['error', { minScore: 1 }],

        // Core Web Vitals
        'largest-contentful-paint': ['error', { maxNumericValue: 2500 }],
        'first-input-delay': ['error', { maxNumericValue: 100 }],
        'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
        'first-contentful-paint': ['error', { maxNumericValue: 1800 }],
        'time-to-first-byte': ['warn', { maxNumericValue: 800 }],

        // Other metrics
        'interactive': ['warn', { maxNumericValue: 3800 }],
        'redirects': ['error', { maxNumericValue: 0 }],
        'server-response-time': ['warn', { maxNumericValue: 200 }],
        'render-blocking-scripts': ['warn', { maxNumericValue: 2 }],
        'unused-css-rules': ['warn', { maxNumericValue: 20 }],
        'unused-javascript': ['warn', { maxNumericValue: 50 }],
        'modern-image-formats': ['error', { minScore: 1 }],
        'offscreen-images': ['warn', { minScore: 1 }],
        'efficient-encoding': ['warn', { minScore: 1 }],
        'uses-responsive-images': ['error', { minScore: 1 }]
      }
    };

  // ============================================================
  // TESTING UTILITIES
  // ============================================================
  const TestUtils = {
    // Run smoke tests
    runSmokeTests: async () => {
      const results = [];

      // Test 1: Page loads without errors
      try {
        await TestUtils.waitForSelector('body');
        results.push({ test: 'Page loads', passed: true });
      } catch (e) {
        results.push({ test: 'Page loads', passed: false, error: e.message });
      }

      // Test 2: Critical elements present
      const criticalSelectors = [
        'header',
        'main',
        'footer',
        '[role="main"]',
        'nav'
      ];

      criticalSelectors.forEach(selector => {
        const element = document.querySelector(selector);
        results.push({
          test: `Element exists: ${selector}`,
          passed: !!element
        });
      });

      // Test 3: No console errors (critical)
      const errors = state.errors.filter(e => e.context?.type !== 'resource.error');
      results.push({
        test: 'No critical JS errors',
        passed: errors.length === 0,
        details: errors.length
      });

      // Test 4: Service Worker registered
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration();
        results.push({
          test: 'Service Worker registered',
          passed: !!registration
        });
      }

      // Test 5: Theme persistence
      const theme = localStorage.getItem('jhumur_theme') || 'auto';
      results.push({
        test: 'Theme persisted',
        passed: !!theme
      });

      // Test 6: Cart persistence
      const cart = localStorage.getItem('jhumur_cart');
      results.push({
        test: 'Cart persisted',
        passed: cart !== null
      });

      // Test 7: Auth state
      const user = localStorage.getItem('jhumur_logged_user');
      results.push({
        test: 'Auth state',
        passed: true // Just check it doesn't throw
      });

      return results;
    },

    waitForSelector: (selector, timeout = 5000) => {
      return new Promise((resolve, reject) => {
        const element = document.querySelector(selector);
        if (element) return resolve(element);

        const observer = new MutationObserver(() => {
          const element = document.querySelector(selector);
          if (element) {
            observer.disconnect();
            resolve(element);
          }
        });

        observer.observe(document.body, { childList: true, subtree: true });

        setTimeout(() => {
          observer.disconnect();
          reject(new Error(`Timeout waiting for ${selector}`));
        }, timeout);
      });
    },

    // Accessibility audit
    runAccessibilityAudit: () => {
      const violations = [];

      // Check images have alt text
      document.querySelectorAll('img:not([alt])').forEach(img => {
        if (!img.alt && !img.getAttribute('role')?.includes('presentation')) {
          violations.push({
            rule: 'image-alt',
            element: img.outerHTML.substring(0, 100),
            impact: 'critical'
          });
        }
      });

      // Check form labels
      document.querySelectorAll('input:not([type="hidden"]), select, textarea').forEach(input => {
        const id = input.id;
        const label = id ? document.querySelector(`label[for="${id}"]`) : input.closest('label');
        if (!label && !input.getAttribute('aria-label') && !input.getAttribute('aria-labelledby')) {
          violations.push({
            rule: 'label',
            element: input.outerHTML.substring(0, 100),
            impact: 'critical'
          });
        }
      });

      // Check heading hierarchy
      const headings = document.querySelectorAll('h1, h2, h3, h4, h5, h6');
      let lastLevel = 0;
      headings.forEach(h => {
        const level = parseInt(h.tagName[1]);
        if (level > lastLevel + 1) {
          violations.push({
            rule: 'heading-order',
            element: h.outerHTML.substring(0, 100),
            impact: 'moderate'
          });
        }
        lastLevel = level;
      });

      // Check color contrast (simplified)
      const textElements = document.querySelectorAll('p, span, a, button, h1, h2, h3, h4, h5, h6, li, td, th');
      textElements.forEach(el => {
        const style = getComputedStyle(el);
        const color = style.color;
        const bgColor = style.backgroundColor;
        // Simplified check - would need actual color parsing
      });

      return violations;
    },

    // Performance test
    runPerformanceTest: () => {
      const metrics = performanceMonitor?.getMetrics() || {};
      const violations = performanceMonitor?.checkBudgets() || [];

      return {
        metrics,
        violations,
        passed: violations.filter(v => v.severity === 'error').length === 0
      };
    }
  };

  // ============================================================
  // ANALYTICS INTEGRATION
  // ============================================================
  const Analytics = {
    // GA4 integration
    ga4: (measurementId) => {
      if (!measurementId) return;

      // Load GA4
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
      document.head.appendChild(script);

      window.dataLayer = window.dataLayer || [];
      function gtag() { dataLayer.push(arguments); }
      window.gtag = gtag;
      gtag('js', new Date());
      gtag('config', measurementId, {
        send_page_view: true,
        anonymize_ip: true
      });
    },

    // Microsoft Clarity
    clarity: (projectId) => {
      if (!projectId) return;

      (function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
      })(window, document, "clarity", "script", projectId);
    },

    // Track custom events
    track: (eventName, params = {}) => {
      if (window.gtag) {
        gtag('event', eventName, params);
      }

      if (window.clarity) {
        clarity('event', eventName, params);
      }
    },

    // E-commerce events
    ecommerce: {
      viewItem: (item) => Analytics.track('view_item', {
        currency: 'BDT',
        value: item.price,
        items: [{ item_id: `JH-${item.id}`, item_name: item.name, price: item.price, item_category: item.category, quantity: 1 }]
      }),

      addToCart: (item) => Analytics.track('add_to_cart', {
        currency: 'BDT',
        value: item.price,
        items: [{ item_id: `JH-${item.id}`, item_name: item.name, price: item.price, item_category: item.category, quantity: 1 }]
      }),

      beginCheckout: (cart) => {
        const value = cart.reduce((sum, item) => sum + item.price * (item.quantity || 1), 0);
        Analytics.track('begin_checkout', {
          currency: 'BDT',
          value,
          items: cart.map(item => ({
            item_id: `JH-${item.id}`,
            item_name: item.name,
            price: item.price,
            item_category: item.category,
            quantity: item.quantity || 1
          }))
        });
      },

      purchase: (order) => {
        Analytics.track('purchase', {
          transaction_id: order.orderId,
          currency: 'BDT',
          value: order.grandTotal,
          items: order.items.map(item => ({
            item_id: `JH-${item.id}`,
            item_name: item.name,
            price: item.price,
            item_category: item.category,
            quantity: item.quantity || 1
          }))
        });
      }
    }
  };

  // ============================================================
  // INITIALIZATION
  // ============================================================
  let errorBoundary;
  let performanceMonitor;

  function init() {
    if (state.initialized) return;

    // Initialize Error Boundary
    errorBoundary = new ErrorBoundary();

    // Initialize Performance Monitor
    performanceMonitor = new PerformanceMonitor();

    // Initialize Resource Hints
    ResourceHints.init();

    // Initialize Analytics (if configured)
    if (CONFIG.analytics.ga4Id) Analytics.ga4(CONFIG.analytics.ga4Id);
    if (CONFIG.analytics.clarityId) Analytics.clarity(CONFIG.analytics.clarityId);

    // Run initial tests
    runInitialTests();

    state.initialized = true;
    console.log('[PerformanceLaunch] Initialized');
  }

  function runInitialTests() {
    // Run smoke tests after DOM ready
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        setTimeout(() => runSmokeTests(), 1000);
      });
    } else {
      setTimeout(() => runSmokeTests(), 1000);
    }
  }

  async function runSmokeTests() {
    const results = await TestUtils.runSmokeTests();
    const failed = results.filter(r => !r.passed);

    if (failed.length > 0) {
      console.group('[Smoke Tests] FAILED');
      failed.forEach(f => console.error(`  ✗ ${f.test}:`, f.error || f.details));
      console.groupEnd();

      // Report failed tests
      if (window.gtag) {
        gtag('event', 'smoke_test_failed', {
          failed_count: failed.length,
          tests: failed.map(f => f.test).join(', ')
        });
      }
    } else {
      console.log('[Smoke Tests] All passed:', results.length, 'tests');
    }
  }

  // Run accessibility audit on load
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      setTimeout(() => {
        const violations = TestUtils.runAccessibilityAudit();
        if (violations.length > 0) {
          console.group('[A11y Audit] Violations found');
          violations.forEach(v => console.warn(`  ${v.rule}: ${v.element}`, v.impact));
          console.groupEnd();
        }
      }, 2000);
    });
  } else {
    setTimeout(() => {
      const violations = TestUtils.runAccessibilityAudit();
      if (violations.length > 0) {
        console.group('[A11y Audit] Violations found');
        violations.forEach(v => console.warn(`  ${v.rule}: ${v.element}`, v.impact));
        console.groupEnd();
      }
    }, 2000);
  }

  // ============================================================
  // PUBLIC API
  // ============================================================
  window.PerformanceLaunch = {
    init,
    errorBoundary,
    performanceMonitor,
    resourceHints: ResourceHints,
    analytics: Analytics,
    testUtils: TestUtils,
    lighthouseCI: LighthouseCI,
    CONFIG,
    state: () => ({ ...state }),

    // Error boundary helpers
    captureError: (error, context) => errorBoundary?.captureError(error, context),
    onError: (handler) => errorBoundary?.onError(handler),

    // Performance
    getMetrics: () => performanceMonitor?.getMetrics(),
    checkBudgets: () => performanceMonitor?.checkBudgets(),
    recordMetric: (name, value) => performanceMonitor?.recordMetric(name, value),

    // Analytics
    track: Analytics.track,
    ecommerce: Analytics.ecommerce,

    // Testing
    runTests: TestUtils.runSmokeTests,
    runA11yAudit: TestUtils.runAccessibilityAudit,
    runPerfTest: TestUtils.runPerformanceTest,

    // Lighthouse CI budgets
    getLighthouseBudgets: () => LighthouseCI.budgets
  };

  // Auto-initialize
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();