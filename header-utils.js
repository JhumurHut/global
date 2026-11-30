(function() {
  'use strict';
  // Use shared utilities - all functions available via window.*
  // Cart, user, product functions available via window.*

  const FAIRY_SYMBOL_URL = JHUMUR_CONFIG.brand.symbol;

  function renderHeaderAccountSystem() {
      const wrapper = document.getElementById('accountMenuWrapper');
      const loggedUser = JSON.parse(localStorage.getItem('jhumur_logged_user'));

      if (!wrapper) return;

      if (!loggedUser) {
          wrapper.innerHTML = `
              <a href="login.html" class="w-11 h-11 bg-gradient-to-tr from-pinkshade-800 to-pinkshade-950 p-0.5 rounded-full shadow-md hover:scale-105 transition flex items-center justify-center relative overflow-hidden">
                  <img src="${FAIRY_SYMBOL_URL}" class="w-full h-full object-cover rounded-full border border-white/20">
                  <span class="absolute top-full mt-2 left-1/2 -translate-x-1/2 bg-[#2B2B2B] text-white text-[11px] px-3 py-1 rounded-md opacity-0 group-hover/acc:opacity-100 transition duration-200 pointer-events-none whitespace-nowrap shadow-xl border border-white/10 z-50">
                      Account
                  </span>
              </a>
          `;
      } else {
          wrapper.innerHTML = `
              <button class="w-11 h-11 bg-gradient-to-tr from-pinkshade-800 to-pinkshade-950 p-0.5 rounded-full shadow-md hover:scale-105 transition flex items-center justify-center overflow-hidden">
                  <img src="${FAIRY_SYMBOL_URL}" class="w-full h-full object-cover rounded-full border border-white/20">
              </button>
              <div class="absolute right-0 top-full pt-2 w-64 opacity-0 pointer-events-none group-hover/acc:opacity-100 group-hover/acc:pointer-events-auto transition duration-200 z-50">
                  <div class="bg-white text-slate-900 rounded-2xl shadow-2xl border border-pinkshade-200 p-5 space-y-4 font-sans text-xs">
                      <div class="border-b border-pinkshade-100 pb-3 flex items-center gap-3">
                          <div class="w-10 h-10 rounded-full overflow-hidden flex-shrink-0 bg-gradient-to-tr from-pinkshade-800 to-pinkshade-950 p-0.5">
                              <img src="${FAIRY_SYMBOL_URL}" class="w-full h-full object-cover rounded-full border border-white/20">
                          </div>
                          <div class="overflow-hidden">
                              <h3 class="font-bold text-sm text-pinkshade-950 truncate">${loggedUser.name}!</h3>
                              <p class="text-[10px] text-slate-500 truncate">Fairy Member</p>
                          </div>
                      </div>
                      <div class="space-y-2.5 font-medium text-slate-700">
                          <a href="account.html?tab=profile" class="flex items-center gap-3 hover:text-pinkshade-800 transition"><i class="fa-regular fa-user text-sm w-4 text-pinkshade-700"></i> My Account</a>
                          <a href="account.html?tab=orders" class="flex items-center gap-3 hover:text-pinkshade-800 transition"><i class="fa-solid fa-rotate-left text-sm w-4 text-pinkshade-700"></i> Order History</a>
                          <a href="account.html?tab=profile" class="flex items-center gap-3 hover:text-pinkshade-800 transition"><i class="fa-solid fa-location-dot text-sm w-4 text-pinkshade-700"></i> Shipping Address</a>
                          <button onclick="logoutUser()" class="w-full flex items-center gap-3 text-rose-600 font-bold hover:underline pt-2 border-t border-pinkshade-100 text-left">
                              <i class="fa-solid fa-right-from-bracket text-sm w-4"></i> Sign Out
                          </button>
                      </div>
                  </div>
              </div>
          `;
      }
  }

  function logoutUser() {
      localStorage.removeItem('jhumur_logged_user');
      window.location.reload();
  }

  // Expose
  window.renderHeaderAccountSystem = renderHeaderAccountSystem;
  window.logoutUser = logoutUser;
})();
