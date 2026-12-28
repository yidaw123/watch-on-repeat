class AuthMixin {
  validatePassword(password) {
    if (password.length < 6 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
      this.showToast("Password must be at least 6 characters and contain both letters and numbers.", "alert-circle");
      return false;
    }
    return true;
  }

  openLoginModal() {
    this.elements.loginModal.classList.remove('hidden');
    this.elements.authOptions.classList.remove('hidden');
    this.elements.authLoading.classList.add('hidden');
    this.switchAuthView('welcome');
    
    // Try to render the Google button when modal opens
    this.renderGoogleButton();
  }

  renderGoogleButton() {
    if (!window.google || !window.google.accounts || !window.google.accounts.id) {
      // If script hasn't loaded yet, try again in 500ms
      setTimeout(() => this.renderGoogleButton(), 500);
      return;
    }
    
    // Initialize Google Identity Services
    google.accounts.id.initialize({
      client_id: "534274847026-mpjji7pf95nhdbn7o1963qjs2r3v6h26.apps.googleusercontent.com",
      callback: this.handleGoogleCredentialResponse.bind(this)
    });

    const btnContainer = document.getElementById('google-btn-container');
    if (btnContainer) {
      google.accounts.id.renderButton(
        btnContainer,
        { theme: "filled_black", size: "large", width: 320, text: "continue_with", shape: "rectangular" }
      );
    }
  }

  async handleGoogleCredentialResponse(response) {
    if (!supabaseClient) {
      this.showToast("Supabase not initialized", "alert-circle");
      return;
    }
    
    this.elements.authOptions.classList.add('hidden');
    this.elements.authLoading.classList.remove('hidden');
    this.elements.authLoadingText.textContent = `Signing in securely...`;

    const { data, error } = await supabaseClient.auth.signInWithIdToken({
      provider: 'google',
      token: response.credential
    });

    if (error) {
      this.showToast(error.message, "alert-circle");
      this.elements.authOptions.classList.remove('hidden');
      this.elements.authLoading.classList.add('hidden');
    } else {
      this.closeLoginModal();
    }
  }

  togglePasswordVisibility(inputId) {
    const input = document.getElementById(inputId);
    if (!input) return;
    
    const wrapper = input.parentElement;
    const isPassword = input.type === 'password';
    
    // Toggle input type
    input.type = isPassword ? 'text' : 'password';
    
    // Replace the Lucide icon safely
    const oldIcon = wrapper.querySelector('.password-toggle-icon');
    if (oldIcon) {
      const newIcon = document.createElement('i');
      newIcon.setAttribute('data-lucide', isPassword ? 'eye-off' : 'eye');
      newIcon.className = 'password-toggle-icon';
      newIcon.setAttribute('onclick', `app.togglePasswordVisibility('${inputId}')`);
      wrapper.replaceChild(newIcon, oldIcon);
      if (window.lucide) {
        lucide.createIcons();
      }
    }
  }

  switchAuthView(viewName) {
    // Hide all views
    document.getElementById('auth-welcome-view').classList.add('hidden');
    document.getElementById('auth-login-view').classList.add('hidden');
    document.getElementById('auth-signup-view').classList.add('hidden');
    document.getElementById('auth-reset-view').classList.add('hidden');

    // Show the target view
    const target = document.getElementById(`auth-${viewName}-view`);
    if (target) target.classList.remove('hidden');

    // Reset Title/Subtitle
    const title = document.getElementById('auth-modal-title');
    const subtitle = document.getElementById('auth-modal-subtitle');
    
    if (viewName === 'welcome') {
      title.textContent = "Join WatchOnRepeat";
      subtitle.textContent = "Sync your loop counts, save favorites, and access your history anywhere.";
    } else if (viewName === 'login') {
      title.textContent = "Welcome Back";
      subtitle.textContent = "Log in to access your saved loops and history.";
    } else if (viewName === 'signup') {
      title.textContent = "Create an Account";
      subtitle.textContent = "Start tracking your practice completely free.";
    } else if (viewName === 'reset') {
      title.textContent = "Reset Password";
      subtitle.textContent = "We'll help you get back into your account.";
    }
  }

  closeLoginModal() {
    this.elements.loginModal.classList.add('hidden');
  }

  toggleUserMenu(e) {
    e.stopPropagation();
    this.elements.userMenu.classList.toggle('hidden');
  }

  async handleSocialLogin(provider) {
    if (!supabaseClient) {
      this.showToast("Supabase not initialized", "alert-circle");
      return;
    }

    this.elements.authOptions.classList.add('hidden');
    this.elements.authLoading.classList.remove('hidden');
    this.elements.authLoadingText.textContent = `Redirecting to ${provider}...`;
    
    const { data, error } = await supabaseClient.auth.signInWithOAuth({
      provider: provider.toLowerCase(),
      options: {
        redirectTo: window.location.origin
      }
    });

    if (error) {
      this.showToast(error.message, 'alert-circle');
      this.elements.authLoading.classList.add('hidden');
      this.elements.authOptions.classList.remove('hidden');
    }
  }

  async handleEmailLogin(e) {
    e.preventDefault();
    const emailInput = document.getElementById('login-email');
    const passwordInput = document.getElementById('login-password');
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) return;

    if (!this.validatePassword(password)) {
      return;
    }

    this.elements.authOptions.classList.add('hidden');
    this.elements.authLoading.classList.remove('hidden');
    this.elements.authLoadingText.textContent = "Authenticating with Supabase...";

    if (!supabaseClient) {
      this.showToast("Supabase not initialized", "alert-circle");
      return;
    }

    try {
      let { error } = await supabaseClient.auth.signInWithPassword({ email, password });
      
      if (error) throw error;
    } catch (err) {
      this.showToast(err.message, "alert-circle");
      this.elements.authOptions.classList.remove('hidden');
      this.elements.authLoading.classList.add('hidden');
      return;
    }

    emailInput.value = '';
    passwordInput.value = '';
    
    this.showToast(`Logged in successfully!`, 'shield-check');
    this.switchTab(this.state.activeTab);
  }

  async handleEmailSignUp(e) {
    e.preventDefault();
    const email = document.getElementById('signup-email').value.trim();
    const password = document.getElementById('signup-password').value;
    const confirm = document.getElementById('signup-confirm-password').value;

    if (!email || !password || !confirm) return;

    if (password !== confirm) {
      this.showToast("Passwords do not match.", "alert-circle");
      return;
    }

    if (!this.validatePassword(password)) {
      return;
    }

    this.elements.authOptions.classList.add('hidden');
    this.elements.authLoading.classList.remove('hidden');
    this.elements.authLoadingText.textContent = "Creating your account...";

    let signUpData = null;

    try {
      const { data, error } = await supabaseClient.auth.signUp({ email, password });
      if (error) throw error;
      signUpData = data;
    } catch (err) {
      console.error("Signup Error Object:", err);
      let errorMsg = err.message;
      if (!errorMsg || errorMsg === "{}") errorMsg = JSON.stringify(err);
      this.showToast("Signup Failed: " + errorMsg, "alert-circle");
      this.elements.authOptions.classList.remove('hidden');
      this.elements.authLoading.classList.add('hidden');
      return;
    }

    // Safely execute UI updates and secondary calls outside try block
    if (signUpData.user && !signUpData.session) {
      this.showToast("Success! Please check your email inbox to confirm your account.", "check-circle");
      this.closeLoginModal();
      return;
    }

    if (signUpData.user) {
      if (typeof gtag === 'function') gtag('event', 'sign_up', { method: 'email' });
      
      try {
        const { error: insertErr } = await supabaseClient.from('users').insert({
          id: signUpData.user.id,
          email: email,
          tier: 'free'
        });
        if (insertErr && insertErr.code !== '23505') throw insertErr;
        
        this.showToast(`Account created successfully!`, 'shield-check');
        this.closeLoginModal();
      } catch (insertErr) {
        console.error("Could not insert user row:", insertErr);
        this.showToast(`Error saving user data: ${insertErr.message || JSON.stringify(insertErr)}`, "alert-circle");
        this.elements.authOptions.classList.remove('hidden');
        this.elements.authLoading.classList.add('hidden');
      }
    }
  }

  async handleResetPassword(e) {
    e.preventDefault();
    const email = document.getElementById('reset-email').value.trim();
    if (!email) return;

    if (!supabaseClient) {
      this.showToast("Supabase not initialized", "alert-circle");
      return;
    }

    try {
      const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.href,
      });
      if (error) throw error;
      
      this.showToast("Password reset link sent! Check your email.", "mail");
      this.showLoginForm();
    } catch (err) {
      this.showToast(err.message, "alert-circle");
    }
  }

  showForgotPassword(e) {
    if (e) e.preventDefault();
    const emailForm = document.getElementById('auth-email-form');
    const resetForm = document.getElementById('auth-reset-form');
    if (emailForm) emailForm.classList.add('hidden');
    if (resetForm) resetForm.classList.remove('hidden');
  }

  showLoginForm(e) {
    if (e) e.preventDefault();
    const emailForm = document.getElementById('auth-email-form');
    const resetForm = document.getElementById('auth-reset-form');
    if (resetForm) resetForm.classList.add('hidden');
    if (emailForm) emailForm.classList.remove('hidden');
  }

  async handleLogout() {
    try {
      const flushes = [];
      if (typeof this.flushPendingAnalyticsSync === 'function') flushes.push(Promise.resolve(this.flushPendingAnalyticsSync()));
      if (this.state.user && this.state.isSyncedFromSupabase && typeof this.pushToSupabase === 'function') {
        if (localStorage.getItem('wor_playlists_dirty') === 'true') flushes.push(this.pushToSupabase('playlists', this.getDb('playlists')));
        if (localStorage.getItem('wor_favorites_dirty') === 'true') flushes.push(this.pushToSupabase('favorites', this.getDb('favorites')));
        if (localStorage.getItem('wor_instances_dirty') === 'true') flushes.push(this.pushToSupabase('instances', this.getDb('instances')));
        if (localStorage.getItem('wor_notes_dirty') === 'true') flushes.push(this.pushToSupabase('notes', this.getDb('notes')));
        if (localStorage.getItem('wor_shortcuts_dirty') === 'true') flushes.push(this.pushToSupabase('shortcuts', this.getDb('shortcuts')));
      }
      if (typeof this.flushPendingHistoryOps === 'function') flushes.push(Promise.resolve(this.flushPendingHistoryOps()));
      if (typeof this.flushDirtySavedLoops === 'function') flushes.push(Promise.resolve(this.flushDirtySavedLoops()));
      if (flushes.length > 0) {
        await Promise.race([Promise.allSettled(flushes), new Promise(r => setTimeout(r, 2500))]);
      }
    } catch (e) { /* ignore logout flush errors */ }
    if (supabaseClient) await supabaseClient.auth.signOut();
    this.state.user = null;
    this.state.isSyncedFromSupabase = false;
    this._playlistsHydrated = false;
    if (typeof this.clearUnscopedAccountCaches === 'function') {
      this.clearUnscopedAccountCaches();
    }
    localStorage.removeItem('wor_last_user_id');
    
    this.updateUserUI();
    this.showToast("Signed out successfully.");
    
    if (this.state.currentVideo) {
      if (typeof this.updateFavoriteButtonUI === 'function') this.updateFavoriteButtonUI();
      if (typeof this.updatePlaylistButtonUI === 'function') this.updatePlaylistButtonUI();
      this.updateStatsUI();
    }
    
    if (typeof this.refreshAudioRecordingsForUser === 'function') {
      await this.refreshAudioRecordingsForUser();
    }
    this.switchTab('up-next');
  }

  updateUserUI() {
    const isPremium = this.state.user && this.state.user.isPremium;
    this.updateAdsVisibility(isPremium);

    const multiSegmentBadge = document.getElementById('multi-segment-upgrade-badge');
    if (multiSegmentBadge) {
      multiSegmentBadge.style.display = isPremium ? 'none' : 'inline-block';
    }

    if (this.state.user) {
      this.elements.authLoggedOut.classList.add('hidden');
      this.elements.authLoggedIn.classList.remove('hidden');
      
      this.elements.userAvatar.src = this.state.user.avatar;
      if (isPremium) {
        this.elements.userName.innerHTML = `${this.escapeHtml(this.state.user.name)} <span class="premium-badge" title="Premium Member"><i data-lucide="crown"></i></span>`;
      } else {
        this.elements.userName.textContent = this.state.user.name;
      }
      this.elements.userEmail.textContent = this.state.user.email;
    } else {
      this.elements.authLoggedOut.classList.remove('hidden');
      this.elements.authLoggedIn.classList.add('hidden');
    }
    
    // Always sync shortcuts with tier privileges
    this.reloadShortcuts();
      
    // Update Audio Recorder UI if available
    if (typeof this.updateRecordButtonUI === 'function') {
      this.updateRecordButtonUI();
    }
      
    if (window.lucide) lucide.createIcons();
  }

  getUserTier() {
    if (!this.state.user) return 'free';
    
    // Check all possible locations for tier in descending order of priority
    const explicitTier = this.state.user.tier || (this.state.user.user_metadata && this.state.user.user_metadata.tier);
    if (explicitTier === 'pro') return 'pro';
    if (explicitTier === 'premium' || this.state.user.isPremium) return 'premium';
    
    return 'free';
  }

  updateAdsVisibility(isPremium) {
    const tier = this.getUserTier();
    const isPaying = tier === 'premium' || tier === 'pro';
    
    document.querySelectorAll('.ad-slot').forEach(slot => {
      slot.style.display = isPaying ? 'none' : 'block';
    });

    if (!isPaying && !document.getElementById('adsense-script')) {
      // TEMPORARILY DISABLED FOR ADSENSE REVIEW:
      // We don't want adsbygoogle.js loading on the root tool page,
      // otherwise Googlebot might reject us for 'framed content'
      /*
      const script = document.createElement('script');
      script.id = 'adsense-script';
      script.async = true;
      script.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7515114786845929";
      script.crossOrigin = "anonymous";
      document.head.appendChild(script);
      */
    }
  }

  openUpgradeModal(message = "You've hit a limit! Upgrade your account to continue.") {
    if (this.elements.upgradeMessage) this.elements.upgradeMessage.textContent = message;
    if (this.elements.upgradeModal) this.elements.upgradeModal.classList.remove('hidden');
    
    // Log to Google Analytics
    if (typeof window.gtag === 'function') {
      window.gtag('event', 'paywall_hit', { feature: message });
    }
  }

  closeUpgradeModal() {
    if (this.elements.upgradeModal) this.elements.upgradeModal.classList.add('hidden');
  }

  trackUpgradeIntent(tier) {
    if (typeof window.gtag === 'function') {
      window.gtag('event', 'upgrade_button_click', { tier: tier });
    }
  }

  showWaitlistInput(tier) {
    this.trackUpgradeIntent(tier);
    document.getElementById(`waitlist-container-${tier}`).classList.add('hidden');
    document.getElementById(`waitlist-form-${tier}`).classList.remove('hidden');
  }

  async joinWaitlist(tier) {
    const emailInput = document.getElementById(`waitlist-email-${tier}`);
    const email = emailInput.value.trim();
    if (!email) {
      this.showToast('Please enter a valid email address.', 'error');
      return;
    }

    try {
      const { error } = await window.supabaseClient
        .from('waitlist')
        .insert([{ email, tier }]);

      if (error) throw error;
      
      this.showToast(`Awesome! You're on the list for ${tier}. We'll email you when it's live!`, 'success');
      this.closeUpgradeModal();
      
      // Reset the form
      document.getElementById(`waitlist-container-${tier}`).classList.remove('hidden');
      document.getElementById(`waitlist-form-${tier}`).classList.add('hidden');
      emailInput.value = '';

    } catch (err) {
      console.error('Waitlist error:', err);
      this.showToast('Something went wrong. Please try again later.', 'error');
    }
  }



  checkLimit(type) {
    const tier = this.getUserTier();
    
    if (tier === 'pro' || tier === 'premium') return true;

    // Free limits
    if (type === 'analytics') {
      this.openUpgradeModal("Practice Analytics are only available for Premium and Pro users.");
      return false;
    }
    if (type === 'notes') {
      // Notes limit is checked manually during save, but this acts as an umbrella
      return false;
    }
    if (type === 'multiple_segments') {
      this.openUpgradeModal("Advanced loop segments are a Premium feature.");
      return false;
    }
    return true;
  }

  simulateBuyPremium() {
    this.openUpgradeModal("Remove ads instantly with Premium.");
  }

  // ==========================================
}
window.AuthMixin = AuthMixin;
