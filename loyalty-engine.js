/**
 * JHUMUR HUT - LOYALTY ENGINE (Glow Circle)
 * Gamified loyalty program with streaks, challenges, referral tree, VIP tiers
 */
(function() {
  'use strict';

  // ============================================================
  // CONFIGURATION
  // ============================================================
  const CONFIG = {
    // Tier thresholds (points)
    tiers: {
      bronze: { min: 0, max: 999, name: 'Bronze', color: '#CD7F32', perks: ['5% off all orders', 'Birthday gift', 'Early access to sales'] },
      silver: { min: 1000, max: 4999, name: 'Silver', color: '#C0C0C0', perks: ['10% off all orders', 'Free express shipping', 'Birthday gift (৳500)', 'Exclusive samples'] },
      gold: { min: 5000, max: 14999, name: 'Gold', color: '#FFD700', perks: ['15% off all orders', 'Free express shipping on all orders', 'Birthday gift (৳1000)', 'Priority support', 'Exclusive products access'] },
      platinum: { min: 15000, max: 49999, name: 'Platinum', color: '#E5E4E2', perks: ['20% off all orders', 'Free express shipping + priority', 'Birthday gift (৳2000)', 'Dedicated beauty consultant', 'Early access to new launches', 'Free gift wrapping'] },
      diamond: { min: 50000, max: Infinity, name: 'Diamond', color: '#B9F2FF', perks: ['25% off all orders', 'Free same-day delivery (Dhaka)', 'Birthday gift (৳5000)', 'Personal beauty advisor', 'VIP event invites', 'Lifetime free shipping', 'Custom product requests'] }
    },

    // Point earning rules
    earning: {
      perTaka: 1,           // 1 point per ৳1 spent
      review: 50,           // 50 points per review
      photoReview: 100,     // 100 points for photo review
      referral: 1000,       // 1000 points per successful referral
      socialShare: 25,      // 25 points per social share
      profileComplete: 200, // 200 points for completing profile
      quizComplete: 500,    // 500 points for skin quiz
      dailyLogin: 10,       // 10 points daily login
      weeklyReview: 100,    // 100 points weekly review
      monthlyRoutine: 500   // 500 points monthly routine completion
    },

    // Streaks
    streaks: {
      dailyLogin: { name: 'Daily Glow', reward: 10, maxBonus: 100 },
      weeklyReview: { name: 'Weekly Glow-Up', reward: 100 },
      monthlyRoutine: { name: 'Monthly Radiance', reward: 500 }
    },

    // Challenges
    challenges: [
      {
        id: 'try_3_serums',
        name: 'Serum Explorer',
        description: 'Try 3 different serums this month',
        target: 3,
        type: 'product_category',
        category: 'Skincare',
        subType: 'Serum',
        reward: { points: 500, badge: 'Serum Explorer' },
        expires: 'monthly'
      },
      {
        id: 'share_glow',
        name: 'Glow Sharer',
        description: 'Share your routine on social media',
        target: 1,
        type: 'social_share',
        reward: { points: 200, badge: 'Glow Ambassador' },
        expires: 'weekly'
      },
      {
        id: 'complete_routine',
        name: 'Routine Master',
        description: 'Complete your 4-step routine for 7 consecutive days',
        target: 7,
        type: 'streak',
        subType: 'routine_completion',
        reward: { points: 1000, badge: 'Routine Master' },
        expires: 'monthly'
      },
      {
        id: 'refer_friend',
        name: 'Friend Referral',
        description: 'Refer a friend who makes a purchase',
        target: 1,
        type: 'referral',
        reward: { points: 1000, bonus: 500 },
        expires: 'never'
      },
      {
        id: 'try_makeup',
        name: 'Makeup Maven',
        description: 'Try 2 new makeup products',
        target: 2,
        type: 'product_category',
        category: 'Makeup',
        reward: { points: 300, badge: 'Makeup Maven' },
        expires: 'monthly'
      }
    ],

    // Referral program
    referral: {
      referrerReward: { points: 1000, credit: 500 },
      refereeDiscount: 300,
      maxReferrals: 50
    },

    // Subscription perks
    subscription: {
      discount: 0.15,           // 15% off
      freeShipping: true,
      exclusiveSamples: true,
      priorityStock: true,
      flexibleFrequency: [30, 45, 60, 90], // days
      pauseAnytime: true,
      skipAnytime: true,
      swapAnytime: true
    }
  };

  // ============================================================
  // STATE
  // ============================================================
  const state = {
    user: null,
    points: 0,
    tier: 'bronze',
    streak: {
      current: 0,
      longest: 0,
      lastLogin: null,
      type: 'dailyLogin'
    },
    challenges: [],
    referrals: [],
    subscriptions: [],
    badges: [],
    history: [],
    initialized: false
  };

  // ============================================================
  // INITIALIZATION
  // ============================================================
  function init() {
    if (state.initialized) return;

    const user = getUser();
    if (!user) return;

    state.user = user;

    // Load from localStorage
    const loyaltyData = localStorage.getItem('jhumur_loyalty');
    if (loyaltyData) {
      const parsed = JSON.parse(loyaltyData);
      Object.assign(state, { ...state, ...parsed });
    }

    // Initialize defaults if new
    if (!state.tier) state.tier = 'bronze';
    if (!state.points) state.points = 0;
    if (!state.streak) state.streak = { current: 0, longest: 0, lastLogin: null, type: 'dailyLogin' };
    if (!state.challenges) state.challenges = [];
    if (!state.referrals) state.referrals = [];
    if (!state.subscriptions) state.subscriptions = [];
    if (!state.badges) state.badges = [];
    if (!state.history) state.history = [];

    // Initialize challenges
    initializeChallenges();

    // Check daily login streak
    checkDailyLogin();

    // Update tier based on points
    updateTier();

    state.initialized = true;
    save();
    console.log('[LoyaltyEngine] Initialized:', { tier: state.tier, points: state.points });
  }

  function getUser() {
    return JSON.parse(localStorage.getItem('jhumur_logged_user'));
  }

  function getOrders() {
    return JSON.parse(localStorage.getItem('jhumur_orders') || '[]');
  }

  function save() {
    localStorage.setItem('jhumur_loyalty', JSON.stringify({
      points: state.points,
      tier: state.tier,
      streak: state.streak,
      challenges: state.challenges,
      referrals: state.referrals,
      subscriptions: state.subscriptions,
      badges: state.badges,
      history: state.history.slice(-100) // Keep last 100 entries
    }));
  }

  // ============================================================
  // TIER MANAGEMENT
  // ============================================================
  function updateTier() {
    const oldTier = state.tier;
    const tiers = Object.keys(CONFIG.tiers);

    for (let i = tiers.length - 1; i >= 0; i--) {
      const tierKey = tiers[i];
      if (state.points >= CONFIG.tiers[tierKey].min) {
        state.tier = tierKey;
        break;
      }
    }

    if (oldTier !== state.tier) {
      addHistory('tier_upgrade', { from: oldTier, to: state.tier });
      if (window.haptic) window.haptic('success');

      // Notify user
      setTimeout(() => {
        alert(`🎉 Congratulations! You've reached ${getTierName(state.tier)} tier! Enjoy your new perks.`);
      }, 100);
    }
  }

  function getTierName(tierKey) {
    return CONFIG.tiers[tierKey]?.name || tierKey;
  }

  function getTierInfo(tierKey = state.tier) {
    return CONFIG.tiers[tierKey] || CONFIG.tiers.bronze;
  }

  function getProgressToNextTier() {
    const tiers = Object.keys(CONFIG.tiers);
    const currentIndex = tiers.indexOf(state.tier);

    if (currentIndex === tiers.length - 1) {
      return { current: state.points, needed: state.points, percent: 100, nextTier: null };
    }

    const nextTier = tiers[currentIndex + 1];
    const nextTierMin = CONFIG.tiers[nextTier].min;
    const currentTierMin = CONFIG.tiers[state.tier].min;
    const needed = nextTierMin - state.points;
    const progress = ((state.points - currentTierMin) / (nextTierMin - currentTierMin)) * 100;

    return {
      current: state.points,
      needed: Math.max(0, needed),
      percent: Math.min(100, Math.max(0, progress)),
      nextTier: getTierName(nextTier)
    };
  }

  // ============================================================
  // POINTS & EARNING
  // ============================================================
  function addPoints(amount, reason, metadata = {}) {
    if (amount <= 0) return;

    state.points += amount;
    addHistory('points_earned', { amount, reason, ...metadata });
    updateTier();
    save();

    // Check for streak bonuses
    checkStreakBonus(reason);

    return state.points;
  }

  function spendPoints(amount, reason) {
    if (state.points < amount) return false;

    state.points -= amount;
    addHistory('points_spent', { amount, reason });
    updateTier();
    save();
    return true;
  }

  // Earning methods
  function onPurchase(orderTotal, orderId) {
    const points = Math.floor(orderTotal * CONFIG.earning.perTaka);
    addPoints(points, 'purchase', { orderId, orderTotal });
    checkChallenges({ type: 'purchase', orderTotal, orderId });
  }

  function onReview(productId, hasPhoto = false) {
    const points = hasPhoto ? CONFIG.earning.photoReview : CONFIG.earning.review;
    addPoints(points, hasPhoto ? 'photo_review' : 'review', { productId });
    checkChallenges({ type: 'review', productId });
  }

  function onSocialShare(platform) {
    addPoints(CONFIG.earning.socialShare, 'social_share', { platform });
    checkChallenges({ type: 'social_share', platform });
  }

  function onProfileComplete() {
    addPoints(CONFIG.earning.profileComplete, 'profile_complete');
  }

  function onQuizComplete() {
    addPoints(CONFIG.earning.quizComplete, 'quiz_complete');
    checkChallenges({ type: 'quiz_complete' });
  }

  function onDailyLogin() {
    const today = new Date().toDateString();
    const lastLogin = state.streak.lastLogin ? new Date(state.streak.lastLogin).toDateString() : null;

    if (lastLogin !== today) {
      const yesterday = new Date(Date.now() - 86400000).toDateString();

      if (lastLogin === yesterday) {
        // Continue streak
        state.streak.current += 1;
      } else if (lastLogin !== today) {
        // Reset streak
        state.streak.current = 1;
      }

      state.streak.lastLogin = new Date().toISOString();
      state.streak.longest = Math.max(state.streak.longest, state.streak.current);

      addPoints(CONFIG.earning.dailyLogin, 'daily_login');
      addHistory('daily_login', { streak: state.streak.current });

      // Check for streak milestones
      if (state.streak.current % 7 === 0) {
        addPoints(100, 'weekly_streak_bonus');
        addHistory('streak_milestone', { days: state.streak.current });
      }
      if (state.streak.current % 30 === 0) {
        addPoints(500, 'monthly_streak_bonus');
        addHistory('streak_milestone', { days: state.streak.current });
      }

      checkChallenges({ type: 'daily_login' });
      save();
    }
  }

  function checkDailyLogin() {
    const today = new Date().toDateString();
    const lastLogin = state.streak.lastLogin ? new Date(state.streak.lastLogin).toDateString() : null;

    if (lastLogin !== today) {
      onDailyLogin();
    }
  }

  // ============================================================
  // CHALLENGES
  // ============================================================
  function initializeChallenges() {
    if (state.challenges.length === 0) {
      state.challenges = CONFIG.challenges.map(c => ({
        ...c,
        progress: 0,
        completed: false,
        startedAt: Date.now(),
        expiresAt: getChallengeExpiry(c.expires)
      }));
    } else {
      // Update existing challenges with latest config
      CONFIG.challenges.forEach(configChallenge => {
        const existing = state.challenges.find(c => c.id === configChallenge.id);
        if (!existing) {
          state.challenges.push({
            ...configChallenge,
            progress: 0,
            completed: false,
            startedAt: Date.now(),
            expiresAt: getChallengeExpiry(configChallenge.expires)
          });
        }
      });
    }
  }

  function getChallengeExpiry(expires) {
    const now = Date.now();
    switch (expires) {
      case 'weekly': return now + 7 * 86400000;
      case 'monthly': return now + 30 * 86400000;
      case 'never': return Infinity;
      default: return now + 30 * 86400000;
    }
  }

  function checkChallenges(event) {
    state.challenges.forEach(challenge => {
      if (challenge.completed) return;
      if (Date.now() > challenge.expiresAt) return;

      let shouldUpdate = false;

      switch (challenge.type) {
        case 'product_category':
          if (event.type === 'purchase' && event.items) {
            event.items.forEach(item => {
              // Would need product lookup for category/subType
              // Simplified for now
              if (item.category === challenge.category) {
                challenge.progress = Math.min(challenge.progress + 1, challenge.target);
                shouldUpdate = true;
              }
            });
          }
          break;
        case 'social_share':
          if (event.type === 'social_share') {
            challenge.progress = Math.min(challenge.progress + 1, challenge.target);
            shouldUpdate = true;
          }
          break;
        case 'streak':
          if (event.type === 'daily_login' || event.type === 'routine_completion') {
            challenge.progress = Math.min(challenge.progress + 1, challenge.target);
            shouldUpdate = true;
          }
          break;
        case 'referral':
          if (event.type === 'referral_complete') {
            challenge.progress = Math.min(challenge.progress + 1, challenge.target);
            shouldUpdate = true;
          }
          break;
        case 'quiz_complete':
          if (event.type === 'quiz_complete') {
            challenge.progress = challenge.target;
            shouldUpdate = true;
          }
          break;
      }

      if (shouldUpdate && challenge.progress >= challenge.target && !challenge.completed) {
        completeChallenge(challenge);
      }
    });
  }

  function completeChallenge(challenge) {
    challenge.completed = true;
    challenge.completedAt = Date.now();

    // Award rewards
    if (challenge.reward?.points) {
      addPoints(challenge.reward.points, `challenge_${challenge.id}`, { challengeId: challenge.id });
    }
    if (challenge.reward?.badge) {
      earnBadge(challenge.reward.badge);
    }

    addHistory('challenge_complete', { challengeId: challenge.id, reward: challenge.reward });
    save();

    // Notify
    setTimeout(() => {
      alert(`🏆 Challenge Complete: ${challenge.name}! You earned ${challenge.reward?.points || 0} points!`);
    }, 100);
  }

  function getActiveChallenges() {
    return state.challenges.filter(c => !c.completed && Date.now() < c.expiresAt);
  }

  function getCompletedChallenges() {
    return state.challenges.filter(c => c.completed);
  }

  // ============================================================
  // BADGES
  // ============================================================
  function earnBadge(badgeId) {
    if (state.badges.includes(badgeId)) return;

    state.badges.push(badgeId);
    addHistory('badge_earned', { badgeId });
    save();

    setTimeout(() => {
      alert(`🏅 New Badge Earned: ${badgeId}!`);
    }, 100);
  }

  function getBadges() {
    return state.badges;
  }

  // ============================================================
  // REFERRAL SYSTEM
  // ============================================================
  function generateReferralCode() {
    const user = getUser();
    if (!user) return null;

    const prefix = 'JHUMUR';
    const namePart = (user.name || 'USR').substring(0, 3).toUpperCase();
    const randomPart = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `${prefix}-${namePart}${randomPart}`;
  }

  function getReferralCode() {
    let code = localStorage.getItem('jhumur_referral_code');
    if (!code) {
      code = generateReferralCode();
      localStorage.setItem('jhumur_referral_code', code);
    }
    return code;
  }

  function onReferralComplete(refereeEmail) {
    const user = getUser();
    if (!user) return;

    const referral = {
      referee: refereeEmail,
      referrer: user.email,
      date: Date.now(),
      rewarded: false
    };

    state.referrals.push(referral);

    // Award referrer
    addPoints(CONFIG.referral.referrerReward.points, 'referral', { referee: refereeEmail });
    addHistory('referral', { referee: refereeEmail, points: CONFIG.referral.referrerReward.points });

    // Add credit
    const credit = CONFIG.referral.referrerReward.credit;
    const wallet = JSON.parse(localStorage.getItem('jhumur_wallet') || '{"balance": 0}');
    wallet.balance += credit;
    localStorage.setItem('jhumur_wallet', JSON.stringify(wallet));

    // Complete referral challenge
    state.challenges.forEach(c => {
      if (c.type === 'referral' && !c.completed) {
        c.progress = Math.min(c.progress + 1, c.target);
        if (c.progress >= c.target) completeChallenge(c);
      }
    });

    save();
  }

  function getReferralStats() {
    return {
      total: state.referrals.length,
      successful: state.referrals.filter(r => r.rewarded).length,
      pending: state.referrals.filter(r => !r.rewarded).length,
      totalEarned: state.referrals.filter(r => r.rewarded).length * CONFIG.referral.referrerReward.points
    };
  }

  // ============================================================
  // SUBSCRIPTIONS
  // ============================================================
  function createSubscription(productId, frequencyDays = 30) {
    const user = getUser();
    if (!user) return null;

    const subscription = {
      id: 'sub_' + Date.now(),
      productId,
      frequencyDays,
      status: 'active',
      createdAt: Date.now(),
      nextDelivery: Date.now() + frequencyDays * 86400000,
      paused: false,
      skipNext: false,
      totalDeliveries: 0
    };

    state.subscriptions.push(subscription);
    save();
    return subscription;
  }

  function pauseSubscription(subId) {
    const sub = state.subscriptions.find(s => s.id === subId);
    if (sub) {
      sub.paused = !sub.paused;
      save();
    }
  }

  function skipNextDelivery(subId) {
    const sub = state.subscriptions.find(s => s.id === subId);
    if (sub) {
      sub.skipNext = true;
      save();
    }
  }

  function swapSubscriptionProduct(subId, newProductId) {
    const sub = state.subscriptions.find(s => s.id === subId);
    if (sub) {
      sub.productId = newProductId;
      save();
    }
  }

  function changeFrequency(subId, newFrequencyDays) {
    const sub = state.subscriptions.find(s => s.id === subId);
    if (sub && CONFIG.subscription.flexibleFrequency.includes(newFrequencyDays)) {
      sub.frequencyDays = newFrequencyDays;
      sub.nextDelivery = Date.now() + newFrequencyDays * 86400000;
      save();
    }
  }

  function cancelSubscription(subId) {
    state.subscriptions = state.subscriptions.filter(s => s.id !== subId);
    save();
  }

  function getActiveSubscriptions() {
    return state.subscriptions.filter(s => s.status === 'active');
  }

  // ============================================================
  // HISTORY
  // ============================================================
  function addHistory(type, data) {
    state.history.unshift({
      type,
      data,
      timestamp: Date.now()
    });
    // Keep last 100
    if (state.history.length > 100) state.history.pop();
  }

  function getHistory(limit = 20) {
    return state.history.slice(0, limit);
  }

  // ============================================================
  // WALLET / CREDIT
  // ============================================================
  function getWalletBalance() {
    const wallet = JSON.parse(localStorage.getItem('jhumur_wallet') || '{"balance": 0}');
    return wallet.balance;
  }

  function useWalletCredit(amount) {
    const wallet = JSON.parse(localStorage.getItem('jhumur_wallet') || '{"balance": 0}');
    if (wallet.balance >= amount) {
      wallet.balance -= amount;
      localStorage.setItem('jhumur_wallet', JSON.stringify(wallet));
      return true;
    }
    return false;
  }

  // ============================================================
  // DASHBOARD DATA
  // ============================================================
  function getDashboardData() {
    return {
      points: state.points,
      tier: getTierInfo(),
      progress: getProgressToNextTier(),
      streak: state.streak,
      activeChallenges: getActiveChallenges().length,
      completedChallenges: getCompletedChallenges().length,
      badges: state.badges.length,
      referrals: getReferralStats(),
      subscriptions: getActiveSubscriptions().length,
      walletBalance: getWalletBalance(),
      recentHistory: getHistory(10)
    };
  }

  // ============================================================
  // STREAK BONUS
  // ============================================================
  function checkStreakBonus(reason) {
    if (reason === 'daily_login') {
      if (state.streak.current % 7 === 0) {
        addPoints(100, 'weekly_streak_bonus');
      }
      if (state.streak.current % 30 === 0) {
        addPoints(500, 'monthly_streak_bonus');
      }
    }
  }

  // ============================================================
  // INITIALIZATION
  // ============================================================
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // ============================================================
  // PUBLIC API
  // ============================================================
  window.LoyaltyEngine = {
    init,
    addPoints,
    spendPoints,
    onPurchase,
    onReview,
    onSocialShare,
    onProfileComplete,
    onQuizComplete,
    onDailyLogin,
    onReferralComplete,
    getDashboardData,
    getTierInfo,
    getProgressToNextTier,
    getActiveChallenges,
    getCompletedChallenges,
    getBadges,
    earnBadge,
    getReferralCode,
    onReferralComplete,
    getReferralStats,
    createSubscription,
    pauseSubscription,
    skipNextDelivery,
    swapSubscriptionProduct,
    changeFrequency,
    cancelSubscription,
    getActiveSubscriptions,
    getWalletBalance,
    useWalletCredit,
    getHistory,
    getDashboardData,
    CONFIG: () => ({ ...CONFIG })
  };
})();