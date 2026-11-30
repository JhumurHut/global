/**
 * JHUMUR HUT - TOUCH GESTURE SYSTEM
 * Mobile-native interactions: swipe, bottom sheets, haptics, pull-to-refresh control
 * Works with WebView, PWA, TWA
 */
(function() {
  'use strict';

  // ============================================================
  // CONFIGURATION
  // ============================================================
  const CONFIG = {
    // Swipe thresholds
    swipe: {
      threshold: 50,        // Minimum px for swipe
      velocity: 0.3,        // Minimum velocity (px/ms)
      restraint: 100,       // Max perpendicular movement
      allowedTime: 500      // Max time for swipe (ms)
    },
    // Bottom sheet
    bottomSheet: {
      snapPoints: [0.15, 0.5, 0.95],  // Peek, half, full
      dragThreshold: 0.15,             // Close if dragged past this
      velocityThreshold: 0.5
    },
    // Pull to refresh
    pullToRefresh: {
      threshold: 80,
      resistance: 2.5,
      enabled: false  // Disabled by default, enable per-page
    },
    // Haptics
    haptics: {
      light: [10],
      medium: [20],
      heavy: [30, 20, 30],
      success: [10, 50, 10],
      error: [50, 50, 50, 50]
    },
    // Touch target minimum (WCAG 44px)
    minTouchTarget: 44
  };

  // ============================================================
  // STATE
  // ============================================================
  const state = {
    touchStart: null,
    touchCurrent: null,
    isScrolling: false,
    activeSheet: null,
    pullDistance: 0,
    pullActive: false,
    lastHaptic: 0
  };

  // ============================================================
  // HAPTIC FEEDBACK
  // ============================================================
  function haptic(pattern = 'light') {
    // Rate limit to prevent spam
    const now = Date.now();
    if (now - state.lastHaptic < 50) return;
    state.lastHaptic = now;

    if (!navigator.vibrate) return;

    const patterns = CONFIG.haptics;
    const patternArray = patterns[pattern] || patterns.light;

    try {
      navigator.vibrate(patternArray);
    } catch (e) {
      // Silently fail on unsupported devices
    }
  }

  // Expose globally
  window.haptic = haptic;

  // ============================================================
  // SWIPE GESTURE DETECTION
  // ============================================================
  function handleTouchStart(e) {
    if (e.touches.length !== 1) return;

    const touch = e.touches[0];
    state.touchStart = {
      x: touch.clientX,
      y: touch.clientY,
      time: Date.now(),
      target: e.target
    };
    state.touchCurrent = { ...state.touchStart };
    state.isScrolling = false;
  }

  function handleTouchMove(e) {
    if (!state.touchStart || e.touches.length !== 1) return;

    const touch = e.touches[0];
    state.touchCurrent = {
      x: touch.clientX,
      y: touch.clientY,
      time: Date.now()
    };

    const deltaX = state.touchCurrent.x - state.touchStart.x;
    const deltaY = state.touchCurrent.y - state.touchStart.y;

    // Determine if scrolling vs swiping
    if (!state.isScrolling && Math.abs(deltaY) > Math.abs(deltaX) * 1.5) {
      state.isScrolling = true;
    }
  }

  function handleTouchEnd(e) {
    if (!state.touchStart || !state.touchCurrent) return;

    const deltaX = state.touchCurrent.x - state.touchStart.x;
    const deltaY = state.touchCurrent.y - state.touchStart.y;
    const deltaTime = state.touchCurrent.time - state.touchStart.time;
    const velocityX = Math.abs(deltaX) / deltaTime;
    const velocityY = Math.abs(deltaY) / deltaTime;

    const isHorizontalSwipe = Math.abs(deltaX) > Math.abs(deltaY);
    const isSwipe = (
      Math.abs(deltaX) > CONFIG.swipe.threshold ||
      Math.abs(deltaY) > CONFIG.swipe.threshold
    ) && velocityX > CONFIG.swipe.velocity;

    // Dispatch custom swipe events
    if (isSwipe && isHorizontalSwipe) {
      const direction = deltaX > 0 ? 'right' : 'left';
      dispatchSwipeEvent(direction, state.touchStart.target, { deltaX, deltaY, velocity: velocityX });
    } else if (isSwipe && !isHorizontalSwipe) {
      const direction = deltaY > 0 ? 'down' : 'up';
      dispatchSwipeEvent(direction, state.touchStart.target, { deltaX, deltaY, velocity: velocityY });
    }

    // Handle pull-to-refresh
    if (state.pullActive && state.pullDistance > CONFIG.pullToRefresh.threshold) {
      dispatchEvent(new CustomEvent('pulltorefresh', {
        detail: { target: state.touchStart.target }
      }));
    }

    // Reset
    state.touchStart = null;
    state.touchCurrent = null;
    state.isScrolling = false;
    state.pullActive = false;
    state.pullDistance = 0;
  }

  function dispatchSwipeEvent(direction, target, detail) {
    const event = new CustomEvent('swipe', {
      detail: { direction, target, ...detail },
      bubbles: true,
      cancelable: true
    });
    target.dispatchEvent(event);

    // Also dispatch on document for global listeners
    document.dispatchEvent(new CustomEvent('swipe', {
      detail: { direction, target, ...detail }
    }));
  }

  // ============================================================
  // PULL TO REFRESH (Disabled by default, enable per page)
  // ============================================================
  function enablePullToRefresh(options = {}) {
    const { threshold, resistance, onRefresh } = options;
    CONFIG.pullToRefresh.enabled = true;
    if (threshold) CONFIG.pullToRefresh.threshold = threshold;
    if (resistance) CONFIG.pullToRefresh.resistance = resistance;

    let startY = 0;
    let currentY = 0;
    let pulling = false;

    function onTouchStart(e) {
      if (window.scrollY === 0 && e.touches.length === 1) {
        startY = e.touches[0].clientY;
        pulling = true;
      }
    }

    function onTouchMove(e) {
      if (!pulling || !CONFIG.pullToRefresh.enabled) return;

      currentY = e.touches[0].clientY;
      const distance = (currentY - startY) / CONFIG.pullToRefresh.resistance;

      if (distance > 0) {
        e.preventDefault();
        state.pullDistance = Math.min(distance, CONFIG.pullToRefresh.threshold * 2);
        state.pullActive = true;

        // Visual feedback (CSS custom property)
        document.documentElement.style.setProperty('--pull-distance', `${state.pullDistance}px`);

        // Dispatch progress event
        document.dispatchEvent(new CustomEvent('pullprogress', {
          detail: { progress: Math.min(state.pullDistance / CONFIG.pullToRefresh.threshold, 1) }
        }));
      }
    }

    function onTouchEnd() {
      if (pulling && state.pullDistance >= CONFIG.pullToRefresh.threshold) {
        state.pullActive = true;
        if (onRefresh) onRefresh();
        document.dispatchEvent(new CustomEvent('pulltorefresh', { detail: {} }));
      }
      pulling = false;
      state.pullDistance = 0;
      state.pullActive = false;
      document.documentElement.style.setProperty('--pull-distance', '0px');
    }

    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    document.addEventListener('touchend', onTouchEnd, { passive: true });

    // Return cleanup function
    return () => {
      document.removeEventListener('touchstart', onTouchStart);
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', onTouchEnd);
      CONFIG.pullToRefresh.enabled = false;
    };
  }

  // ============================================================
  // BOTTOM SHEET PATTERN
  // ============================================================
  class BottomSheet {
    constructor(element, options = {}) {
      this.element = element;
      this.options = {
        snapPoints: options.snapPoints || CONFIG.bottomSheet.snapPoints,
        dragThreshold: options.dragThreshold || CONFIG.bottomSheet.dragThreshold,
        velocityThreshold: options.velocityThreshold || CONFIG.bottomSheet.velocityThreshold,
        onClose: options.onClose,
        onOpen: options.onOpen,
        onSnap: options.onSnap
      };

      this.currentSnap = 0;
      this.isOpen = false;
      this.dragStartY = 0;
      this.currentY = 0;
      this.isDragging = false;

      this._setupStyles();
      this._setupListeners();
    }

    _setupStyles() {
      this.element.style.cssText += `
        position: fixed;
        bottom: 0;
        left: 0;
        right: 0;
        max-height: 95vh;
        border-radius: var(--radius-3xl) var(--radius-3xl) 0 0;
        background: var(--surface-elevated);
        box-shadow: var(--shadow-luxury-xl);
        transform: translateY(100%);
        transition: transform var(--duration-slow) var(--ease-luxury);
        z-index: var(--z-modal);
        display: flex;
        flex-direction: column;
        overscroll-behavior: contain;
      `;

      // Handle bar
      if (!this.element.querySelector('.sheet-handle')) {
        const handle = document.createElement('div');
        handle.className = 'sheet-handle';
        handle.style.cssText = `
          width: 36px;
          height: 4px;
          background: var(--border-medium);
          border-radius: 2px;
          margin: 12px auto 8px;
          touch-action: none;
        `;
        this.element.insertBefore(handle, this.element.firstChild);
      }
    }

    _setupListeners() {
      const handle = this.element.querySelector('.sheet-handle');
      if (!handle) return;

      handle.addEventListener('touchstart', (e) => this._onDragStart(e), { passive: true });
      handle.addEventListener('touchmove', (e) => this._onDragMove(e), { passive: false });
      handle.addEventListener('touchend', (e) => this._onDragEnd(e), { passive: true });

      // Also allow dragging from content area (for full-screen sheets)
      this.element.addEventListener('touchstart', (e) => {
        if (this.currentSnap >= this.options.snapPoints.length - 1 && e.target === this.element) {
          this._onDragStart(e);
        }
      }, { passive: true });
    }

    _onDragStart(e) {
      if (this.isDragging) return;
      this.dragStartY = e.touches[0].clientY;
      this.isDragging = true;
      this.element.style.transition = 'none';
      haptic('light');
    }

    _onDragMove(e) {
      if (!this.isDragging) return;

      const deltaY = e.touches[0].clientY - this.dragStartY;
      // Only allow dragging down (closing) or up if not at max snap
      if (deltaY > 0 || this.currentSnap > 0) {
        e.preventDefault();
        this.currentY = deltaY;
        const translateY = this._getBaseTranslateY() + deltaY;
        this.element.style.transform = `translateY(${translateY}px)`;
      }
    }

    _onDragEnd(e) {
      if (!this.isDragging) return;

      const deltaY = this.currentY;
      const velocity = Math.abs(deltaY) / 300; // Approximate

      // Determine target snap point
      let targetSnap = this.currentSnap;

      if (deltaY > CONFIG.bottomSheet.dragThreshold * window.innerHeight ||
          (deltaY > 0 && velocity > CONFIG.bottomSheet.velocityThreshold)) {
        // Close sheet
        targetSnap = -1;
      } else if (deltaY < -CONFIG.bottomSheet.dragThreshold * window.innerHeight ||
                 (deltaY < 0 && velocity > CONFIG.bottomSheet.velocityThreshold)) {
        // Snap up
        targetSnap = Math.min(this.currentSnap + 1, this.options.snapPoints.length - 1);
      }

      this._snapTo(targetSnap);
      this.isDragging = false;
      this.currentY = 0;
      this.element.style.transition = `transform var(--duration-slow) var(--ease-luxury)`;
    }

    _getBaseTranslateY() {
      if (this.currentSnap === -1) return window.innerHeight;
      const snap = this.options.snapPoints[this.currentSnap];
      return window.innerHeight * (1 - snap);
    }

    _snapTo(snapIndex) {
      if (snapIndex === -1) {
        this.close();
        return;
      }

      this.currentSnap = Math.max(0, Math.min(snapIndex, this.options.snapPoints.length - 1));
      const translateY = this._getBaseTranslateY();
      this.element.style.transform = `translateY(${translateY}px)`;

      if (this.options.onSnap) {
        this.options.onSnap(this.currentSnap, this.options.snapPoints[this.currentSnap]);
      }
    }

    open(snapIndex = 0) {
      this.currentSnap = snapIndex;
      this.isOpen = true;
      this.element.style.display = 'flex';
      this.element.style.transform = 'translateY(100%)';

      // Force reflow
      this.element.offsetHeight;

      this._snapTo(snapIndex);
      document.body.style.overflow = 'hidden';

      if (this.options.onOpen) this.options.onOpen();

      // Trap focus
      this._trapFocus();
    }

    close() {
      this.isOpen = false;
      this.element.style.transform = 'translateY(100%)';

      setTimeout(() => {
        this.element.style.display = 'none';
        document.body.style.overflow = '';
      }, 400);

      if (this.options.onClose) this.options.onClose();
    }

    _trapFocus() {
      const focusable = this.element.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      if (focusable.length) {
        focusable[0].focus();
      }
    }
  }

  // ============================================================
  // TOUCH TARGET ENFORCEMENT (WCAG 44px)
  // ============================================================
  function enforceTouchTargets() {
    const minSize = CONFIG.minTouchTarget;
    const interactiveSelectors = [
      'button:not([disabled])',
      'a[href]',
      'input:not([type="hidden"])',
      'select',
      'textarea',
      '[role="button"]:not([disabled])',
      '[role="link"]',
      '[tabindex]:not([tabindex="-1"])',
      '.btn',
      '.card',
      '.nav-item'
    ];

    const style = document.createElement('style');
    style.textContent = `
      ${interactiveSelectors.join(', ')} {
        min-height: ${minSize}px;
        min-width: ${minSize}px;
        touch-action: manipulation;
      }
      /* Ensure clickable elements have proper padding */
      button:not([style*="padding"]),
      a.btn:not([style*="padding"]),
      .nav-item:not([style*="padding"]) {
        padding: 12px 16px;
      }
    `;
    document.head.appendChild(style);
  }

  // ============================================================
  // SWIPE GALLERY / CAROUSEL
  // ============================================================
  function initSwipeGallery(containerSelector, options = {}) {
    const container = document.querySelector(containerSelector);
    if (!container) return;

    const items = container.children;
    let currentIndex = 0;
    let startX = 0;
    let isDragging = false;
    let translateX = 0;

    const config = {
      threshold: options.threshold || 0.25,  // Swipe 25% to change
      loop: options.loop || false,
      onChange: options.onChange
    };

    function getItemWidth() {
      return items[0]?.getBoundingClientRect().width || container.clientWidth;
    }

    function updateTransform(animate = true) {
      container.style.transition = animate ? 'transform 0.4s var(--ease-luxury)' : 'none';
      container.style.transform = `translateX(${translateX}px)`;
    }

    function goTo(index, animate = true) {
      if (!config.loop) {
        index = Math.max(0, Math.min(index, items.length - 1));
      } else {
        if (index < 0) index = items.length - 1;
        if (index >= items.length) index = 0;
      }
      currentIndex = index;
      translateX = -currentIndex * getItemWidth();
      updateTransform(animate);

      if (config.onChange) config.onChange(currentIndex);
    }

    function next() { goTo(currentIndex + 1); }
    function prev() { goTo(currentIndex - 1); }

    container.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      startX = e.touches[0].clientX;
      isDragging = true;
      container.style.transition = 'none';
    }, { passive: true });

    container.addEventListener('touchmove', (e) => {
      if (!isDragging) return;
      const deltaX = e.touches[0].clientX - startX;
      translateX = -currentIndex * getItemWidth() + deltaX;
      updateTransform(false);
    }, { passive: true });

    container.addEventListener('touchend', () => {
      if (!isDragging) return;
      isDragging = false;

      const deltaX = translateX - (-currentIndex * getItemWidth());
      const threshold = getItemWidth() * config.threshold;

      if (Math.abs(deltaX) > threshold) {
        if (deltaX < 0) next();
        else prev();
      } else {
        goTo(currentIndex);
      }
    }, { passive: true });

    // Keyboard navigation
    container.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    });

    // Expose API
    return { goTo, next, prev, getCurrent: () => currentIndex };
  }

  // ============================================================
  // INITIALIZATION
  // ============================================================
  function init() {
    // Touch event listeners
    document.addEventListener('touchstart', handleTouchStart, { passive: true });
    document.addEventListener('touchmove', handleTouchMove, { passive: true });
    document.addEventListener('touchend', handleTouchEnd, { passive: true });

    // Enforce touch targets
    enforceTouchTargets();

    // Prevent pull-to-refresh on app pages by default
    document.addEventListener('touchmove', (e) => {
      if (e.cancelable && window.scrollY === 0 && !CONFIG.pullToRefresh.enabled) {
        // Allow normal scrolling, but we'll handle pull-to-refresh separately
      }
    }, { passive: true });

    // Prevent zoom on double tap (iOS)
    let lastTouchEnd = 0;
    document.addEventListener('touchend', (e) => {
      const now = Date.now();
      if (now - lastTouchEnd <= 300) {
        e.preventDefault();
      }
      lastTouchEnd = now;
    }, { passive: false });

    console.log('[TouchGestures] Initialized');
  }

  // ============================================================
  // PUBLIC API
  // ============================================================
  window.TouchGestures = {
    haptic,
    enablePullToRefresh,
    BottomSheet,
    initSwipeGallery,
    init,
    CONFIG,
    state: () => ({ ...state })  // Read-only state
  };

  // Auto-init on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();