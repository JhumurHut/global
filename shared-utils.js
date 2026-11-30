/**
 * JHUMUR HUT - SHARED UTILITIES
 * Single source of truth for common functions, constants, and state management
 * Eliminates code duplication across all 16 pages
 */
(function() {
  'use strict';

  // ============================================================
  // BRAND CONFIGURATION - Single Source of Truth
  // ============================================================
  window.JHUMUR_CONFIG = {
    // Brand Identity
    brand: {
      name: 'Jhumur Hut',
      tagline: 'Ladies Beauty & Skincare Paradise',
      logo: 'https://raw.githubusercontent.com/JhumurHut/global/refs/heads/main/Logo.png',
      symbol: 'https://raw.githubusercontent.com/JhumurHut/global/refs/heads/main/symbol.png',
      domain: 'https://jhumurhut.com'
    },

    // Colors (OKLCH for perceptual uniformity)
    colors: {
      pinkshade: {
        50: '#FFF5F8', 100: '#FFE8EF', 200: '#FFD1DC', 300: '#FAA0B5',
        400: '#F472B6', 500: '#E83E8C', 600: '#D61F69', 700: '#B81155',
        800: '#8E0D41', 900: '#68072E', 950: '#42031B'
      },
      champagne: {
        50: '#FDFBF7', 100: '#FAF5EB', 200: '#F3E8D0', 300: '#E9D4A8',
        400: '#DCC07A', 500: '#D0AC58', 600: '#B89245', 700: '#967538',
        800: '#765A30', 900: '#5E4828', 950: '#342715'
      },
      pearl: {
        50: '#FDFDFD', 100: '#FAFAFA', 200: '#F2F2F2', 300: '#E8E8E8',
        400: '#D4D4D4', 500: '#B8B8B8', 600: '#9C9C9C', 700: '#7E7E7E',
        800: '#666666', 900: '#525252', 950: '#2D2D2D'
      },
      rosegold: {
        50: '#FDF7F8', 100: '#FAEBED', 200: '#F2D1D8', 300: '#E6A8B4',
        400: '#D57A8E', 500: '#C4566E', 600: '#A84058', 700: '#863246',
        800: '#6B2B3A', 900: '#572531', 950: '#31141B'
      }
    },

    // Business Rules
    business: {
      freeShippingThreshold: 2500,
      deliveryFee: { dhaka: 60, outside: 120 },
      currency: 'BDT',
      currencySymbol: '৳',
      subscriptionDiscount: 0.15,
      loyaltyPointsPerTaka: 1
    },

    // Google Sheet Webhook
    webhook: {
      url: 'https://script.google.com/macros/s/AKfycbwJ3Wc4tubFk9l3RMX3MdwoWsyqXe_o793BJqbIe_jtKlTsej9m6Caas68ouJHbIF4-QA/exec'
    },

    // LocalStorage Keys - SINGLE SOURCE OF TRUTH
    storageKeys: {
      products: 'jhumur_products',
      cart: 'jhumur_cart',
      orders: 'jhumur_orders',
      users: 'jhumur_users_db',
      loggedUser: 'jhumur_logged_user',
      wishlist: 'jhumur_wishlist',
      loyalty: 'jhumur_loyalty',
      subscriptions: 'jhumur_subscriptions',
      wallet: 'jhumur_wallet',
      referralCode: 'jhumur_referral_code',
      skinProfile: 'jhumur_skin_profile',
      theme: 'jhumur_theme',
      browseHistory: 'jhumur_browse_history'
    },

    // Default Products - Used as fallback only
    defaultProducts: [
      // Skincare (10 products)
      { id: 1, name: "Joseon Relief Sun Rice", category: "Skincare", price: 1450, stock: 25, image: "https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=600&q=80", desc: "Lightweight organic sunscreen with rice extract.", rating: 4.9 },
      { id: 2, name: "COSRX Snail Mucin Essence", category: "Skincare", price: 1650, stock: 18, image: "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=600&q=80", desc: "96.3% Snail Secretion Filtrate essence.", rating: 4.8 },
      { id: 3, name: "Laneige Lip Mask", category: "Skincare", price: 1200, stock: 30, image: "https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=600&q=80", desc: "Overnight lip mask for smooth lips.", rating: 4.9 },
      { id: 4, name: "CeraVe Hydrating Cleanser", category: "Skincare", price: 1850, stock: 12, image: "https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=600&q=80", desc: "Gentle non-foaming hydrating face wash.", rating: 4.7 },
      { id: 5, name: "The Ordinary Niacinamide", category: "Skincare", price: 1100, stock: 20, image: "https://images.unsplash.com/photo-1608248597309-8d76d49495ef?auto=format&fit=crop&w=600&q=80", desc: "High-strength vitamin and mineral serum.", rating: 4.6 },
      { id: 6, name: "Klairs Supple Preparation Toner", category: "Skincare", price: 1550, stock: 22, image: "https://images.unsplash.com/photo-1556228579-0f40d7c714d3?auto=format&fit=crop&w=600&q=80", desc: "Hydrating facial toner for daily use.", rating: 4.8 },
      { id: 7, name: "Innisfree Green Tea Serum", category: "Skincare", price: 2100, stock: 15, image: "https://images.unsplash.com/photo-1596704017391-77fb066eba1f?auto=format&fit=crop&w=600&q=80", desc: "Green tea moisture-rich serum.", rating: 4.7 },
      { id: 8, name: "Benton Aloe Propolis Gel", category: "Skincare", price: 950, stock: 28, image: "https://images.unsplash.com/photo-1616683693504-3ea7e9ad6f38?auto=format&fit=crop&w=600&q=80", desc: "Soothing gel for sensitive skin.", rating: 4.5 },
      { id: 9, name: "Paula's Choice BHA Exfoliant", category: "Skincare", price: 3500, stock: 10, image: "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=600&q=80", desc: "2% BHA liquid exfoliant for pores.", rating: 4.9 },
      { id: 10, name: "Anua Heartleaf Toner", category: "Skincare", price: 1700, stock: 19, image: "https://images.unsplash.com/photo-1619451334792-150fd3d24258?auto=format&fit=crop&w=600&q=80", desc: "Calming toner for acne-prone skin.", rating: 4.8 },

      { id: 11, name: "Rom&nd Lip Tint", category: "Makeup", price: 950, stock: 15, image: "https://images.unsplash.com/photo-1631729371254-42c2892f0e6e?auto=format&fit=crop&w=600&q=80", desc: "Glossy lip tint that lasts all day.", rating: 4.8 },
      { id: 12, name: "Maybelline Sky High Mascara", category: "Makeup", price: 1350, stock: 14, image: "https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&w=600&q=80", desc: "Volumizing and lengthening mascara.", rating: 4.7 },
      { id: 13, name: "MAC Velvet Teddy Lipstick", category: "Makeup", price: 2400, stock: 10, image: "https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=600&q=80", desc: "Iconic deep beige nude lipstick.", rating: 4.9 },
      { id: 14, name: "Fenty Beauty Gloss Bomb", category: "Makeup", price: 2800, stock: 8, image: "https://images.unsplash.com/photo-1601332029330-9b486927d6d5?auto=format&fit=crop&w=600&q=80", desc: "Ultimate high-shine lip gloss.", rating: 4.8 },
      { id: 15, name: "NARS Orgasm Blush", category: "Makeup", price: 3200, stock: 6, image: "https://images.unsplash.com/photo-1596704017391-77fb066eba1f?auto=format&fit=crop&w=600&q=80", desc: "Peachy-pink blush with gold shimmer.", rating: 4.9 },
      { id: 16, name: "Charlotte Tilbury Foundation", category: "Makeup", price: 5500, stock: 5, image: "https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=600&q=80", desc: "Airbrush flawless longwear foundation.", rating: 4.8 },
      { id: 17, name: "Hourglass Ambient Palette", category: "Makeup", price: 6200, stock: 4, image: "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=600&q=80", desc: "Finishing powder for lit-from-within glow.", rating: 4.9 },
      { id: 18, name: "Benefit Hoola Bronzer", category: "Makeup", price: 3100, stock: 12, image: "https://images.unsplash.com/photo-1631729371254-42c2892f0e6e?auto=format&fit=crop&w=600&q=80", desc: "Matte bronzer for a sculpted look.", rating: 4.7 },
      { id: 19, name: "Urban Decay Setting Spray", category: "Makeup", price: 2900, stock: 15, image: "https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&w=600&q=80", desc: "Long-lasting makeup setting spray.", rating: 4.8 },
      { id: 20, name: "Dior Diorshow Mascara", category: "Makeup", price: 3800, stock: 7, image: "https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=600&q=80", desc: "Luxury volume for professional lashes.", rating: 4.9 },

      { id: 21, name: "K18 Leave-In Mask", category: "Haircare", price: 3200, stock: 8, image: "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80", desc: "4-minute molecular repair mask.", rating: 4.9 },
      { id: 22, name: "Olaplex No. 3 Perfector", category: "Haircare", price: 2900, stock: 15, image: "https://images.unsplash.com/photo-1585608208466-267923414995?auto=format&fit=crop&w=600&q=80", desc: "Hair repair treatment for bond building.", rating: 4.8 },
      { id: 23, name: "Moroccanoil Treatment", category: "Haircare", price: 2500, stock: 20, image: "https://images.unsplash.com/photo-1597354930198-d1f0590c528f?auto=format&fit=crop&w=600&q=80", desc: "Argan oil treatment for hair shine.", rating: 4.9 },
      { id: 24, name: "SheaMoisture Curl Smoothie", category: "Haircare", price: 1400, stock: 22, image: "https://images.unsplash.com/photo-1616683693504-3ea7e9ad6f38?auto=format&fit=crop&w=600&q=80", desc: "Coconut and Hibiscus curl enhancing smoothie.", rating: 4.7 },
      { id: 25, name: "Aveda Invati Shampoo", category: "Haircare", price: 3400, stock: 9, image: "https://images.unsplash.com/photo-1631729371254-42c2892f0e6e?auto=format&fit=crop&w=600&q=80", desc: "Advanced scalp revitalizing shampoo.", rating: 4.7 },
      { id: 26, name: "Briogeo Don't Despair Mask", category: "Haircare", price: 2600, stock: 14, image: "https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&w=600&q=80", desc: "Deep conditioning mask for hair.", rating: 4.8 },
      { id: 27, name: "Living Proof Dry Shampoo", category: "Haircare", price: 2200, stock: 18, image: "https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=600&q=80", desc: "Clean formula dry shampoo.", rating: 4.8 },
      { id: 28, name: "Davines Oi All-in-One Milk", category: "Haircare", price: 2800, stock: 12, image: "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=600&q=80", desc: "Multi-benefit leave-in hair treatment.", rating: 4.9 },
      { id: 29, name: "Ouai Detox Shampoo", category: "Haircare", price: 2400, stock: 16, image: "https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=600&q=80", desc: "Clarifying detox shampoo.", rating: 4.7 },
      { id: 30, name: "Gisou Honey Hair Oil", category: "Haircare", price: 4200, stock: 6, image: "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=600&q=80", desc: "Mirsalehi honey infused hair oil.", rating: 4.9 },

      { id: 31, name: "Sol de Janeiro Bum Bum", category: "Bodycare", price: 2800, stock: 11, image: "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=600&q=80", desc: "Fast-absorbing tightening body cream.", rating: 4.8 },
      { id: 32, name: "L'Occitane Shea Hand Cream", category: "Bodycare", price: 1600, stock: 25, image: "https://images.unsplash.com/photo-1631729371254-42c2892f0e6e?auto=format&fit=crop&w=600&q=80", desc: "Rich moisturizing hand cream.", rating: 4.9 },
      { id: 33, name: "Aesop Resurrection Hand Wash", category: "Bodycare", price: 2100, stock: 18, image: "https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&w=600&q=80", desc: "Gentle citrus-scented hand wash.", rating: 4.8 },
      { id: 34, name: "Dove Deep Moisture Wash", category: "Bodycare", price: 850, stock: 40, image: "https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=600&q=80", desc: "Ultra-moisturizing shower gel.", rating: 4.7 },
      { id: 35, name: "Tree Hut Shea Sugar Scrub", category: "Bodycare", price: 1200, stock: 22, image: "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80", desc: "Exfoliating shea sugar scrub.", rating: 4.9 },
      { id: 36, name: "CeraVe SA Smoothing Cream", category: "Bodycare", price: 2300, stock: 15, image: "https://images.unsplash.com/photo-1585608208466-267923414995?auto=format&fit=crop&w=600&q=80", desc: "Exfoliating cream for bumpy skin.", rating: 4.8 },
      { id: 37, name: "Necessaire Body Lotion", category: "Bodycare", price: 2900, stock: 12, image: "https://images.unsplash.com/photo-1597354930198-d1f0590c528f?auto=format&fit=crop&w=600&q=80", desc: "Fragrance-free fast-absorbing lotion.", rating: 4.8 },
      { id: 38, name: "Aveeno Daily Moisturizing", category: "Bodycare", price: 1500, stock: 20, image: "https://images.unsplash.com/photo-1616683693504-3ea7e9ad6f38?auto=format&fit=crop&w=600&q=80", desc: "Oat-based daily moisture lotion.", rating: 4.7 },
      { id: 39, name: "Biossance Squalane Cream", category: "Bodycare", price: 3200, stock: 8, image: "https://images.unsplash.com/photo-1631729371254-42c2892f0e6e?auto=format&fit=crop&w=600&q=80", desc: "Deep hydration body cream.", rating: 4.9 },
      { id: 40, name: "Bath & Body Works Lotion", category: "Bodycare", price: 1300, stock: 30, image: "https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&w=600&q=80", desc: "Aromatic fragrance body lotion.", rating: 4.6 },

      // Skincare (10 more products - IDs 41-50)
      { id: 41, name: "Drunk Elephant C-Firma Serum", category: "Skincare", price: 4200, stock: 12, image: "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=600&q=80", desc: "Vitamin C day serum for brightening.", rating: 4.8 },
      { id: 42, name: "Tatcha Water Cream", category: "Skincare", price: 5800, stock: 8, image: "https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=600&q=80", desc: "Oil-free moisturizer with Japanese nutrients.", rating: 4.9 },
      { id: 43, name: "Sunday Riley Good Genes", category: "Skincare", price: 6500, stock: 6, image: "https://images.unsplash.com/photo-1608248597309-8d76d49495ef?auto=format&fit=crop&w=600&q=80", desc: "Lactic acid treatment for radiant skin.", rating: 4.8 },
      { id: 44, name: "La Roche-Posay Cicaplast", category: "Skincare", price: 1800, stock: 25, image: "https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=600&q=80", desc: "Soothing repair balm for damaged skin.", rating: 4.9 },
      { id: 45, name: "SkinCeuticals CE Ferulic", category: "Skincare", price: 9800, stock: 4, image: "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=600&q=80", desc: "Antioxidant combination serum.", rating: 4.9 },
      { id: 46, name: "Vanicream Gentle Cleanser", category: "Skincare", price: 950, stock: 30, image: "https://images.unsplash.com/photo-1556228579-0f40d7c714d3?auto=format&fit=crop&w=600&q=80", desc: "Free & clear gentle facial cleanser.", rating: 4.7 },
      { id: 47, name: "Eucerin Hyaluron Filler", category: "Skincare", price: 2200, stock: 18, image: "https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=600&q=80", desc: "Anti-age day cream with hyaluronic acid.", rating: 4.6 },
      { id: 48, name: "Glow Recipe Watermelon Toner", category: "Skincare", price: 2600, stock: 15, image: "https://images.unsplash.com/photo-1619451334792-150fd3d24258?auto=format&fit=crop&w=600&q=80", desc: "PHA+BHA pore-tightening toner.", rating: 4.8 },
      { id: 49, name: "Versed Dew Point Moisturizer", category: "Skincare", price: 1900, stock: 22, image: "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=600&q=80", desc: "Gel-cream with sodium hyaluronate.", rating: 4.7 },
      { id: 50, name: "Hero Cosmetics Rescue Balm", category: "Skincare", price: 1400, stock: 28, image: "https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&w=600&q=80", desc: "Post-blemish recovery cream.", rating: 4.8 },

      // Makeup (10 more products - IDs 51-60)
      { id: 51, name: "Rare Beauty Liquid Blush", category: "Makeup", price: 2800, stock: 14, image: "https://images.unsplash.com/photo-1596704017391-77fb066eba1f?auto=format&fit=crop&w=600&q=80", desc: "Soft pinch liquid blush.", rating: 4.9 },
      { id: 52, name: "Glossier Boy Brow", category: "Makeup", price: 1600, stock: 20, image: "https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&w=600&q=80", desc: "Creamy brow pomade for natural brows.", rating: 4.8 },
      { id: 53, name: "Pat McGrath MatteTrance", category: "Makeup", price: 4200, stock: 8, image: "https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=600&q=80", desc: "Luxury matte lipstick with intense color.", rating: 4.9 },
      { id: 54, name: "Westman Atelier Foundation", category: "Makeup", price: 7200, stock: 6, image: "https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=600&q=80", desc: "Clean luxury vital skin foundation.", rating: 4.8 },
      { id: 55, name: "Lisa Eldridge Velvet Lip", category: "Makeup", price: 3400, stock: 10, image: "https://images.unsplash.com/photo-1631729371254-42c2892f0e6e?auto=format&fit=crop&w=600&q=80", desc: "True velvet lipstick formula.", rating: 4.9 },
      { id: 56, name: "Kosas Revealer Concealer", category: "Makeup", price: 2900, stock: 12, image: "https://images.unsplash.com/photo-1596704017391-77fb066eba1f?auto=format&fit=crop&w=600&q=80", desc: "Clean concealer with skincare benefits.", rating: 4.8 },
      { id: 57, name: "Merit Signature Lip", category: "Makeup", price: 2600, stock: 15, image: "https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=600&q=80", desc: "Sheer lipstick with plant oils.", rating: 4.7 },
      { id: 58, name: "Ilia Super Serum Skin Tint", category: "Makeup", price: 4800, stock: 9, image: "https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=600&q=80", desc: "Clean tinted serum with SPF 40.", rating: 4.8 },
      { id: 59, name: "Tower 28 ShineOn Lip Jelly", category: "Makeup", price: 1800, stock: 22, image: "https://images.unsplash.com/photo-1601332029330-9b486927d6d5?auto=format&fit=crop&w=600&q=80", desc: "Non-sticky high-shine lip jelly.", rating: 4.7 },
      { id: 60, name: "Saie Glowy Super Gel", category: "Makeup", price: 2200, stock: 18, image: "https://images.unsplash.com/photo-1596704017391-77fb066eba1f?auto=format&fit=crop&w=600&q=80", desc: "Dewy highlight gel for face & body.", rating: 4.8 },

      // Haircare (10 more products - IDs 61-70)
      { id: 61, name: "Kerastase Elixir Ultime Oil", category: "Haircare", price: 4500, stock: 10, image: "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=600&q=80", desc: "Sublimating hair oil for all types.", rating: 4.9 },
      { id: 62, name: "Bumble & Bumble Hairdresser's Oil", category: "Haircare", price: 3200, stock: 12, image: "https://images.unsplash.com/photo-1597354930198-d1f0590c528f?auto=format&fit=crop&w=600&q=80", desc: "Invisible oil heat/UV primer.", rating: 4.8 },
      { id: 63, name: "Virtue Recovery Shampoo", category: "Haircare", price: 3800, stock: 14, image: "https://images.unsplash.com/photo-1631729371254-42c2892f0e6e?auto=format&fit=crop&w=600&q=80", desc: "Alpha keratin 60ku repair shampoo.", rating: 4.8 },
      { id: 64, name: "Pattern Beauty Leave-In", category: "Haircare", price: 2400, stock: 16, image: "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80", desc: "Intensive moisture for curly hair.", rating: 4.9 },
      { id: 65, name: "Amika Soulfood Mask", category: "Haircare", price: 2200, stock: 20, image: "https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&w=600&q=80", desc: "Nourishing hair mask with jojoba.", rating: 4.7 },
      { id: 66, name: "R+Co Television Curl Cream", category: "Haircare", price: 2900, stock: 15, image: "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=600&q=80", desc: "Perfecting cream for defined curls.", rating: 4.8 },
      { id: 67, name: "Olaplex No. 4 Bond Maintenance", category: "Haircare", price: 2600, stock: 18, image: "https://images.unsplash.com/photo-1585608208466-267923414995?auto=format&fit=crop&w=600&q=80", desc: "Bond-building shampoo.", rating: 4.9 },
      { id: 68, name: "K18 Peptide Prep pH Shampoo", category: "Haircare", price: 3200, stock: 12, image: "https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=600&q=80", desc: "Color-safe clarifying shampoo.", rating: 4.8 },
      { id: 69, name: "Mielle Rosemary Mint Oil", category: "Haircare", price: 1500, stock: 25, image: "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=600&q=80", desc: "Scalp & hair strengthening oil.", rating: 4.7 },
      { id: 70, name: "Briogeo Scalp Revival", category: "Haircare", price: 2800, stock: 14, image: "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80", desc: "Charcoal + coconut scalp treatment.", rating: 4.8 },

      // Bodycare (10 more products - IDs 71-80)
      { id: 71, name: "Osea Undaria Algae Oil", category: "Bodycare", price: 3800, stock: 10, image: "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=600&q=80", desc: "Seaweed-infused body oil.", rating: 4.9 },
      { id: 72, name: "Augustinus Bader Body Cream", category: "Bodycare", price: 12500, stock: 4, image: "https://images.unsplash.com/photo-1631729371254-42c2892f0e6e?auto=format&fit=crop&w=600&q=80", desc: "TFC8-powered body treatment.", rating: 4.9 },
      { id: 73, name: "Nécessaire Body Serum", category: "Bodycare", price: 3200, stock: 12, image: "https://images.unsplash.com/photo-1597354930198-d1f0590c528f?auto=format&fit=crop&w=600&q=80", desc: "Niacinamide body treatment.", rating: 4.8 },
      { id: 74, name: "Sol de Janeiro Delicia Drench", category: "Bodycare", price: 3200, stock: 15, image: "https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&w=600&q=80", desc: "Velvet body cream with prebiotics.", rating: 4.8 },
      { id: 75, name: "Soft Services Buffing Bar", category: "Bodycare", price: 1800, stock: 20, image: "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80", desc: "Glycolic acid exfoliating bar.", rating: 4.7 },
      { id: 76, name: "Megababe Thigh Rescue", category: "Bodycare", price: 1400, stock: 28, image: "https://images.unsplash.com/photo-1585608208466-267923414995?auto=format&fit=crop&w=600&q=80", desc: "Anti-chafing stick with aloe.", rating: 4.8 },
      { id: 77, name: "Touchland Hand Sanitizer", category: "Bodycare", price: 950, stock: 35, image: "https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&w=600&q=80", desc: "Award-winning hydrating mist.", rating: 4.9 },
      { id: 78, name: "Fur Oil", category: "Bodycare", price: 3600, stock: 12, image: "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=600&q=80", desc: "Signature pubic hair & skin oil.", rating: 4.8 },
      { id: 79, name: "Topicals Like Butter", category: "Bodycare", price: 2800, stock: 16, image: "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=600&q=80", desc: "Thick ceramide body cream.", rating: 4.7 },
      { id: 80, name: "Kopari Coconut Melt", category: "Bodycare", price: 1800, stock: 22, image: "https://images.unsplash.com/photo-1597354930198-d1f0590c528f?auto=format&fit=crop&w=600&q=80", desc: "100% organic coconut oil.", rating: 4.8 }
    ]
  };

  // ============================================================
  // PRODUCT DATA ACCESS - Single Source of Truth
  // ============================================================
  // Reads products from localStorage with fallback to defaultProducts
  function getProducts() {
    const storageKey = window.JHUMUR_CONFIG?.storageKeys?.products || 'jhumur_products';
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Failed to parse products from localStorage:', e);
    }
    // Fallback to default products
    return window.JHUMUR_CONFIG?.defaultProducts || [];
  }

  // Expose getProducts globally
  window.getProducts = getProducts;

  // Save products to localStorage
  function saveProducts(products) {
    const storageKey = window.JHUMUR_CONFIG?.storageKeys?.products || 'jhumur_products';
    try {
      localStorage.setItem(storageKey, JSON.stringify(products));
      return true;
    } catch (e) {
      console.error('Failed to save products to localStorage:', e);
      return false;
    }
  }

  // Expose saveProducts globally
  window.saveProducts = saveProducts;
})();
