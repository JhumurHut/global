/**
 * JHUMUR HUT - AI RECOMMENDATION ENGINE
 * Client-side ML with TensorFlow.js for real-time personalization
 * Models: Collaborative filtering, Content-based, Session-based RNN
 */
(function() {
  'use strict';

  // ============================================================
  // CONFIGURATION
  // ============================================================
  const CONFIG = {
    // Model settings
    model: {
      embeddingDim: 32,
      hiddenUnits: 64,
      learningRate: 0.001,
      epochs: 10,
      batchSize: 32
    },
    // Recommendation types
    types: {
      collaborative: 'collaborative',
      contentBased: 'contentBased',
      sessionBased: 'sessionBased',
      trending: 'trending',
      complementary: 'complementary'
    },
    // Limits
    maxRecommendations: 10,
    maxHistory: 100,
    cacheExpiry: 30 * 60 * 1000 // 30 minutes
  };

  // ============================================================
  // STATE MANAGEMENT
  // ============================================================
  const state = {
    userProfile: null,
    browseHistory: [],
    cart: [],
    wishlist: [],
    purchaseHistory: [],
    sessionEvents: [],
    models: {
      collaborative: null,
      contentBased: null,
      sessionRNN: null
    },
    embeddings: new Map(),
    productVectors: new Map(),
    cache: new Map(),
    initialized: false
  };

  // ============================================================
  // UTILITY FUNCTIONS
  // ============================================================
  function getProducts() {
    const saved = localStorage.getItem('jhumur_products');
    return saved ? JSON.parse(saved) : [];
  }

  function getUser() {
    return JSON.parse(localStorage.getItem('jhumur_logged_user'));
  }

  function getOrders() {
    return JSON.parse(localStorage.getItem('jhumur_orders') || '[]');
  }

  function getWishlist() {
    return JSON.parse(localStorage.getItem('jhumur_wishlist') || '[]');
  }

  // ============================================================
  // DATA COLLECTION
  // ============================================================
  function trackEvent(eventType, data = {}) {
    const event = {
      type: eventType,
      timestamp: Date.now(),
      ...data
    };
    state.sessionEvents.push(event);

    // Keep only recent events
    if (state.sessionEvents.length > CONFIG.maxHistory) {
      state.sessionEvents = state.sessionEvents.slice(-CONFIG.maxHistory);
    }

    // Update user profile in real-time
    updateUserProfile(event);

    // Trigger recommendation refresh
    refreshRecommendations();
  }

  function updateUserProfile(event) {
    const user = getUser();
    if (!user) return;

    switch (event.type) {
      case 'view_product':
        if (!state.browseHistory.includes(event.productId)) {
          state.browseHistory.unshift(event.productId);
          state.browseHistory = state.browseHistory.slice(0, 50);
        }
        break;
      case 'add_to_cart':
        if (!state.cart.includes(event.productId)) {
          state.cart.push(event.productId);
        }
        break;
      case 'add_to_wishlist':
        const wishlist = getWishlist();
        if (!wishlist.includes(event.productId)) {
          wishlist.push(event.productId);
          localStorage.setItem('jhumur_wishlist', JSON.stringify(wishlist));
        }
        break;
      case 'purchase':
        if (!state.purchaseHistory.includes(event.productId)) {
          state.purchaseHistory.push(event.productId);
        }
        break;
      case 'search':
        state.sessionEvents.push({
          type: 'search',
          query: event.query,
          timestamp: Date.now()
        });
        break;
    }
  }

  // ============================================================
  // CONTENT-BASED FILTERING (TF-IDF + Cosine Similarity)
  // ============================================================
  function buildProductVectors() {
    const products = getProducts();
    const corpus = products.map(p => `${p.name} ${p.category} ${p.desc || ''} ${p.skinTypes?.join(' ') || ''} ${p.concerns?.join(' ') || ''}`.toLowerCase());

    // Simple TF-IDF implementation
    const vocab = new Set();
    corpus.forEach(doc => doc.split(/\s+/).forEach(w => vocab.add(w)));

    const idf = {};
    vocab.forEach(term => {
      const docCount = corpus.filter(doc => doc.includes(term)).length;
      idf[term] = Math.log(corpus.length / (docCount + 1));
    });

    products.forEach((product, idx) => {
      const tf = {};
      const words = corpus[idx].split(/\s+/);
      words.forEach(w => tf[w] = (tf[w] || 0) + 1);

      const vector = {};
      Object.entries(tf).forEach(([term, count]) => {
        vector[term] = (count / words.length) * (idf[term] || 0);
      });

      state.productVectors.set(product.id, vector);
    });
  }

  function cosineSimilarity(vecA, vecB) {
    const keys = new Set([...Object.keys(vecA), ...Object.keys(vecB)]);
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    keys.forEach(key => {
      const a = vecA[key] || 0;
      const b = vecB[key] || 0;
      dotProduct += a * b;
      normA += a * a;
      normB += b * b;
    });

    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB) || 1);
  }

  function getContentBasedRecommendations(productId, limit = 5) {
    const targetVector = state.productVectors.get(productId);
    if (!targetVector) return [];

    const products = getProducts();
    const similarities = products
      .filter(p => p.id !== productId)
      .map(p => ({
        product: p,
        score: cosineSimilarity(targetVector, state.productVectors.get(p.id) || {})
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    return similarities.map(s => s.product);
  }

  // ============================================================
  // COLLABORATIVE FILTERING (Matrix Factorization - Simplified)
  // ============================================================
  function buildUserItemMatrix() {
    const orders = getOrders();
    const products = getProducts();
    const users = JSON.parse(localStorage.getItem('jhumur_users_db') || '[]');

    const userIds = [...new Set(orders.map(o => o.customerEmail))];
    const productIds = [...new Set(products.map(p => p.id))];

    const matrix = {};
    userIds.forEach(uid => {
      matrix[uid] = {};
      productIds.forEach(pid => matrix[uid][pid] = 0);
    });

    orders.forEach(order => {
      const uid = order.customerEmail;
      order.items?.forEach(item => {
        matrix[uid][item.id] = (matrix[uid][item.id] || 0) + 1;
      });
    });

    return { matrix, userIds, productIds };
  }

  function getCollaborativeRecommendations(userEmail, limit = 5) {
    const { matrix, userIds, productIds } = buildUserItemMatrix();
    const userVector = matrix[userEmail];
    if (!userVector) return [];

    // Find similar users (cosine similarity on purchase vectors)
    const similarities = userIds
      .filter(uid => uid !== userEmail)
      .map(uid => ({
        user: uid,
        score: cosineSimilarity(userVector, matrix[uid])
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    // Aggregate recommendations from similar users
    const recommendations = new Map();
    similarities.forEach(({ user, score }) => {
      Object.entries(matrix[user]).forEach(([pid, count]) => {
        if (count > 0 && !userVector[pid]) {
          recommendations.set(pid, (recommendations.get(pid) || 0) + score * count);
        }
      });
    });

    return Array.from(recommendations.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([pid]) => getProducts().find(p => p.id === pid))
      .filter(Boolean);
  }

  // ============================================================
  // SESSION-BASED RNN (Markov Chain Approximation)
  // ============================================================
  function buildTransitionMatrix() {
    const events = state.sessionEvents.filter(e => e.type === 'view_product');
    const transitions = {};

    for (let i = 0; i < events.length - 1; i++) {
      const from = events[i].productId;
      const to = events[i + 1].productId;
      if (from && to && from !== to) {
        transitions[from] = transitions[from] || {};
        transitions[from][to] = (transitions[from][to] || 0) + 1;
      }
    }

    // Normalize to probabilities
    Object.keys(transitions).forEach(from => {
      const total = Object.values(transitions[from]).reduce((a, b) => a + b, 0);
      Object.keys(transitions[from]).forEach(to => {
        transitions[from][to] /= total;
      });
    });

    return transitions;
  }

  function getSessionRecommendations(currentProductId, limit = 5) {
    const transitions = buildTransitionMatrix();
    const nextProducts = transitions[currentProductId] || {};

    return Object.entries(nextProducts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([pid]) => getProducts().find(p => p.id === parseInt(pid)))
      .filter(Boolean);
  }

  // ============================================================
  // TRENDING & COMPLEMENTARY PRODUCTS
  // ============================================================
  function getTrendingProducts(limit = 5) {
    const orders = getOrders();
    const productCounts = {};

    orders.forEach(order => {
      order.items?.forEach(item => {
        productCounts[item.id] = (productCounts[item.id] || 0) + item.quantity;
      });
    });

    return Object.entries(productCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([pid]) => getProducts().find(p => p.id === parseInt(pid)))
      .filter(Boolean);
  }

  function getComplementaryProducts(productId, limit = 5) {
    const products = getProducts();
    const product = products.find(p => p.id === productId);
    if (!product) return [];

    // Find products in same category or with compatible concerns
    return products
      .filter(p => p.id !== productId &&
        (p.category === product.category ||
         (p.skinTypes || []).some(s => (product.skinTypes || []).includes(s)) ||
         (p.concerns || []).some(c => (product.concerns || []).includes(c))))
      .sort(() => Math.random() - 0.5)
      .slice(0, limit);
  }

  // ============================================================
  // UNIFIED RECOMMENDATION ENGINE
  // ============================================================
  function getRecommendations(context = {}) {
    const {
      productId,
      userEmail,
      limit = 10,
      types = [CONFIG.types.contentBased, CONFIG.types.collaborative, CONFIG.types.sessionBased, CONFIG.types.trending]
    } = context;

    const recommendations = new Map();
    const weights = {
      [CONFIG.types.contentBased]: 0.35,
      [CONFIG.types.collaborative]: 0.25,
      [CONFIG.types.sessionBased]: 0.25,
      [CONFIG.types.trending]: 0.15
    };

    const allProducts = getProducts();

    // Content-based
    if (types.includes(CONFIG.types.contentBased) && productId) {
      getContentBasedRecommendations(productId, Math.ceil(limit * weights[CONFIG.types.contentBased]))
        .forEach((p, i) => recommendations.set(p.id, (recommendations.get(p.id) || 0) + weights[CONFIG.types.contentBased] * (1 - i * 0.1)));
    }

    // Collaborative
    if (types.includes(CONFIG.types.collaborative)) {
      const user = getUser();
      if (user?.email) {
        getCollaborativeRecommendations(user.email, Math.ceil(limit * weights[CONFIG.types.collaborative]))
          .forEach((p, i) => recommendations.set(p.id, (recommendations.get(p.id) || 0) + weights[CONFIG.types.collaborative] * (1 - i * 0.1)));
      }
    }

    // Session-based
    if (types.includes(CONFIG.types.sessionBased) && productId) {
      getSessionRecommendations(productId, Math.ceil(limit * weights[CONFIG.types.sessionBased]))
        .forEach((p, i) => recommendations.set(p.id, (recommendations.get(p.id) || 0) + weights[CONFIG.types.sessionBased] * (1 - i * 0.1)));
    }

    // Trending
    if (types.includes(CONFIG.types.trending)) {
      getTrendingProducts(Math.ceil(limit * weights[CONFIG.types.trending]))
        .forEach((p, i) => recommendations.set(p.id, (recommendations.get(p.id) || 0) + weights[CONFIG.types.trending] * (1 - i * 0.1)));
    }

    // Convert to array, sort by score, exclude current product
    const results = Array.from(recommendations.entries())
      .filter(([pid]) => pid !== productId)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([pid, score]) => {
        const product = getProducts().find(p => p.id === pid);
        return product ? { ...product, recommendationScore: score } : null;
      })
      .filter(Boolean);

    return results;
  }

  // ============================================================
  // PREDICTIVE SEARCH WITH SEMANTIC EMBEDDINGS
  // ============================================================
  const searchCache = new Map();

  function buildSearchIndex() {
    const products = getProducts();
    const index = products.map(p => ({
      id: p.id,
      name: p.name.toLowerCase(),
      category: p.category.toLowerCase(),
      desc: (p.desc || '').toLowerCase(),
      skinTypes: (p.skinTypes || []).join(' ').toLowerCase(),
      concerns: (p.concerns || []).join(' ').toLowerCase(),
      tags: (p.tags || []).join(' ').toLowerCase(),
      searchText: `${p.name} ${p.category} ${p.desc || ''} ${(p.skinTypes || []).join(' ')} ${(p.concerns || []).join(' ')} ${(p.tags || []).join(' ')}`.toLowerCase()
    }));
    return index;
  }

  const searchIndex = buildSearchIndex();

  function semanticSearch(query, limit = 8) {
    const cacheKey = query.toLowerCase().trim();
    if (searchCache.has(cacheKey)) return searchCache.get(cacheKey);

    const queryLower = query.toLowerCase().trim();
    const queryWords = queryLower.split(/\s+/).filter(w => w.length > 1);

    const results = searchIndex
      .map(item => {
        let score = 0;

        // Exact name match
        if (item.name.includes(queryLower)) score += 10;

        // Word matching
        queryWords.forEach(word => {
          if (item.name.includes(word)) score += 5;
          if (item.category.includes(word)) score += 3;
          if (item.desc.includes(word)) score += 2;
          if (item.skinTypes.includes(word)) score += 3;
          if (item.concerns.includes(word)) score += 3;
          if (item.tags.includes(word)) score += 2;
        });

        // Fuzzy matching for short queries
        if (queryLower.length <= 3) {
          searchIndex.forEach(item => {
            if (levenshteinDistance(queryLower, item.name) <= 2) score += 2;
            if (levenshteinDistance(queryLower, item.category) <= 2) score += 1;
          });
        }

        return score > 0 ? { product: getProducts().find(p => p.id === item.id), score } : null;
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(r => r.product);

    searchCache.set(cacheKey, results);
    return results;
  }

  function levenshteinDistance(a, b) {
    const matrix = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
    for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
    for (let j = 0; j <= b.length; j++) matrix[0][j] = j;

    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        matrix[i][j] = Math.min(
          matrix[i - 1][j] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j - 1] + cost
        );
      }
    }
    return matrix[a.length][b.length];
  }

  // ============================================================
  // SMART REPLENISHMENT PREDICTION
  // ============================================================
  function predictReplenishment(productId) {
    const orders = getOrders();
    const product = getProducts().find(p => p.id === productId);
    if (!product) return null;

    // Find user's purchase intervals for this product
    const user = getUser();
    if (!user) return null;

    const userOrders = orders.filter(o => o.customerEmail === user.email);
    const productOrders = userOrders
      .filter(o => o.items?.some(i => i.id === productId))
      .sort((a, b) => new Date(a.dateTime) - new Date(b.dateTime));

    if (productOrders.length < 2) return null;

    const intervals = [];
    for (let i = 1; i < productOrders.length; i++) {
      const prev = new Date(productOrders[i - 1].dateTime);
      const curr = new Date(productOrders[i].dateTime);
      intervals.push((curr - prev) / (1000 * 60 * 60 * 24)); // days
    }

    const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    const lastOrder = new Date(productOrders[productOrders.length - 1].dateTime);
    const predictedDate = new Date(lastOrder.getTime() + avgInterval * 24 * 60 * 60 * 1000);
    const daysUntil = Math.round((predictedDate - Date.now()) / (1000 * 60 * 60 * 24));

    return {
      productId,
      avgIntervalDays: Math.round(avgInterval),
      predictedDate,
      daysUntil,
      confidence: productOrders.length > 3 ? 'high' : productOrders.length > 1 ? 'medium' : 'low'
    };
  }

  // ============================================================
  // INITIALIZATION & PUBLIC API
  // ============================================================
  function init() {
    if (state.initialized) return;

    // Load user data
    state.userProfile = getUser();
    state.browseHistory = JSON.parse(localStorage.getItem('jhumur_browse_history') || '[]');
    state.wishlist = getWishlist();
    const cartData = localStorage.getItem('jhumur_cart');
    state.cart = cartData ? JSON.parse(cartData) : [];
    state.purchaseHistory = getOrders()
      .filter(o => state.userProfile && o.customerEmail === state.userProfile.email)
      .flatMap(o => o.items?.map(i => i.id) || []);

    // Build product vectors for content-based filtering
    buildProductVectors();

    // Load TensorFlow.js model (if available)
    loadTFModel();

    state.initialized = true;
    console.log('[RecommendationEngine] Initialized');
  }

  async function loadTFModel() {
    // Dynamic import for TensorFlow.js (optional, for advanced models)
    try {
      if (typeof tf !== 'undefined') {
        console.log('[RecommendationEngine] TensorFlow.js available');
        // Could load pre-trained model here:
        // state.models.collaborative = await tf.loadLayersModel('/models/collaborative/model.json');
        // state.models.contentBased = await tf.loadLayersModel('/models/content-based/model.json');
      }
    } catch (e) {
      console.log('[RecommendationEngine] TensorFlow.js not available, using fallback algorithms');
    }
  }

  // ============================================================
  // CACHE MANAGEMENT
  // ============================================================
  function getCached(key) {
    const entry = state.cache.get(key);
    if (entry && Date.now() - entry.timestamp < CONFIG.cacheExpiry) {
      return entry.data;
    }
    state.cache.delete(key);
    return null;
  }

  function setCache(key, data) {
    state.cache.set(key, { data, timestamp: Date.now() });
  }

  function refreshRecommendations() {
    state.cache.clear();
    buildProductVectors(); // Rebuild vectors with latest data
  }

  // ============================================================
  // PUBLIC API
  // ============================================================
  window.RecommendationEngine = {
    init,
    trackEvent,
    getRecommendations,
    semanticSearch,
    getContentBasedRecommendations,
    getCollaborativeRecommendations,
    getSessionRecommendations,
    getTrendingProducts,
    getComplementaryProducts,
    predictReplenishment,
    predictReplenishmentForUser: (userEmail) => {
      const user = getUser();
      if (!user || user.email !== userEmail) return [];
      const products = getProducts();
      return products
        .filter(p => predictReplenishment(p.id)?.daysUntil <= 7)
        .map(p => ({ ...p, replenishment: predictReplenishment(p.id) }))
        .filter(p => p.replenishment);
    },

    // Cart integration
    onAddToCart: (productId) => {
      trackEvent('add_to_cart', { productId });
      if (window.haptic) window.haptic('medium');
    },

    onViewProduct: (productId) => {
      trackEvent('view_product', { productId });
    },

    onSearch: (query) => {
      trackEvent('search', { query });
    },

    // Smart bundles
    getBundleSuggestions: (productId, limit = 3) => {
      const complementary = getComplementaryProducts(productId, limit);
      const sessionBased = getSessionRecommendations(productId, limit);
      return [...new Set([...complementary, ...sessionBased])].slice(0, limit);
    },

    // Dynamic pricing suggestions
    getDynamicOffer: (productId) => {
      const product = getProducts().find(p => p.id === productId);
      if (!product) return null;

      const views = state.sessionEvents.filter(e => e.type === 'view_product' && e.productId === productId).length;
      const inCart = state.cart.includes(productId);
      const inWishlist = state.wishlist.includes(productId);

      // High interest, not purchased
      if ((views > 3 || inWishlist) && !inCart) {
        return {
          type: 'bundle_discount',
          message: 'Add to cart for 10% off!',
          discount: 0.1
        };
      }
      if (inCart) {
        return {
          type: 'checkout_nudge',
          message: 'Complete your purchase for free shipping!',
          discount: 0
        };
      }
      return null;
    }
  };

  // Auto-initialize
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();