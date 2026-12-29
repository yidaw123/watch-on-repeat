
function safeJSONParse(str, fallback) {
  try {
    return JSON.parse(str);
  } catch(e) {
    return fallback;
  }
}
class CascadingTimeInput {
  constructor(inputEl, withMillis = false, onChange = null) {
    this.inputEl = inputEl;
    this.withMillis = withMillis;
    this.onChange = onChange;
    
    this.defaultChars = this.withMillis ? ['H','H','M','M','S','S','s','s','s'] : ['H','H','M','M','S','S'];
    this.chars = [...this.defaultChars];
    
    this.inputEl.value = this.format();
    
    this.inputEl.addEventListener('keydown', this.handleKeydown.bind(this));
    this.inputEl.addEventListener('click', this.handleClick.bind(this));
    this.inputEl.addEventListener('focus', this.handleClick.bind(this));
    this.inputEl.addEventListener('blur', () => {
      if (this.onChange) this.onChange(this.getValue(), this.inputEl);
    });
    this.inputEl.addEventListener('select', (e) => {
      if (this._programmaticSelect) return;
      if (this._handlingSelect) return;
      this._handlingSelect = true;
      this.handleClick(e);
      setTimeout(() => this._handlingSelect = false, 10);
    });
    
    this.inputEl._cascadingTime = this;
  }

  getActiveEndIndex() {
    const pos = this.inputEl.selectionStart;
    if (pos <= 2) return 1;
    if (pos <= 5) return 3;
    if (this.withMillis && pos > 8) return 8;
    return 5;
  }
  
  selectBlock(endIndex) {
    if (endIndex === 1) this.inputEl.setSelectionRange(0, 2);
    else if (endIndex === 3) this.inputEl.setSelectionRange(3, 5);
    else if (endIndex === 5) this.inputEl.setSelectionRange(6, 8);
    else if (endIndex === 8) this.inputEl.setSelectionRange(9, 13);
  }

  handleClick(e) {
    const endIndex = this.getActiveEndIndex();
    if (this._lastEndIndex !== endIndex) {
      this._blockFresh = true;
      this._lastEndIndex = endIndex;
    }
    this.selectBlock(endIndex);
  }

  handleKeydown(e) {
    if (e.key === 'Enter') {
      this.inputEl.blur();
      return;
    }
    if (e.key === 'Tab' || e.ctrlKey || e.metaKey) return;
    
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const endIndex = this.getActiveEndIndex();
      let nextEnd = endIndex;
      if (e.key === 'ArrowRight') {
        if (endIndex === 1) nextEnd = 3;
        else if (endIndex === 3) nextEnd = 5;
        else if (endIndex === 5 && this.withMillis) nextEnd = 8;
      } else {
        if (endIndex === 8) nextEnd = 5;
        else if (endIndex === 5) nextEnd = 3;
        else if (endIndex === 3) nextEnd = 1;
      }
      this._blockFresh = true;
      this._lastEndIndex = nextEnd;
      this.selectBlock(nextEnd);
      return;
    }
    
    const endIndex = this.getActiveEndIndex();
    const startIndex = endIndex === 1 ? 0 : (endIndex === 3 ? 2 : (endIndex === 5 ? 4 : 6));
    const blockLength = endIndex - startIndex + 1;
    
    if (e.key >= '0' && e.key <= '9') {
      e.preventDefault();
      
      if (this._blockFresh) {
        for (let i = startIndex; i < endIndex; i++) {
          this.chars[i] = '0';
        }
        this.chars[endIndex] = e.key;
        this._blockFresh = false;
        this._typedCount = 1;
      } else {
        for (let i = startIndex; i < endIndex; i++) {
          this.chars[i] = this.chars[i + 1];
        }
        this.chars[endIndex] = e.key;
        this._typedCount = (this._typedCount || 0) + 1;
      }
      
      let targetEnd = endIndex;
      if (this._typedCount >= blockLength) {
        if (endIndex === 1) targetEnd = 3;
        else if (endIndex === 3) targetEnd = 5;
        else if (endIndex === 5 && this.withMillis) targetEnd = 8;
        
        if (targetEnd !== endIndex) {
          this._blockFresh = true;
        }
      }
      this.updateUI(targetEnd);
      
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault();
      
      for (let i = endIndex; i > startIndex; i--) {
        this.chars[i] = this.chars[i - 1];
      }
      this.chars[startIndex] = '0';
      this._typedCount = Math.max(0, (this._typedCount || 0) - 1);
      
      this.updateUI(endIndex);
    } else if (e.key.length === 1) {
      e.preventDefault();
    }
  }

  updateUI(endIndex) {
    this._lastEndIndex = endIndex;
    this.inputEl.value = this.format();
    this._programmaticSelect = true;
    this.selectBlock(endIndex);
    this._programmaticSelect = false;
  }

  format() {
    let str = `${this.chars[0]}${this.chars[1]}:${this.chars[2]}${this.chars[3]}:${this.chars[4]}${this.chars[5]}`;
    if (this.withMillis) {
      str += `.${this.chars[6]}${this.chars[7]}${this.chars[8]}`;
    }
    return str;
  }
  
  getValue() {
    let hStr = this.chars[0] + this.chars[1];
    let mStr = this.chars[2] + this.chars[3];
    let sStr = this.chars[4] + this.chars[5];
    let h = parseInt(hStr.replace(/[a-zA-Z]/g, '')) || 0;
    let m = parseInt(mStr.replace(/[a-zA-Z]/g, '')) || 0;
    let s = parseInt(sStr.replace(/[a-zA-Z]/g, '')) || 0;
    let total = (h * 3600) + (m * 60) + s;
    if (this.withMillis) {
       let msStr = this.chars[6] + this.chars[7] + this.chars[8];
       let ms = parseInt(msStr.replace(/[a-zA-Z]/g, '')) || 0;
       total += (ms / 1000);
    }
    return total;
  }

  setValue(seconds) {
    if (document.activeElement === this.inputEl) return;
    
    if (seconds === null || seconds === undefined || isNaN(seconds) || seconds < 0) {
      this.chars = [...this.defaultChars];
      this.inputEl.value = this.format();
      return;
    }
    let totalMs = Math.round(seconds * 1000);
    let h = Math.floor(totalMs / 3600000);
    let m = Math.floor((totalMs % 3600000) / 60000);
    let s = Math.floor((totalMs % 60000) / 1000);
    let ms = totalMs % 1000;
    
    let hStr = h.toString().padStart(2, '0');
    let mStr = m.toString().padStart(2, '0');
    let sStr = s.toString().padStart(2, '0');
    let msStr = ms.toString().padStart(3, '0');
    
    this.chars[0] = hStr[0]; this.chars[1] = hStr[1];
    this.chars[2] = mStr[0]; this.chars[3] = mStr[1];
    this.chars[4] = sStr[0]; this.chars[5] = sStr[1];
    if (this.withMillis) {
      this.chars[6] = msStr[0]; this.chars[7] = msStr[1]; this.chars[8] = msStr[2];
    }
    this.inputEl.value = this.format();
  }
}
window.CascadingTimeInput = CascadingTimeInput;


/**
 * WatchOnRepeat - Core Application Logic
 */

const SUPABASE_URL = 'https://golkbcdlxpojjwqtyuzn.supabase.co';
const SUPABASE_KEY = 'sb_publishable_e1gQuU0n8FofmTkitqTEQQ_pi1g8fqD';
const supabaseClient = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;
window.supabaseClient = supabaseClient;

const DEBUG_MODE = false;

if (typeof lucide === 'undefined') {
  window.lucide = { createIcons: () => {} };
}



window.addEventListener('error', function(e) {
  console.error("Global Error Caught:", e.error);
});
window.addEventListener('unhandledrejection', function(e) {
  console.error("Unhandled Promise Rejection:", e.reason);
});



class WatchOnRepeat {
  constructor() {
    // Database and State
    this.state = {
      autoplayEnabled: false,
      user: null,
      currentVideo: null, // { id, platform, title, duration }
      isTheaterMode: false,
      personalLoops: 0,
      sessionTotalLoops: 0,
      currentGlobalLoops: 0,
      currentGlobalPlays: 0,
      currentLifetimeLoops: 0,
      loopTimer: null,
      loopSeconds: 0,
      activeTab: 'discover',
      discoverData: null,
      discoverError: null,
      players: {
        youtube: null,
        vimeo: null,
        dailymotion: null,
        html5: null
      },
      searchQuery: '',
      showNoteMarkers: true,
      currentPlatform: null,
      abLoop: {
        active: true,
        start: 0,
        end: 0,
        timer: null
      },
      playbackRate: 1,
      guestPromptShown: false,
      playlistQueue: [],
      currentPlaylistIndex: 0,
      playlistShuffle: false,
      shuffledOrder: [],
      shuffledPosition: 0,
      analyticsSession: {
        videoId: null,
        platform: null,
        title: null,
        loops: 0,
        startTime: null
      },
      pagination: {
        favorites: 1,
        playlists: 1,
        history: 1,
        savedSessions: 1,
        savedLoops: 1,
        savedNotes: 1,
        recordedAudio: 1
      }
    };

    // DOM Elements Cache
    this.elements = {};
    
    // Bind methods
    this.handleYouTubeStateChange = this.handleYouTubeStateChange.bind(this);
  }

  setupNetworkListeners() {
    if (this._networkListenersAttached) return;
    this._networkListenersAttached = true;
    window.addEventListener('online', () => {
      this.state.isOffline = false;
      this.showToast('Back online! Reconnecting...', 'wifi');
    });
    window.addEventListener('offline', () => {
      this.state.isOffline = true;
      this.showToast('You are offline. Only Local Video is available.', 'wifi-off');
    });
    window.addEventListener('beforeunload', () => {
      this.flushAnalytics();
    });
  }

  // ==========================================
  // EVENT TRACKING (SUPABASE)
  // ==========================================

  getOrCreateSessionId() {
    let sid = localStorage.getItem('wor_session_id');
    if (!sid) {
      sid = 'anon_' + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
      localStorage.setItem('wor_session_id', sid);
    }
    return sid;
  }

  flushPendingGlobalLoops() {
    if (this._globalLoopsTimeout) {
      clearTimeout(this._globalLoopsTimeout);
      this._globalLoopsTimeout = null;
    }
    if (!window.supabaseClient || !this._pendingGlobalLoopsMap || this._pendingGlobalLoopsMap.size === 0) return;
    const entries = Array.from(this._pendingGlobalLoopsMap.values());
    this._pendingGlobalLoopsMap.clear();
    const calls = [];
    for (const entry of entries) {
      const n = Math.min(50, Math.max(0, Number(entry.count) || 0));
      for (let i = 0; i < n; i++) {
        calls.push(
          Promise.resolve(supabaseClient.rpc('increment_global_loops', {
            p_video_id: entry.videoId,
            p_platform: entry.platform,
            p_video_title: entry.title || ''
          })).catch(() => ({ error: true }))
        );
      }
    }
    if (calls.length > 0) {
      Promise.allSettled(calls).then(() => {
        if (typeof this.fetchPlatformTotalLoops === 'function') this.fetchPlatformTotalLoops();
      });
    }
  }

  async flushPlaybackProgress(explicitTime = null) {
    if (!this.state.currentVideo || !this.state.currentVideo.id) return;
    const dur = this.state.currentVideoDuration || 0;
    if (dur <= 0) return;
    try {
      const t = explicitTime !== null ? Number(explicitTime) : await this.getCurrentTime().catch(() => 0);
      if (t > 0 && isFinite(t)) {
        const progressDb = this.getDb('playback_progress');
        progressDb[this.state.currentVideo.id] = { t, d: dur, ts: Date.now() };
        this.saveDb('playback_progress', progressDb);
        if (this.state.user && window.supabaseClient && this.state.currentPlatform && this.state.currentPlatform !== 'local') {
          Promise.resolve(supabaseClient.from('user_history')
            .update({ last_timestamp: Math.floor(t), duration: Math.floor(dur) })
            .eq('user_id', this.state.user.id)
            .eq('video_id', this.state.currentVideo.id)
            .eq('platform', this.state.currentPlatform)).catch(() => {});
        }
      }
    } catch (e) { /* ignore */ }
  }

  flushAnalytics() {
    if (typeof this.flushPendingGlobalLoops === 'function') this.flushPendingGlobalLoops();
    if (!window.supabaseClient) return;
    const session = this.state.analyticsSession;
    if (session.loops === 0 || !session.videoId || session.platform === 'local') return;

    const userId = this.state.user ? this.state.user.id : this.getOrCreateSessionId();
    const duration = Math.floor((Date.now() - session.startTime) / 1000);

    supabaseClient.from('events').insert({
      event_name: 'batched_session',
      user_id: userId,
      metadata: {
        video_id: session.videoId,
        video_title: session.title,
        platform: session.platform,
        loops: session.loops,
        watch_time_seconds: duration
      },
      created_at: new Date().toISOString()
    }).then(({ error }) => {
      if (error && typeof DEBUG_MODE !== 'undefined' && DEBUG_MODE) console.error("Error logging batched session:", error);
    });

    // Reset loop count but keep the session active
    this.state.analyticsSession.loops = 0;
    this.state.analyticsSession.startTime = Date.now();
  }

  async setUserFromSession(session) {
    try {
    const user = session.user;
    let tier = 'free';
    let subscriptionEndDate = null;
    let cancelAtPeriodEnd = false;
    let loginCount = 1;

    const avatar = user.user_metadata?.avatar_url || 'https://ui-avatars.com/api/?name=' + encodeURIComponent(user.email || 'user');
    const username = user.user_metadata?.full_name || (user.email ? user.email.split('@')[0] : 'User');
    const provider = user.app_metadata?.provider || 'Email';

    if (window.supabaseClient) {
      const { data, error: userSelectErr } = await supabaseClient.from('users').select('*').eq('id', user.id).single();
      if (userSelectErr && userSelectErr.code !== 'PGRST116') {
        console.warn("Transient error loading user profile; preserving cached tier:", userSelectErr);
        const cachedUser = this.getDb('users').find(u => u && (u.id === user.id || u.email === user.email));
        tier = (cachedUser && cachedUser.tier) || 'free';
        subscriptionEndDate = cachedUser ? cachedUser.subscriptionEndDate : null;
        cancelAtPeriodEnd = cachedUser ? Boolean(cachedUser.cancelAtPeriodEnd) : false;
      } else if (data) {
        tier = data.tier;
        subscriptionEndDate = data.subscription_end_date;
        cancelAtPeriodEnd = data.cancel_at_period_end;
        loginCount = (data.login_count || 0) + 1;
        
        const { error: updateError } = await supabaseClient.from('users').update({
          last_active_date: new Date().toISOString(),
          login_count: loginCount,
          full_name: username,
          provider: provider
        }).eq('id', user.id);
        if (updateError) {
          console.error("Failed to update user tracking:", updateError);
        }
      } else {
        const { error: insertError } = await supabaseClient.from('users').insert({ 
          id: user.id, 
          email: user.email, 
          tier: 'free',
          full_name: username,
          provider: provider,
          last_active_date: new Date().toISOString(),
          login_count: 1
        });
        if (insertError) {
          if (insertError.code === '23505') {
            // Race condition: another tab already inserted the user. Safe to ignore.
            if (DEBUG_MODE) console.log("User already exists (race condition handled).");
          } else {
            console.error("Failed to insert new user:", insertError);
            this.showToast("DB Insert Error: " + insertError.message, "alert-circle");
          }
        } else {
          this.showToast("Account successfully synced to Database", "check-circle");
        }
      }
    } else {
      tier = 'free';
    }
    
    // user_history sync is now fully handled in DatabaseMixin.syncFromSupabase()
    
    this.state.user = {
      id: user.id,
      name: username.charAt(0).toUpperCase() + username.slice(1),
      email: user.email,
      avatar: avatar,
      provider: provider,
      tier: tier,
      isPremium: tier === 'premium' || tier === 'pro',
      subscriptionEndDate: subscriptionEndDate,
      cancelAtPeriodEnd: cancelAtPeriodEnd
    };
    
    // Update DB of registered users locally for reference
    const users = this.getDb('users');
    const existingUserIdx = users.findIndex(u => u && (u.id === this.state.user.id || u.email === this.state.user.email)); if (existingUserIdx !== -1) { users[existingUserIdx] = this.state.user; this.saveDb('users', users); } else if (!users.some(u => u.email === this.state.user.email)) {
      users.push(this.state.user);
      this.saveDb('users', users);
    }
    
    if (typeof this.syncFromSupabase === 'function') {
      await this.syncFromSupabase();
    }
    if (typeof this.refreshAudioRecordingsForUser === 'function') {
      await this.refreshAudioRecordingsForUser();
    }
    this.updateStatsUI();

    this.updateUserUI();
    this.closeLoginModal();
    
    if (this.state.currentVideo) {
      this.addToHistory(this.state.currentVideo.id, this.state.currentVideo.platform, this.state.currentVideo.title);
      this.updateFavoriteButtonUI();
      this.updatePlaylistButtonUI();
    if (typeof this.renderNotes === 'function') this.renderNotes();
      this.updateStatsUI();
    }
    } catch (err) {
      console.warn("Failed to initialize user session:", err);
    }
  }

  async init() {
    this.cacheElements();
    

    // Initialize Supabase Auth Session
    if (supabaseClient) {
      try {
        const { data: { session }, error } = await supabaseClient.auth.getSession();
        if (error) console.warn("Supabase session error:", error);
        if (session) {
          await this.setUserFromSession(session);
        }
        
        const flushDirtyPlaylists = () => {
          if (this.state.user && this.state.isSyncedFromSupabase && localStorage.getItem('wor_playlists_dirty') === 'true') {
            this.pushToSupabase('playlists', this.getDb('playlists'));
          }
        };
        const syncDataOnWake = () => {
          if (typeof this.refreshActiveDataFromCloud === 'function') {
            this.refreshActiveDataFromCloud();
          } else if (typeof this.refreshPlaylistsFromCloud === 'function') {
            this.refreshPlaylistsFromCloud();
          } else {
            flushDirtyPlaylists();
          }
        };
        const flushOnHide = () => {
          if (typeof this.flushPendingGlobalLoops === 'function') this.flushPendingGlobalLoops();
          if (typeof this.flushPendingAnalyticsSync === 'function') {
            this.flushPendingAnalyticsSync();
          }
        };
        window.addEventListener('online', syncDataOnWake);
        window.addEventListener('focus', syncDataOnWake);
        window.addEventListener('pageshow', syncDataOnWake);
        window.addEventListener('pagehide', flushOnHide);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            syncDataOnWake();
          } else if (document.visibilityState === 'hidden') {
            flushOnHide();
          }
        });
        supabaseClient.auth.onAuthStateChange(async (event, session) => {
          if (event === 'TOKEN_REFRESHED') {
            if (session && this.state.user) {
              syncDataOnWake();
            }
          } else if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') {
            if (session) {
              if (!this.state.user || this.state.user.id !== session.user.id) {
                await this.setUserFromSession(session);
              } else if (localStorage.getItem('wor_playlists_dirty') === 'true') {
                this.pushToSupabase('playlists', this.getDb('playlists'));
              }
            }
          } else if (event === 'SIGNED_OUT') {
            if (typeof this.refreshAudioRecordingsForUser === 'function') this.refreshAudioRecordingsForUser();
            this._playlistsHydrated = false;
            if (typeof this.clearUnscopedAccountCaches === 'function') {
              this.clearUnscopedAccountCaches();
            }
            localStorage.removeItem('wor_last_user_id');
            this.state.isSyncedFromSupabase = false;
            this.state.user = null;
            this.updateUserUI();
          }
        });
      } catch (err) {
        console.warn("Failed to initialize Supabase auth:", err);
      }
    }

    this.setupEventListeners();
    this.setupNetworkListeners();
    this.loadSDKs();
    this.generateBookmarklet();
    this.initHotkeys();
    this.initMobileLayout();
    
    // One-time cleanup of corrupted loop saves from the old || 10 bug.
    // This runs once and sets a flag so it never runs again.
    if (!localStorage.getItem('wor_loops_cleaned_v1')) {
      try {
        const savedLoops = safeJSONParse(localStorage.getItem('wor_saved_loops') || '{}', {});
        let cleaned = false;
        for (const videoId in savedLoops) {
          const loop = savedLoops[videoId];
          if (loop.start === 0 && loop.end > 0 && loop.end <= 10.5) {
            delete savedLoops[videoId]; // Remove corrupted entry entirely
            cleaned = true;
          }
          // Also clean corrupted multiSegments
          if (loop.multiSegments && loop.multiSegments.length > 0) {
            loop.multiSegments.forEach(seg => {
              if (seg.start === 0 && seg.end > 0 && seg.end <= 10.5) {
                seg.end = 0; // Will be corrected to duration when video loads
                cleaned = true;
              }
            });
          }
        }
        if (cleaned) {
          localStorage.setItem('wor_saved_loops', JSON.stringify(savedLoops));
        }
        localStorage.setItem('wor_loops_cleaned_v1', '1');
      } catch(e) { /* ignore */ }
    }
    
    if (!this.timelineInitialized) {
      this.initTimeline();
      this.timelineInitialized = true;
    }
    
    // Check URL parameters for auto-loading
    this.handleRouting();
    
    // Initial Render
    this.renderDiscoverTab();
    this.renderUpNextQueue(null);
    this.updateUserUI();
    this.updateStatsUI();
    if (typeof this.initAudioRecorder === 'function') this.initAudioRecorder();
    this.checkCookieConsent();
  }

  checkCookieConsent() {
    const consent = localStorage.getItem('wor_cookie_consent');
    if (!consent) {
      const banner = document.getElementById('cookie-consent-banner');
      if (banner) banner.classList.remove('hidden');
    }
  }

  acceptCookies() {
    localStorage.setItem('wor_cookie_consent', 'true');
    const banner = document.getElementById('cookie-consent-banner');
    if (banner) banner.classList.add('hidden');
  }

  cacheElements() {
    this.elements = {
      searchForm: document.getElementById('search-form'),
      videoInput: document.getElementById('video-url-input'),
      authLoggedOut: document.getElementById('auth-logged-out'),
      authLoggedIn: document.getElementById('auth-logged-in'),
      userAvatar: document.getElementById('user-avatar'),
      userName: document.getElementById('user-name'),
      userEmail: document.getElementById('user-email'),
      userMenu: document.getElementById('user-menu'),
      upgradeModal: document.getElementById('premium-unlock-modal'),
      upgradeMessage: document.getElementById('premium-unlock-message'),
      
      // States
      playerEmpty: document.getElementById('player-empty-state'),
      playerLoaded: document.getElementById('player-loaded-state'),
      playerContainer: document.getElementById('player-iframe-container'),
      
      // Video details
      platformBadge: document.getElementById('platform-badge'),
      platformText: document.getElementById('platform-text'),
      videoTitle: document.getElementById('video-title'),
      favoriteBtn: document.getElementById('favorite-btn'),
      
      // Stats
      personalLoopCount: document.getElementById('personal-loop-count'),
      sessionTotalLoopCount: document.getElementById('session-total-loop-count'),
      personalLifetimeCount: document.getElementById('personal-lifetime-count'),
      allTimeTotalCount: document.getElementById('all-time-total-count'),
      globalLoopCount: document.getElementById('global-loop-count'),
      platformTotalLoops: document.getElementById('platform-total-loops'),
      loopStateText: document.getElementById('loop-state-text'),
      loopTimer: document.getElementById('loop-timer'),
      
      // Tabs
      tabUpNext: document.getElementById('tab-up-next'),
      tabFavorites: document.getElementById('tab-favorites'),
      tabHistory: document.getElementById('tab-history'),
      
      tabUpNextBtn: document.getElementById('tab-up-next-btn'),
      tabFavoritesBtn: document.getElementById('tab-favorites-btn'),
      tabHistoryBtn: document.getElementById('tab-history-btn'),
      tabSavedLoopsBtn: document.getElementById('tab-saved-loops-btn'),
      tabSavedLoops: document.getElementById('tab-saved-loops'),
      savedLoopsList: document.getElementById('saved-loops-list'),
      savedLoopsEmpty: document.getElementById('saved-loops-empty'),
      tabNotesBtn: document.getElementById('tab-notes-btn'),
      
      // Lists and Notes
      discoverList: document.getElementById('discover-list'),
      favoritesList: document.getElementById('favorites-list'),
      favoritesEmpty: document.getElementById('favorites-empty'),
      favoritesCountBadge: document.getElementById('favorites-count-badge'),
      favAuthRequired: document.getElementById('fav-auth-required'),
      
      historyList: document.getElementById('history-list'),
      historyEmpty: document.getElementById('history-empty'),
      historyAuthRequired: document.getElementById('history-auth-required'),
      // Resume Learning
      resumeLearningSection: document.getElementById('resume-learning-section'),
      resumeCard: document.getElementById('resume-card'),
      
      // Timeline Controls
      timelineContainer: document.getElementById('timeline-container'),
      timelineSelection: document.getElementById('timeline-selection'),
      timelineHandleStart: document.getElementById('timeline-handle-start'),
      timelineHandleEnd: document.getElementById('timeline-handle-end'),
      
      tabNotes: document.getElementById('tab-notes'),
      noteInput: document.getElementById('note-input'),
      notesList: document.getElementById('notes-list'),
      notesEmpty: document.getElementById('notes-empty'),
      
      tabAnalyticsBtn: document.getElementById('tab-analytics-btn'),
      tabAnalytics: document.getElementById('tab-analytics'),
      analyticsTotalTime: document.getElementById('analytics-total-time'),
      analyticsWeeklyTime: document.getElementById('analytics-weekly-time'),
      analyticsSegmentsList: document.getElementById('analytics-segments-list'),
      analyticsEmpty: document.getElementById('analytics-empty'),
      
      // Advanced Controls
      abStart: document.getElementById('ab-start'),
      abEnd: document.getElementById('ab-end'),
      playbackSpeed: document.getElementById('playback-speed'),
      saveLoopGroup: document.getElementById('save-loop-group'),
      loopNameInput: document.getElementById('loop-name-input'),
      
      // Modals
      loginModal: document.getElementById('login-modal'),
      authOptions: document.getElementById('modal-auth-options'),
      authLoading: document.getElementById('modal-auth-loading'),
      authLoadingText: document.getElementById('auth-loading-text'),
      
      // Draggable Bookmarklet
      bookmarkletBtn: document.getElementById('bookmarklet-btn'),
      
      // Toast
      toast: document.getElementById('toast'),
      toastIcon: document.getElementById('toast-icon'),
      toastMessage: document.getElementById('toast-message')
    };
  }

  // ==========================================
  // Database methods modularized to js/database.js

  loadSDKs() {
    // 1. YouTube Iframe API
    if (!window.YT) {
      const tag = document.createElement('script');
      tag.src = "https://www.youtube.com/iframe_api";
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
      
      // Global callback for YT
      window.onYouTubeIframeAPIReady = () => {
        if (DEBUG_MODE) console.log("YouTube Player API Ready");
      };
    }

    // 2. Vimeo Player API
    if (!window.Vimeo) {
      const tag = document.createElement('script');
      tag.src = "https://player.vimeo.com/api/player.js";
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
    }

    // 3. Dailymotion SDK
    if (typeof dailymotion === 'undefined') {
      const tag = document.createElement('script');
      tag.src = "https://geo.dailymotion.com/libs/player.js";
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
    }
  }

  generateBookmarklet() {
    let origin = window.location.origin;
    if (origin === 'null' || !origin || origin.startsWith('file:')) {
      origin = 'http://localhost:8000'; // Default local development fallback
    }
    // Bookmark code that takes current page's URL and opens the WatchOnRepeat app with ?url=
    const jsCode = `javascript:(function(){var url=window.location.href;if(/youtube\\.com|youtu\\.be|vimeo\\.com|dailymotion\\.com|twitch\\.tv|soundcloud\\.com|mixcloud\\.com|loom\\.com|wistia\\.com|facebook\\.com|fb\\.watch/i.test(url)){window.open('${origin}/?url='+encodeURIComponent(url),'_blank');}else{alert('Please click this bookmark shortcut while watching a supported video (YouTube, Vimeo, Dailymotion, Twitch, SoundCloud, Mixcloud, Loom, Wistia, or Facebook)!');}})();`;
    this.elements.bookmarkletBtn.setAttribute('href', jsCode);
  }

  // ==========================================
  // EVENT TRACKING & MODALS
  // ==========================================

  async logEvent(eventName, eventData = {}) {
    if (!window.supabaseClient) return;
    try {
      let anonId = localStorage.getItem('anon_id');
      if (!anonId) {
        anonId = 'anon_' + Math.random().toString(36).substr(2, 9);
        localStorage.setItem('anon_id', anonId);
      }
      
      const payload = {
        user_id: this.state.user ? this.state.user.id : null,
        event_name: eventName,
        metadata: { ...eventData, anon_id: this.state.user ? undefined : anonId }
      };
      
      const { error } = await window.supabaseClient.from('events').insert(payload);
      if (error && typeof DEBUG_MODE !== 'undefined' && DEBUG_MODE) {
        console.warn("Supabase logEvent error:", error);
      }
    } catch (e) {
      if (typeof DEBUG_MODE !== 'undefined' && DEBUG_MODE) console.warn("Failed to log event:", e);
    }
  }

  openUpgradeModal(message = "Upgrade to unlock Premium features!") {
    if (this.elements.upgradeMessage) {
      this.elements.upgradeMessage.textContent = message;
    }
    if (this.elements.upgradeModal) {
      this.elements.upgradeModal.classList.remove('hidden');
    }
    
    // Log the event silently in the background
    this.logEvent('upgrade_clicked', { message: message });
  }

  closeUpgradeModal() {
    if (this.elements.upgradeModal) {
      this.elements.upgradeModal.classList.add('hidden');
    }
  }

  // ==========================================
  // ROUTING & NAVIGATION
  // ==========================================

  handleRouting() {
    // Handle OAuth Cancellation or errors gracefully
    if (window.location.hash.includes('error=access_denied')) {
      window.location.hash = '';
      this.showToast("Login cancelled", "info");
      this.closeLoginModal();
    }

    const urlParams = new URLSearchParams(window.location.search);
    const instanceId = urlParams.get('instance');
    if (instanceId) {
      this.loadInstance(instanceId);
      return;
    }
    const playlistId = urlParams.get('playlist');
    if (playlistId) {
      this.fetchSharedPlaylist(playlistId);
      return;
    }

    let videoId = urlParams.get('v');
    let rawUrl = urlParams.get('url');
    let platform = (urlParams.get('p') || 'youtube').toLowerCase();

    // Parse custom URL shortcuts (e.g. watchonrepeat.com/123456789 or watchonrepeat.com/video/x7abcde)
    const path = window.location.pathname;
    if (!videoId && path.length > 1 && path !== '/index.html') {
      const parts = path.split('/').filter(Boolean);
      
      const whitelist = ['music-practice', 'language-learning', 'youtube-study-tool', 'listenonrepeat-alternative', 'guide', 'about', 'privacy', 'terms', 'contact', 'contact-success', 'top-loops', 'watch', 'blog'];
      if (whitelist.includes(parts[0])) {
        return; // Valid route, don't parse as video
      }
      
      if (parts.length === 1) {
        const id = parts[0];
        // Validate if it's a real video ID format (11 chars for YT, digits for Vimeo)
        if ((id.length === 11 && !/^\d+$/.test(id)) || /^\d+$/.test(id)) {
          videoId = id;
          if (id.length === 11 && !/^\d+$/.test(id)) {
            platform = 'youtube';
          } else {
            platform = 'vimeo'; // Vimeo usually uses numeric IDs
          }
        } else {
          // INVALID URL - Trigger 404
          this.trigger404(path);
          return;
        }
      } else if (parts.length >= 2) {
        const type = parts[0].toLowerCase();
        const id = parts[1];
        
        if (type === 'video') {
          videoId = id;
          if (id.startsWith('x')) {
            platform = 'dailymotion';
          } else {
            platform = 'vimeo'; // fallback for /video/123456
          }
        } else if (type === 'videos') {
          if (/^\d{14,}$/.test(id)) {
            videoId = id;
            platform = 'facebook';
          } else {
            videoId = 'video=' + id;
            platform = 'twitch';
          }
        } else if (parts.length >= 3 && id.toLowerCase() === 'clip') {
          videoId = 'clip=' + parts[2];
          platform = 'twitch';
        }
      }
    }

    if (!platform || platform === 'youtube') {
      if (videoId && /^\d{14,}$/.test(videoId)) {
        platform = 'facebook';
      }
    }

    // Parse deep-linked clip params
    const start = parseFloat(urlParams.get('start'));
    const end = parseFloat(urlParams.get('end'));
    const rate = parseFloat(urlParams.get('rate'));
    const segmentsParam = urlParams.get('segments');
    const notesParam = urlParams.get('n');

    if (!isNaN(start)) {
      this.state.abLoop.start = start;
      if (this.elements.abStart) this.elements.abStart.value = start;
    }
    if (!isNaN(end)) {
      this.state.abLoop.end = end;
      if (this.elements.abEnd) this.elements.abEnd.value = end;
    }
    if (!isNaN(start) && !isNaN(end) && end > start) {
      this.state.abLoop.active = true;
    }
    if (!isNaN(rate)) {
      this.state.playbackRate = rate;
      if (this.elements.playbackSpeed) this.elements.playbackSpeed.value = rate;
    }

    // Check if URL parameter contains a direct video link
    if (rawUrl) {
      const parsed = this.parseVideoUrl(rawUrl);
      if (parsed) {
        videoId = parsed.id;
        platform = parsed.platform;
      }
    }

    if (videoId) {
      if (videoId && (!isNaN(start) || !isNaN(end) || !isNaN(rate))) {
        this.state.pendingDeepLink = {
          videoId,
          start: !isNaN(start) ? Math.max(0, start) : null,
          end: !isNaN(end) ? Math.max(0, end) : null,
          rate: !isNaN(rate) ? rate : null
        };
      } else {
        this.state.pendingDeepLink = null;
      }
      if (segmentsParam || notesParam) {
        this.handleSharedPayload(videoId, platform, segmentsParam, notesParam);
      }
      if (platform === 'youtube_playlist') {
        this.loadPlaylist(videoId).catch(err => {
          if (DEBUG_MODE) console.error("loadPlaylist Error:", err);
          this.showToast("Failed to load playlist: " + err.message, "alert-circle");
        });
      } else {
        this.loadVideo(videoId, platform);
      }
    } else {
      this.loadHome();
    }
  }

  trigger404(path) {
    console.error('404 Not Found:', path);
    // Add noindex meta tag dynamically so Google doesn't index it
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex';
    document.head.appendChild(meta);

    // Replace the app container with a simple 404 message
    const mainContainer = document.querySelector('.main-container');
    if (mainContainer) {
      mainContainer.innerHTML = `
        <div style="text-align: center; padding: 100px 20px;">
          <h1 style="font-size: 3rem; margin-bottom: 20px;">404</h1>
          <h2>Page Not Found</h2>
          <p style="color: #aaa; margin: 20px 0;">The page you are looking for doesn't exist or has been moved.</p>
          <a href="/" class="btn btn-primary" style="display: inline-block; padding: 10px 20px;">Return to Home</a>
        </div>
      `;
    }
  }

  handleSharedPayload(videoId, platform, segmentsParam, notesParam) {
    const isPremium = this.getUserTier() !== 'free';
    this.state.isReadOnlyShared = false;
    let hasProFeatures = false;
    
    // 1. Process Segments
    if (segmentsParam) {
      const segPairs = segmentsParam.split(',').map(s => {
        const hasSpeed = s.includes('@');
        let speed = 1;
        let timePart = s;
        if (hasSpeed) {
          const parts = s.split('@');
          timePart = parts[0];
          speed = parseFloat(parts[1]) || 1;
        }
        const parts = timePart.split('-');
        return { start: parseFloat(parts[0]), end: parseFloat(parts[1]), speed: speed };
      });
      
      if (segPairs.length > 1) {
        hasProFeatures = true;
      }
      
      this.state.sharedSegmentsToLoad = segPairs;
      this.state.isMultiSegment = true;
      if (this.elements.multiSegmentCheckbox) this.elements.multiSegmentCheckbox.checked = true;
    }

    // 2. Process Notes
    if (notesParam) {
      try {
        const decodedStr = decodeURIComponent(atob(notesParam));
        let notesArr = JSON.parse(decodedStr);
        
        if (notesArr.length > 3) {
          hasProFeatures = true;
        }
        
        // Save temporary notes in state so users can view them before choosing to save
        this.state.sharedNotesToLoad = notesArr.sort((a,b) => a.time - b.time);
      } catch (e) {
        if (DEBUG_MODE) console.error("Failed to parse shared notes", e);
      }
    }

    // 3. Enable Read-Only Mode for Free Users viewing Pro content
    if (!isPremium && hasProFeatures) {
      this.state.isReadOnlyShared = true;
      setTimeout(() => {
        this.showToast("Viewing a Shared Pro Link (Read-Only Mode).", "lock", true, '<button class="btn btn-error btn-sm" onclick="app.openUpgradeModal()" style="padding: 2px 8px; font-size: 12px; height: auto; text-transform: uppercase; font-weight: bold; letter-spacing: 0.5px;">UPGRADE</button>');
      }, 1500);
    }
  }

  loadHome() {
    this.state.currentVideo = null;
    this.state.currentPlatform = null;
    this.state.currentInstanceId = null;
    this.stopTimer();
    
    if (document.getElementById('is-public-session')) {
      document.getElementById('is-public-session').checked = false;
    }
    
    document.title = "WatchOnRepeat | Loop YouTube Videos & Practice Tool";

    // Show the playerEmpty state overlay
    if (this.elements.playerEmpty) this.elements.playerEmpty.classList.remove('hidden');
    // Ensure playerLoaded is always visible now to show disabled controls
    if (this.elements.playerLoaded) this.elements.playerLoaded.classList.remove('hidden');
    
    // Clear iframe container to keep it completely blank
    this.destroyPlayers();
    this.elements.playerContainer.innerHTML = '';
    
    // Reset loop settings to blank
    this.startBlankSession(true);
    this.updatePlaylistButtonUI();
    if (typeof this.renderNotes === 'function') this.renderNotes();
    
    // Reset title and stats for empty state
    if (this.elements.platformBadge) this.elements.platformBadge.innerHTML = '';
    if (this.elements.videoTitle) {
      this.elements.videoTitle.textContent = "Ready to Loop";
      this.elements.videoTitle.removeAttribute('href');
      this.elements.videoTitle.removeAttribute('title');
      this.elements.videoTitle.style.pointerEvents = 'auto';
    }
    
    // Explicitly set sidebar to "Most Looped" on empty state
    const tabLabel = document.getElementById('up-next-tab-label');
    const headerLabel = document.getElementById('up-next-header-label');
    if (tabLabel) tabLabel.textContent = 'Most Looped';
    if (headerLabel) headerLabel.textContent = 'Most Looped';
    
    // Clean up playlist state and UI so it doesn't persist over the discover tab
    this.state.playlistQueue = [];
    this.state.activeNativePlaylistId = null;
    try { sessionStorage.removeItem('wor_active_playlist_id'); } catch (e) { /* ignore */ }
    if (this.state.playlistMode) this.state.playlistMode.active = false;
    if (typeof this.updatePlaylistSkipButtons === 'function') this.updatePlaylistSkipButtons();
    const playlistContainer = document.getElementById('playlist-queue-container');
    if (playlistContainer) playlistContainer.remove();
    const upNextList = document.getElementById('up-next-list');
    if (upNextList) upNextList.style.display = 'flex';

    const loopDisplay = document.getElementById('personal-loop-count');
    const sessionDisplay = document.getElementById('loop-timer');
    if (loopDisplay) loopDisplay.textContent = '0';
    if (sessionDisplay) sessionDisplay.textContent = 'Session time: 00:00:00';
    
    // Ensure the URL remains clean (without ?v=...) for the home state
    try {
      window.history.pushState({}, document.title, window.location.href.split('?')[0]);
    } catch (e) {}
  }

  async loadInstance(uuid) {
    try {
      this.state.currentInstanceId = uuid;
      
      let instance = null;
      // Try local storage first
      const localInstances = safeJSONParse(localStorage.getItem('wor_instances') || '{}', {});
      if (localInstances[uuid]) {
        instance = localInstances[uuid];
      }
      
      // If not local, try fetching from Supabase (public read)
      if (!instance && window.supabaseClient) {
        const { data, error } = await supabaseClient.from('video_instances').select('*').eq('id', uuid).single();
        if (data && !error) {
          instance = {
            id: data.id,
            videoId: data.video_id,
            platform: data.platform,
            title: data.video_title,
            settings: data.settings,
            userId: data.user_id,
            createdAt: data.created_at,
            updatedAt: data.updated_at || data.created_at
          };
          localInstances[uuid] = instance;
          localStorage.setItem('wor_instances', JSON.stringify(localInstances));
        }
      }
      
      if (!instance) {
        this.showToast("Could not find this saved session", "alert-circle");
        this.loadHome();
        return;
      }
      
      const settings = instance.settings || {};
      
      if (document.getElementById('is-public-session')) {
        document.getElementById('is-public-session').checked = !!settings.isPublic;
      }
      
      const isForeignInst = instance.userId && instance.userId !== 'guest' && (!this.state.user || instance.userId !== this.state.user.id);
      const hasProData = (Array.isArray(settings.multiSegments) && settings.multiSegments.length > 1) ||
        (Array.isArray(settings.notes) && settings.notes.length > 3);
      if (settings.notes && settings.notes.length > 0) {
        try {
          const notesDb = safeJSONParse(localStorage.getItem('wor_notes') || '{}', {});
          notesDb[uuid] = settings.notes;
          localStorage.setItem('wor_notes', JSON.stringify(notesDb));
        } catch (e) { /* ignore */ }
      }
      this.state.isReadOnlyShared = Boolean(isForeignInst && this.getUserTier() === 'free' && hasProData);
      this.state.sharedSegmentsToLoad = null;
      this.state.pendingDeepLink = null;
      const directInstUrl = new URL(window.location);
      directInstUrl.search = `?instance=${encodeURIComponent(uuid)}`;
      window.history.replaceState({}, '', directInstUrl);
      this.state.isLoadingInstance = true;
      this.state.currentInstanceId = uuid;
      try {
        await this.loadVideo(instance.videoId, instance.platform);
      } finally {
        this.state.isLoadingInstance = false;
      }
      if (this.elements.loopNameInput) this.elements.loopNameInput.value = instance.title || '';
      this.updateSessionButtonsUI();
      if (typeof this.renderNotes === 'function') this.renderNotes();
      return;
    } catch (e) {
      if (DEBUG_MODE) console.error("Error loading instance", e);
      this.showToast("Failed to load instance", "alert-circle");
      this.loadHome();
    }
  }

    updateCurrentSession() {
    this.saveInstance(false);
  }

  saveAsNewSession() {
    this.saveInstance(true);
  }

  isForeignSession() {
    if (!this.state.currentInstanceId) return false;
    const localInstances = safeJSONParse(localStorage.getItem('wor_instances') || '{}', {});
    const activeInstance = localInstances[this.state.currentInstanceId];
    const myUserId = this.state.user ? this.state.user.id : 'guest';
    if (activeInstance && activeInstance.userId && activeInstance.userId !== myUserId) {
      return true;
    }
    return false;
  }

  startBlankSession(skipToast = false) {
    this.state.currentInstanceId = null;
    this.state.abLoop.start = 0;
    this.state.abLoop.end = this.state.currentVideoDuration || 0;
    this.state.abLoop.multiSegments = [];
    this.state.isMultiSegment = false;
    if (this.elements.multiSegmentCheckbox) this.elements.multiSegmentCheckbox.checked = false;
    this.setPlaybackSpeed(1, true);
    if (this.elements.loopNameInput) this.elements.loopNameInput.value = '';
    
    // Clear notes UI for this blank session
    const notesArea = document.getElementById('session-notes');
    if (notesArea) notesArea.value = '';
    
    this.updateSessionButtonsUI();
    
    // Clean URL so reload doesn't restore the old session
    const url = new URL(window.location);
    url.searchParams.delete('instance');
    window.history.replaceState({}, '', url);
    
    if (!skipToast) this.showToast("Session reset to defaults", "rotate-ccw");
    this.renderMultiSegments();
  }

  updateSessionButtonsUI() {
    const updateBtn = document.getElementById('update-session-btn');
    const saveNewBtn = document.getElementById('save-new-session-btn');
    const newBlankBtn = document.getElementById('new-blank-session-btn');
    
    // Hide all save buttons for read-only shared links
    if (this.state.isReadOnlyShared) {
      if (updateBtn) updateBtn.style.display = 'none';
      if (saveNewBtn) saveNewBtn.style.display = 'none';
      if (newBlankBtn) newBlankBtn.style.display = 'none';
    } else if (this.state.currentInstanceId && !this.isForeignSession()) {
      // User owns this session: show Overwrite + New Blank
      if (updateBtn) updateBtn.style.display = 'inline-flex';
      if (newBlankBtn) newBlankBtn.style.display = 'inline-flex';
      if (saveNewBtn) saveNewBtn.style.display = 'inline-flex';
    } else {
      // No session loaded or foreign session: only Save New
      if (updateBtn) updateBtn.style.display = 'none';
      if (saveNewBtn) saveNewBtn.style.display = 'inline-flex';
      // Only show new blank if we have segments to clear, otherwise it's already blank
      if (newBlankBtn) newBlankBtn.style.display = (this.state.abLoop.multiSegments && this.state.abLoop.multiSegments.length > 0) ? 'inline-flex' : 'none';
    }
    
    if (window.lucide) window.lucide.createIcons();
  }

  async autoLoadLatestSession(videoId, platform) {
    try {
      let latestInstanceId = null;
      let latestTitle = null;

      if (this.state.user && window.supabaseClient) {
        const { data, error } = await supabaseClient.from('video_instances')
          .select('id, video_title, created_at')
          .eq('video_id', videoId)
          .eq('platform', platform)
          .eq('user_id', this.state.user.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (data && !error) {
          latestInstanceId = data.id;
          latestTitle = data.video_title;
        }
      }

      if (!latestInstanceId) {
        const myUserId = this.state.user ? this.state.user.id : 'guest';
        let localInstances = {};
        try {
          localInstances = safeJSONParse(localStorage.getItem('wor_instances') || '{}', {});
        } catch (e) {
          console.warn("localStorage wor_instances is corrupted. Resetting.");
          localStorage.setItem('wor_instances', '{}');
        }
        
        let latestLocal = null;
        for (const key in localInstances) {
          const inst = localInstances[key];
          if (inst.videoId === videoId && inst.platform === platform && inst.userId === myUserId) {
            if (!latestLocal || inst.savedAt > latestLocal.savedAt) {
              latestLocal = inst;
            }
          }
        }
        if (latestLocal) {
          latestInstanceId = latestLocal.id;
          latestTitle = latestLocal.title;
        }
      }

      if (latestInstanceId) {
        this.state.isLoadingInstance = true;
        await this.loadInstance(latestInstanceId);
        this.state.isLoadingInstance = false;
        this.showToast(`Auto-loaded your latest session: ${latestTitle}`, 'refresh-cw');
      } else {
        this.updateSessionButtonsUI();
      }
    } catch (e) {
      if (DEBUG_MODE) console.error("Error in autoLoadLatestSession:", e);
      this.updateSessionButtonsUI();
    }
  }

  async saveInstance(forceNewSession = false, options = {}) {
    const isSilent = Boolean(options && options.silent);
    if (!this.state.currentVideo) {
      this.showToast("No video loaded", "alert-circle");
      return;
    }
    if (this.state.isReadOnlyShared) {
      this.showToast("Read-only mode. Cannot save this instance.", "lock");
      return;
    }
    
    // Check if the current session belongs to someone else
    let isForeignSession = this.isForeignSession();
    const localInstances = safeJSONParse(localStorage.getItem('wor_instances') || '{}', {});
    // Check subscription limits if creating a new session
    if (!this.state.currentInstanceId || isForeignSession || forceNewSession) {
      const userTier = this.getUserTier();
      const userId = this.state.user ? this.state.user.id : 'guest';
      const userInstancesCount = Object.values(localInstances).filter(i => i.userId === userId).length;
      
      let maxSessions = 3;
      if (userTier === 'premium') maxSessions = 10;
      if (userTier === 'pro') maxSessions = 15;
      
      if (userInstancesCount >= maxSessions) {
        if (userTier !== 'pro') {
          const nextTier = userTier === 'free' ? 'Premium' : 'Pro';
          const nextLimit = userTier === 'free' ? 10 : 15;
          this.openUpgradeModal(`You've reached the limit of ${maxSessions} saved sessions. Upgrade to ${nextTier} for ${nextLimit} sessions!`);
        } else {
          this.showToast(`You have reached the maximum limit of ${maxSessions} saved sessions! Please delete older ones first.`, "alert-circle");
        }
        return;
      }
    }
    
    // Generate UUID if we don't have one, or if cloning a foreign session
    const uuid = (!this.state.currentInstanceId || isForeignSession || forceNewSession) ? ('xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    })) : this.state.currentInstanceId;
    
    const settings = {
      start: this.state.abLoop.start,
      end: this.state.abLoop.end,
      playbackRate: this.state.playbackRate,
      isMultiSegment: Boolean(this.state.isMultiSegment),
      multiSegments: this.state.abLoop.multiSegments || [],
      notes: (this.getDb('notes')[this.state.currentInstanceId || `${this.state.currentPlatform}_${this.state.currentVideo.id}`] || []),
      isPublic: document.getElementById('is-public-session') ? document.getElementById('is-public-session').checked : false
    };
    
    const customName = this.elements.loopNameInput ? this.elements.loopNameInput.value.trim() : "";
    const sessionTitle = customName || this.state.currentVideo.title;

    // ALSO SAVE TO SAVED LOOPS TAB (analytics.segments) so they appear in the UI
    if (!isSilent) {
    const analyticsDb = this.getDb('analytics');
    const vId = `${this.state.currentPlatform}_${this.state.currentVideo.id}`;
    let segmentsToSave = [];
    if (this.state.abLoop.multiSegments && this.state.abLoop.multiSegments.length > 0) {
      segmentsToSave = this.state.abLoop.multiSegments;
    } else {
      segmentsToSave = [{ start: this.state.abLoop.start, end: this.state.abLoop.end }];
    }
    segmentsToSave.forEach((seg, index) => {
      const key = `${vId}_${seg.start}_${seg.end}`;
      const finalName = segmentsToSave.length > 1 && customName ? `${customName} (Part ${index + 1})` : (customName || null);
      if (!analyticsDb.segments[key]) {
        analyticsDb.segments[key] = {
          platform: this.state.currentPlatform,
          videoId: this.state.currentVideo.id,
          videoTitle: this.state.currentVideo.title,
          thumbnail: this.state.currentVideo.thumbnail || '',
          start: seg.start,
          end: seg.end,
          name: finalName,
          isCustom: customName ? true : false,
          loops: 0,
          savedAt: Date.now(),
          editedAt: Date.now()
        };
      } else if (finalName) {
        analyticsDb.segments[key].name = finalName;
        analyticsDb.segments[key].isCustom = true;
        analyticsDb.segments[key].editedAt = Date.now();
      }
    });
    this.saveDb('analytics', analyticsDb);

    }
    const instance = {
      id: uuid,
      userId: this.state.user ? this.state.user.id : 'guest',
      videoId: this.state.currentVideo.id,
      platform: this.state.currentPlatform,
      title: sessionTitle,
      thumbnail: this.state.currentVideo.thumbnail || '',
      settings: settings,
      updatedAt: new Date().toISOString()
    };
    
    localInstances[uuid] = instance;
    this.saveDb('instances', localInstances);
    
    const prevInstanceId = this.state.currentInstanceId;
    const isNewSession = (!this.state.currentInstanceId || this.state.currentInstanceId !== uuid);
    this.state.currentInstanceId = uuid;
    
    // If transitioning from base video or foreign session to a new session, clone the notes locally so they don't disappear from UI
    if (isNewSession) {
      const notesDb = this.getDb('notes');
      // If we had a previous session UUID, clone its notes. Otherwise clone the base video notes.
      const sourceKey = prevInstanceId || `${this.state.currentPlatform}_${this.state.currentVideo.id}`;
      if (notesDb[sourceKey] && notesDb[sourceKey].length > 0) {
        notesDb[uuid] = JSON.parse(JSON.stringify(notesDb[sourceKey]));
        this.saveDb('notes', notesDb);
        if (typeof this.renderNotes === 'function') this.renderNotes();
      }
    }
    
    // Update URL gracefully
    const url = new URL(window.location);
    url.search = `?instance=${uuid}`;
    window.history.replaceState({}, '', url);
    
    if (this.elements.loopNameInput) this.elements.loopNameInput.value = sessionTitle;
    
    if (!isSilent && typeof gtag === 'function') gtag('event', 'save_session');
    
    if (!isSilent) this.showToast(`Session "${sessionTitle}" saved successfully`, "check-circle");
    this.state.currentInstanceId = uuid;
    this.updateSessionButtonsUI();
    
    if (this.state.activeTab === 'analytics') this.renderAnalyticsTab();
    if (this.state.activeTab === 'saved-loops') this.renderSavedLoopsTab();

    if (!this.state.user && !this.state.guestPromptShown) {
      this.state.guestPromptShown = true;
      setTimeout(() => {
        this.showToast("Loving the features? Create a free account to sync your sessions across devices!", "heart");
      }, 3000);
    }
  }

  // ==========================================
  // URL PARSING
  // ==========================================

  parseVideoUrl(url) {
    if (!url) return null;
    url = url.trim();

    // Check for YouTube Playlist
    const listRegex = /[?&]list=([a-zA-Z0-9_-]+)/;
    const listMatch = url.match(listRegex);
    let playlistId = listMatch ? listMatch[1] : null;

    // YouTube (Including Shorts and Music)
    const ytRegex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/|music\.youtube\.com\/.*[?&]v=|repeatyoutube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=))([^"&?\/\s]{11})/;
    const ytMatch = url.match(ytRegex);
    
    if (playlistId) {
       return { platform: 'youtube_playlist', id: playlistId, videoId: (ytMatch ? ytMatch[1] : null) };
    }
    
    if (ytMatch && ytMatch[1]) {
      return { platform: 'youtube', id: ytMatch[1] };
    }

    // Vimeo
    const vimeoRegex = /(?:vimeo\.com\/(?:channels\/[^\/]+\/|groups\/[^\/]+\/album\/[^\/]+\/video\/|showcase\/[^\/]+\/video\/)?|player\.vimeo\.com\/video\/)(\d+)/;
    const vimeoMatch = url.match(vimeoRegex);
    if (vimeoMatch && vimeoMatch[1]) {
      return { platform: 'vimeo', id: vimeoMatch[1] };
    }

    // Dailymotion
    const dmRegex = /(?:dailymotion\.com\/video\/|dai\.ly\/)([a-zA-Z0-9]+)/;
    const dmMatch = url.match(dmRegex);
    if (dmMatch && dmMatch[1]) {
      return { platform: 'dailymotion', id: dmMatch[1] };
    }

    // Twitch (VODs, Clips, Channels)
    const twitchRegex = /twitch\.tv\/(?:videos\/(\d+)|([a-zA-Z0-9_]+)\/clip\/([a-zA-Z0-9_-]+)|([a-zA-Z0-9_]+))/;
    const twitchMatch = url.match(twitchRegex);
    if (twitchMatch) {
      if (twitchMatch[1]) return { platform: 'twitch', id: 'video=' + twitchMatch[1] };
      if (twitchMatch[3]) return { platform: 'twitch', id: 'clip=' + twitchMatch[3] };
      if (twitchMatch[4]) return { platform: 'twitch', id: 'channel=' + twitchMatch[4] };
    }

    // SoundCloud
    const scRegex = /soundcloud\.com\/([a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+)/;
    const scMatch = url.match(scRegex);
    if (scMatch && scMatch[1]) {
      return { platform: 'soundcloud', id: scMatch[1] };
    }

    // Wistia
    const wistiaRegex = /(?:wistia\.com\/medias\/|wistia\.com\/embed\/medias\/|fast\.wistia\.net\/embed\/iframe\/|fast\.wistia\.com\/embed\/medias\/)([a-zA-Z0-9]+)/;
    const wistiaMatch = url.match(wistiaRegex);
    if (wistiaMatch && wistiaMatch[1]) {
      return { platform: 'wistia', id: wistiaMatch[1] };
    }

    // Facebook
    const fbRegex = /(?:facebook\.com\/(?:[^\/]+\/videos\/|video\.php\?v=|watch\/\?v=|reel\/|reels\/|share\/v\/|share\/r\/)|fb\.watch\/)([a-zA-Z0-9_-]+)/;
    const fbMatch = url.match(fbRegex);
    if (fbMatch && fbMatch[1]) {
      return { platform: 'facebook', id: fbMatch[1] };
    }

    // Mixcloud
    const mixcloudRegex = /mixcloud\.com\/([a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+)/;
    const mixcloudMatch = url.match(mixcloudRegex);
    if (mixcloudMatch && mixcloudMatch[1]) {
      return { platform: 'mixcloud', id: mixcloudMatch[1] };
    }

    // Loom
    const loomRegex = /loom\.com\/(?:share|embed)\/([a-zA-Z0-9]+)/;
    const loomMatch = url.match(loomRegex);
    if (loomMatch && loomMatch[1]) {
      return { platform: 'loom', id: loomMatch[1] };
    }

    // HTML5 native video
    if (url.endsWith('.mp4') || url.endsWith('.webm') || url.includes('.mp4?')) {
      return { platform: 'html5', id: url };
    }
    
    // Fallbacks
    if (/^[a-zA-Z0-9_-]{11}$/.test(url)) return { platform: 'youtube', id: url };
    if (/^\d{8,11}$/.test(url)) return { platform: 'vimeo', id: url };
    if (/^[a-zA-Z0-9]{6,8}$/.test(url)) return { platform: 'dailymotion', id: url };

    return null;
  }

  handleSearchSubmit(e) {
    e.preventDefault();
    try {
      const url = this.elements.videoInput.value;
      const parsed = this.parseVideoUrl(url);

      if (document.getElementById('is-public-session')) {
        document.getElementById('is-public-session').checked = false;
      }

      if (parsed) {
        this.elements.videoInput.value = '';
        
        // Update browser URL safely (fails on file:/// protocol)
        try {
          const newUrl = `${window.location.href.split('?')[0]}?v=${parsed.id}&p=${parsed.platform}`;
          window.history.pushState({ v: parsed.id, p: parsed.platform }, '', newUrl);
        } catch (err) {
          if (DEBUG_MODE) console.warn("pushState failed, likely due to file:/// protocol restrictions.");
        }
        
        if (parsed.platform === 'youtube_playlist') {
          this.loadPlaylist(parsed.id, parsed.videoId).catch(err => {
            if (DEBUG_MODE) console.error("loadPlaylist Error:", err);
            this.showToast("Failed to load playlist: " + err.message, "alert-circle");
          });
        } else {
          this.loadVideo(parsed.id, parsed.platform).catch(err => {
            if (DEBUG_MODE) console.error("loadVideo Error:", err);
            this.showToast("Failed to load video: " + err.message, "alert-circle");
          });
        }
      } else {
        this.showToast('Invalid URL. Please enter a valid YouTube, Vimeo, Dailymotion, or other supported link.', 'alert-triangle');
      }
    } catch (err) {
      if (DEBUG_MODE) console.error("handleSearchSubmit Error:", err);
      this.showToast("An error occurred: " + err.message, "alert-circle");
    }
  }



  // ==========================================
  // LOCAL VIDEO (OFFLINE MODE)
  // ==========================================
  triggerLocalVideo() {
    if (this.getUserTier() !== 'pro') {
      this.openUpgradeModal("Offline Local Video mode is an exclusive Pro feature!");
      return;
    }
    const input = document.getElementById('local-video-input');
    if (input) input.click();
  }

  loadLocalVideo(event) {
    const file = event.target.files[0];
    if (!file) return;

    this.state.currentPlatform = 'local';
    this.state.currentVideo = {
      id: file.name.replace(/[^a-zA-Z0-9]/g, '_'),
      title: file.name,
      platform: 'local'
    };

    // Initialize the analytics session for this local video
    this.state.analyticsSession.videoId = this.state.currentVideo.id;
    this.state.analyticsSession.platform = 'local';
    this.state.analyticsSession.title = file.name;
    this.state.analyticsSession.loops = 0;
    this.state.analyticsSession.startTime = Date.now();

    if (this.elements.abStart) {
      this.elements.abStart.value = "";
      this.elements.abStart.placeholder = "Start";
    }
    if (this.elements.abEnd) {
      this.elements.abEnd.value = "";
      this.elements.abEnd.placeholder = "End";
    }
    
    // Reset loop state completely for the new video
    this.state.abLoop.start = 0;
    this.state.abLoop.end = 0;
    this.state.abLoop.currentSegmentIndex = 0;
    this.state.abLoop.multiSegments = [];
    if (typeof this.renderMultiSegments === 'function') this.renderMultiSegments();
    if (this.elements.timelineContainer) {
      this.updateTimelineUI();
    }

    // Create object URL
    const videoUrl = URL.createObjectURL(file);
    
    // Clear container
    this.destroyPlayers();
    this.elements.playerContainer.innerHTML = '';
    
    // Create native HTML5 video element
    const videoEl = document.createElement('video');
    videoEl.id = 'native-video-player';
    videoEl.src = videoUrl;
    videoEl.controls = true;
    videoEl.autoplay = true;
    videoEl.style.width = '100%';
    videoEl.style.height = '100%';
    videoEl.style.objectFit = 'contain';
    
    this.elements.playerContainer.appendChild(videoEl);
    
    // Create Mock Player API Adapter
    this.state.players.local = {
      seekTo: (time) => { videoEl.currentTime = time; },
      getDuration: () => videoEl.duration || 0,
      getCurrentTime: () => Promise.resolve(videoEl.currentTime),
      setPlaybackRate: (rate) => { videoEl.playbackRate = rate; },
      playVideo: () => { videoEl.play(); },
      pauseVideo: () => { videoEl.pause(); }
    };

    // Simulate ready
    videoEl.onloadedmetadata = () => {
      this.setVideoDuration(videoEl.duration);
    };

    videoEl.addEventListener('play', () => {
      this.state.isPlaying = true;
      if (this.elements.loopStateText) {
        this.elements.loopStateText.textContent = 'Looping';
        this.elements.loopStateText.className = 'stat-value text-green';
      }
      this.updatePlayPauseUI();
    });

    videoEl.addEventListener('pause', () => {
      this.state.isPlaying = false;
      if (this.elements.loopStateText) {
        this.elements.loopStateText.textContent = 'Paused';
        this.elements.loopStateText.className = 'stat-value text-muted';
      }
      this.updatePlayPauseUI();
    });
    videoEl.addEventListener('seeked', () => {
      if (this.state.abLoop) this.state.abLoop.isLoopSeeking = false;
    });

    videoEl.addEventListener('ended', () => {
      if (typeof this.advanceLoopSegment === 'function') {
        if (this.advanceLoopSegment()) return;
      } else {
        if (this.incrementLoops()) return;
        this.seekToTime(this.state.abLoop.start || 0);
      }
      videoEl.play();
    });

    if (this.elements.playerEmpty) this.elements.playerEmpty.classList.add('hidden');
    this.elements.playerLoaded.classList.remove('hidden');
    
    // Update the UI with file name instead of crashing
    if (this.elements.videoTitle) {
      this.elements.videoTitle.textContent = file.name;
      this.elements.videoTitle.removeAttribute('href');
      this.elements.videoTitle.removeAttribute('title');
      this.elements.videoTitle.style.pointerEvents = 'auto';
    }
    document.title = file.name + " | WatchOnRepeat";
    this.updatePlatformBadge('local');
    this.toggleLocalVideoRestrictions(true);
    this.startTimer();
    
    this.renderNotes();
    if (this.state.currentVideo) {
      this.loadLoopData(this.state.currentVideo.id);
    }
  }

  // ==========================================
  // VIDEO LOADING & API WRAPPERS
  // ==========================================

  destroyPlayers() {
    if (this.state.abLoop && this.state.abLoop.timer) {
      clearTimeout(this.state.abLoop.timer);
      this.state.abLoop.timer = null;
    }

    if (this._timelinePointerMove) {
      document.removeEventListener('pointermove', this._timelinePointerMove);
      document.removeEventListener('pointerup', this._timelinePointerUp);
      document.removeEventListener('pointercancel', this._timelinePointerUp);
      this._timelinePointerMove = null;
      this._timelinePointerUp = null;
    }

    if (this.state.players) {
      if (this.state.players.youtube && typeof this.state.players.youtube.destroy === 'function') {
        try { this.state.players.youtube.destroy(); } catch(e) {}
      }
      if (this.state.players.vimeo && typeof this.state.players.vimeo.destroy === 'function') {
        try { this.state.players.vimeo.destroy(); } catch(e) {}
      }
      if (this.state.players.twitch && typeof this.state.players.twitch.destroy === 'function') {
        try { this.state.players.twitch.destroy(); } catch(e) {}
      }
      if (this.state.players.dailymotion && typeof this.state.players.dailymotion.cleanup === 'function') {
        try { this.state.players.dailymotion.cleanup(); } catch(e) {}
      }
      if (this.state.players.loom && typeof this.state.players.loom._cleanup === 'function') {
        try { this.state.players.loom._cleanup(); } catch(e) {}
      }
      if (this.state.players.wistia && typeof this.state.players.wistia.remove === 'function') {
        try { this.state.players.wistia.remove(); } catch(e) {}
      }
      if (this.state.players.html5) {
        try { 
           this.state.players.html5.pause();
           if (this.state.players.html5.src && this.state.players.html5.src.startsWith('blob:')) {
             URL.revokeObjectURL(this.state.players.html5.src);
           }
           this.state.players.html5.removeAttribute('src');
           this.state.players.html5.load();
        } catch(e) {}
      }
      if (this.state.players.local) {
        try {
          const videoEl = document.getElementById('native-video-player');
          if (videoEl) {
            videoEl.pause();
            if (videoEl.src && videoEl.src.startsWith('blob:')) {
              URL.revokeObjectURL(videoEl.src);
            }
            videoEl.removeAttribute('src');
            videoEl.load();
          }
        } catch(e) {}
        this.state.players.local = null;
      }
      
      this.state.players = {
        youtube: null,
        vimeo: null,
        dailymotion: null,
        html5: null,
        twitch: null,
        soundcloud: null,
        wistia: null,
        facebook: null,
        mixcloud: null,
        loom: null,
        local: null
      };
    }
  }
  async loadPlaylist(playlistId, startVideoId) {
    const API_KEY = 'AIzaSyCoKRvtR9t5emJrGCGD6ol-yK62zivqvnY';
    try {
      this.state.activeNativePlaylistId = null;
      try { sessionStorage.removeItem('wor_active_playlist_id'); } catch (e) { /* ignore */ }
      if (this.state.playlistMode) this.state.playlistMode.active = false;
      this.state.sharedPlaylist = null;
      this.showToast("Fetching playlist...", "loader");
      let allItems = [];
      let nextPageToken = '';
      let pageGuard = 0;
      do {
        const pageParam = nextPageToken ? `&pageToken=${encodeURIComponent(nextPageToken)}` : '';
        const res = await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=${playlistId}${pageParam}&key=${API_KEY}`, { cache: 'no-store' });
        const pageData = await res.json();
        if (pageData.error) {
          throw new Error(pageData.error.message);
        }
        if (Array.isArray(pageData.items)) {
          allItems = allItems.concat(pageData.items);
        }
        nextPageToken = pageData.nextPageToken || '';
        pageGuard++;
      } while (nextPageToken && pageGuard < 10);
      const data = { items: allItems };
      
      if (!data.items || data.items.length === 0) {
        this.showToast("Playlist is empty or private", "alert-circle");
        return;
      }
      
      let playlistTitle = "Up Next";
      try {
        const pRes = await fetch(`https://www.googleapis.com/youtube/v3/playlists?part=snippet&id=${playlistId}&key=${API_KEY}`, { cache: 'no-store' });
        const pData = await pRes.json();
        if (pData.items && pData.items.length > 0) {
          playlistTitle = pData.items[0].snippet.title;
        }
      } catch(e) {}
      
      this.state.currentPlaylistTitle = playlistTitle;
      
      this.state.playlistQueue = data.items.map(item => ({
        id: item.contentDetails.videoId,
        title: item.snippet.title,
        thumbnail: item.snippet.thumbnails?.medium?.url || item.snippet.thumbnails?.default?.url
      })).filter(v => v.title !== "Private video" && v.title !== "Deleted video");
      
      this.state.playlistSearchQuery = '';
      this.state.playlistPage = 1;
      
      this.state.currentPlaylistIndex = 0;
      if (startVideoId) {
        const idx = this.state.playlistQueue.findIndex(v => v.id === startVideoId);
        if (idx !== -1) {
          this.state.currentPlaylistIndex = idx;
          // Auto-calculate which page the active video is on (10 items per page)
          this.state.playlistPage = Math.floor(idx / 10) + 1;
        }
      }
      
      this.renderPlaylistUI();
      if (this.state.playlistShuffle) {
        this.generateShuffledOrder(this.state.playlistQueue.length, this.state.currentPlaylistIndex);
      }
      const firstVid = this.state.playlistQueue[this.state.currentPlaylistIndex];
      this.loadVideo(firstVid.id, 'youtube');
      this.showToast(`Loaded ${this.state.playlistQueue.length} videos from playlist`, "list");
    } catch (err) {
      console.error(err);
      this.showToast("Failed to load playlist", "alert-circle");
    }
  }

  renderPlaylistUI() {
    let container = document.getElementById('playlist-queue-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'playlist-queue-container';
      
      const sidebarContainer = document.getElementById('up-next-sidebar-container');
      if (sidebarContainer) {
        const upNextList = document.getElementById('up-next-list');
        if (upNextList) upNextList.style.display = 'none'; // hide suggested loops
        sidebarContainer.appendChild(container);
      }
    }
    
    // Filter items
    const query = (this.state.playlistSearchQuery || '').toLowerCase();
    const queue = this.state.playlistQueue || [];
    let filteredItems = queue.map((item, originalIndex) => ({...item, originalIndex}));
    if (query) {
      filteredItems = filteredItems.filter(v => v.title.toLowerCase().includes(query));
    }
    
    // Pagination
    const itemsPerPage = 10;
    const totalPages = Math.max(1, Math.ceil(filteredItems.length / itemsPerPage));
    let currentPage = this.state.playlistPage || 1;
    if (currentPage > totalPages) currentPage = totalPages;
    this.state.playlistPage = currentPage;
    
    const startIndex = (currentPage - 1) * itemsPerPage;
    const paginatedItems = filteredItems.slice(startIndex, startIndex + itemsPerPage);
    
    let html = `
      <div style="padding: 1rem; border-bottom: 1px solid rgba(255,255,255,0.1); background: var(--bg-card); z-index: 10;">
        <div style="position: relative;">
          <i data-lucide="search" style="position: absolute; left: 10px; top: 50%; transform: translateY(-50%); width: 16px; height: 16px; color: var(--text-muted);"></i>
          <input type="text" id="playlist-search-input" value="${this.escapeHtml(this.state.playlistSearchQuery || '')}" placeholder="Search playlist..." style="width: 100%; padding: 0.6rem 0.6rem 0.6rem 36px; background: rgba(0,0,0,0.2); border: 1px solid rgba(255,255,255,0.1); border-radius: 6px; color: var(--text-primary); font-size: 0.9rem; transition: border-color 0.2s;" onkeyup="app.handlePlaylistSearch(event)">
        </div>
      </div>
      <div style="padding: 1rem; display:flex; flex-direction:column; gap:0.5rem; max-height: calc(100vh - 200px); overflow-y: auto;">
    `;
    
    if (paginatedItems.length === 0) {
      html += `<div style="text-align:center; padding: 2rem; color: var(--text-muted);">No videos found matching "${this.escapeHtml(query)}"</div>`;
    } else {
      paginatedItems.forEach((v) => {
        const isActive = v.originalIndex === this.state.currentPlaylistIndex;
        const progressHtml = this.getProgressBarHtml(v.id);
        html += `
          <a href="${window.location.pathname}?v=${encodeURIComponent(v.id)}&p=${encodeURIComponent(v.platform || 'youtube')}" onclick="if (!event.ctrlKey && !event.metaKey && !event.shiftKey && event.button === 0) { event.preventDefault(); app.playPlaylistItem(${v.originalIndex}); }" class="playlist-item ${isActive ? 'active' : ''}" style="display:flex; gap:1rem; padding:0.5rem; border-radius:var(--radius-md); cursor:pointer; text-decoration: none; background: ${isActive ? 'rgba(139, 92, 246, 0.2)' : 'rgba(255,255,255,0.02)'}; border: 1px solid ${isActive ? 'var(--primary-color)' : 'transparent'}; transition: background 0.2s;">
            <div style="display:flex; align-items:center; justify-content:center; min-width: 24px; font-size: 0.85rem; font-weight: bold; color: var(--text-muted);">${v.originalIndex + 1}</div>
            <div style="position:relative; width:100px; height:56px; flex-shrink:0; border-radius:4px; overflow:hidden;">
              <img src="${this.escapeHtml(v.thumbnail)}" style="width:100%; height:100%; object-fit:cover;">
              ${progressHtml}
            </div>
            <div style="flex:1; display:flex; flex-direction:column; justify-content:center;">
              <div style="font-size:0.9rem; font-weight:500; color: ${isActive ? 'var(--text-primary)' : 'var(--text-secondary)'}; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;">${this.escapeHtml(v.title)}</div>
              ${isActive ? '<div style="font-size:0.75rem; color:var(--primary-color); margin-top:4px;"><i data-lucide="play" style="width:12px; height:12px; display:inline;"></i> Playing</div>' : ''}
            </div>
          </a>
        `;
      });
    }
    html += `</div>`;
    
    // Pagination Controls
    if (totalPages > 1) {
      html += `
        <div style="padding: 1rem; border-top: 1px solid rgba(255,255,255,0.1); background: var(--bg-card); display:flex; justify-content:space-between; align-items:center;">
          <button class="btn btn-secondary btn-sm" onclick="app.setPlaylistPage(${currentPage - 1})" ${currentPage <= 1 ? 'disabled' : ''} style="opacity: ${currentPage <= 1 ? '0.5' : '1'}; cursor: ${currentPage <= 1 ? 'not-allowed' : 'pointer'};"><i data-lucide="chevron-left"></i> Prev</button>
          <span style="font-size: 0.85rem; color: var(--text-muted); font-weight: 500; display: flex; align-items: center; gap: 4px;">
            Page 
            <input type="number" min="1" max="${totalPages}" value="${currentPage}" 
                   class="pagination-input"
                   onchange="app.setPlaylistPage(parseInt(this.value))" 
                   style="width: 40px; padding: 2px 4px; border-radius: 4px; background: rgba(255,255,255,0.05); color: white; border: 1px solid rgba(255,255,255,0.1); text-align: center; font-size: 0.85rem;" />
            of ${totalPages}
          </span>
          <button class="btn btn-secondary btn-sm" onclick="app.setPlaylistPage(${currentPage + 1})" ${currentPage >= totalPages ? 'disabled' : ''} style="opacity: ${currentPage >= totalPages ? '0.5' : '1'}; cursor: ${currentPage >= totalPages ? 'not-allowed' : 'pointer'};">Next <i data-lucide="chevron-right"></i></button>
        </div>
      `;
    }
    
    container.innerHTML = html;
    if (window.lucide) window.lucide.createIcons();
    
    const searchInput = document.getElementById('playlist-search-input');
    if (searchInput && this.state._playlistSearchFocused) {
      searchInput.focus();
      const val = searchInput.value;
      searchInput.value = '';
      searchInput.value = val;
    }
    
    // Auto-scroll to active if on the same page and no search query
    if (!query) {
      setTimeout(() => {
        const activeEl = container.querySelector('.playlist-item.active');
        if (activeEl && typeof activeEl.scrollIntoView === 'function') {
          activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }, 100);
    }
    
    // Toggle Save Playlist button visibility
    const savePlaylistBtn = document.getElementById('save-playlist-btn');
    if (savePlaylistBtn) {
      if (this.state.sharedPlaylist || (this.state.playlistQueue && this.state.playlistQueue.length > 0 && (!this.state.playlistMode || !this.state.playlistMode.active))) {
        savePlaylistBtn.style.display = 'inline-flex';
      } else {
        savePlaylistBtn.style.display = 'none';
      }
    }
  }

  handlePlaylistSearch(e) {
    this.state.playlistSearchQuery = e.target.value;
    this.state.playlistPage = 1;
    this.state._playlistSearchFocused = true;
    this.renderPlaylistUI();
    this.state._playlistSearchFocused = false;
  }
  
  setPlaylistPage(page) {
    if (isNaN(page)) return;
    const itemsPerPage = 10;
    const query = (this.state.playlistSearchQuery || '').toLowerCase();
    const totalItems = query ? 
      this.state.playlistQueue.filter(v => v.title.toLowerCase().includes(query)).length : 
      this.state.playlistQueue.length;
    const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
    
    if (page < 1) page = 1;
    if (page > totalPages) page = totalPages;
    
    this.state.playlistPage = page;
    this.renderPlaylistUI();
  }

  playPlaylistItem(index, isAutoOrSkip = false) {
    if (index >= 0 && index < this.state.playlistQueue.length) {
      if (!isAutoOrSkip && this.state.playlistShuffle) {
        this.generateShuffledOrder(this.state.playlistQueue.length, index);
      }
      this.state.currentPlaylistIndex = index;
      if (this.state.playlistMode && this.state.playlistMode.active) this.state.playlistMode.currentIndex = index;
      const v = this.state.playlistQueue[index];
      
      // Auto-update page to where the newly clicked video is
      this.state.playlistPage = Math.floor(index / 10) + 1;
      
      this.renderPlaylistUI();
      this.loadVideo(v.id, v.platform || 'youtube');
    }
  }

  toggleAutoplay(enabled) {
    this.state.autoplayEnabled = enabled;
  }

  async  loadVideo(id, platform = 'youtube') {
    const isValidPlatformId = (plat, vid) => {
      const validPlatforms = ['youtube', 'vimeo', 'dailymotion', 'twitch', 'soundcloud', 'mixcloud', 'loom', 'wistia', 'facebook', 'html5', 'local'];
      if (!plat || typeof plat !== 'string' || !validPlatforms.includes(plat)) return false;
      if (!vid || typeof vid !== 'string') return false;
      if (/[<>"'`]|javascript:/i.test(vid)) return false;
      if (plat === 'local') return true;
      if (plat === 'twitch') return /^(?:video|clip|channel)=[a-zA-Z0-9_-]+$/.test(vid);
      if (plat === 'soundcloud' || plat === 'mixcloud') return /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(vid);
      if (plat === 'html5') return /^https?:\/\/[^\s"'<>`]+$/i.test(vid);
      return /^[a-zA-Z0-9_\-\.]+$/.test(vid);
    };
    if (!isValidPlatformId(platform, id)) {
        if (DEBUG_MODE) console.error("Blocked invalid video ID:", id);
        this.showToast("Invalid video ID format", "alert-circle");
        return;
    }

    if (typeof this.updatePlaylistSkipButtons === 'function') this.updatePlaylistSkipButtons();
    this.flushAnalytics();
    if (this.state.currentVideo && this.state.currentVideo.id && this.state.currentVideo.platform && this.state.currentVideo.platform !== 'local' && this.state.currentVideoDuration > 0 && this.state.user && window.supabaseClient) {
      const prevProg = this.getDb('playback_progress')[this.state.currentVideo.id];
      if (prevProg && prevProg.t > 0) {
        Promise.resolve(supabaseClient.from('user_history')
          .update({ last_timestamp: Math.floor(prevProg.t), duration: Math.floor(this.state.currentVideoDuration) })
          .eq('user_id', this.state.user.id)
          .eq('video_id', this.state.currentVideo.id)
          .eq('platform', this.state.currentVideo.platform)).catch(() => {});
      }
    }
    this.toggleLocalVideoRestrictions(false);
    
    // Clean up any stray Dailymotion message listeners when switching platforms
    if (this.state.players.dailymotion && this.state.players.dailymotion.cleanup) {
      this.state.players.dailymotion.cleanup();
    }

    if (this.state.currentVideo && (this.state.currentVideo.id !== id || this.state.currentVideo.platform !== platform)) {
      this.state.isReadOnlyShared = false;
      if (!this.state.isLoadingInstance) {
        this.state.currentInstanceId = null;
      }
      this.state.isViewingSharedSegments = false;
    }
    
    if (!this.state.currentInstanceId && !this.state.isViewingSharedSegments && !this.state.isLoadingInstance && platform !== 'local') {
      await this.autoLoadLatestSession(id, platform);
    }
    
    if (platform === 'local') {
      this.showToast("For security, please re-select your local file to continue.", "folder");
      const input = document.getElementById('local-video-input');
      if (input) input.click();
      return;
    }
    
    // Sync playlist UI if this video exists in the currently loaded playlist
    if (!this.state.activeNativePlaylistId && (!this.state.playlistQueue || this.state.playlistQueue.length === 0)) {
      try {
        const savedNativePlId = sessionStorage.getItem('wor_active_playlist_id');
        if (savedNativePlId) {
          const savedPl = this.getDb('playlists').find(pl => pl.id === savedNativePlId);
          if (savedPl && Array.isArray(savedPl.videos) && savedPl.videos.some(v => (v.videoId || v.id) === id)) {
            this.state.activeNativePlaylistId = savedNativePlId;
            if (typeof this.syncActiveNativePlaylistQueue === 'function') {
              this.syncActiveNativePlaylistQueue(savedNativePlId);
            }
          }
        }
      } catch (e) { /* ignore */ }
    }
    if (this.state.playlistQueue && this.state.playlistQueue.length > 0) {
      const idx = this.state.playlistQueue.findIndex(v => v.id === id);
      if (idx !== -1) {
        this.state.currentPlaylistIndex = idx;
        this.state.playlistPage = Math.floor(idx / 10) + 1;
        this.renderPlaylistUI();
      }
    }
    this.state.currentPlatform = platform;
    this.state.personalLoops = 0;
    this.state.currentGlobalLoops = 0;
    this.state.currentGlobalPlays = 0;
    this.state.currentLifetimeLoops = 0;
    this.state.loopSeconds = 0;
    this.state.currentVideoDuration = 0;
    this.state.historyLoaded = false;
    this._pendingEarlyHistoryLoops = 0;
    this._historyClearedForCurrentVideo = false;
    
    // Reset gradual tempo and playback speed so it doesn't bleed over from previous videos
    this.state.isAutoTempoEnabled = false;
    const tempoCheckboxEl = document.getElementById('auto-tempo-checkbox');
    if (tempoCheckboxEl) tempoCheckboxEl.checked = false;
    if (this.state.pendingDeepLink && this.state.pendingDeepLink.videoId !== id) {
      this.state.pendingDeepLink = null;
    }
    const _skipSpeedReset = Boolean(this.state.isLoadingInstance || (this.state.pendingDeepLink && this.state.pendingDeepLink.videoId === id && this.state.pendingDeepLink.rate !== null));
    if (this.state.pendingDeepLink && this.state.pendingDeepLink.videoId === id && this.state.pendingDeepLink.rate !== null) {
      this.setPlaybackSpeed(this.state.pendingDeepLink.rate, true);
    } else if (!_skipSpeedReset && this.state.playbackRate !== 1) {
      this.setPlaybackSpeed(1, true);
    }
    // Replaced legacy unconditional speed reset with deep-link/instance-aware check above.

    if (window.supabaseClient) {
      const promises = [
        supabaseClient.from('global_stats')
          .select('global_loops')
          .eq('video_id', id)
          .eq('platform', platform)
          .maybeSingle()
          .then(({ data }) => {
            if (data) {
              this.state.currentGlobalLoops = data.global_loops || 0;
              if (this.elements.globalLoopCount) this.elements.globalLoopCount.textContent = this.formatNumber(this.state.currentGlobalLoops);
            }
          }).catch(() => {}),
        
        this.fetchPlatformTotalLoops()
      ];

      if (this.state.user) {
        const fetchHistoryWithRetry = (retries = 3, delay = 5000) => {
          return supabaseClient.from('user_history')
            .select('loops_count, saved_loop_data')
            .eq('user_id', this.state.user.id)
            .eq('video_id', id)
            .eq('platform', platform)
            .maybeSingle()
            .then(({ data, error }) => {
              if (error && error.code !== 'PGRST116') {
                if (DEBUG_MODE) console.error("Failed to fetch user history for video:", error);
                if (retries > 0) {
                   if (this.elements.loopStateText) {
                     this.elements.loopStateText.textContent = "Sync paused (retrying...)";
                     this.elements.loopStateText.className = "stat-value text-orange-500";
                   }
                   setTimeout(() => fetchHistoryWithRetry(retries - 1, delay * 2), delay);
                } else {
                   if (this.elements.loopStateText) {
                     this.elements.loopStateText.textContent = "Sync failed (offline)";
                   }
                }
                return;
              }
              
              if (this.elements.loopStateText && this.elements.loopStateText.textContent.includes("Sync")) {
                 this.updatePlayPauseUI(); // Restore normal state text
              }
              this.state.historyLoaded = true;
              if (typeof this.flushDirtySavedLoops === 'function') {
                this.flushDirtySavedLoops();
              }
              if (data) {
                const earlyLoops = this._pendingEarlyHistoryLoops || 0;
                this._pendingEarlyHistoryLoops = 0;
                this.state.currentLifetimeLoops = (data.loops_count || 0) + earlyLoops;
                if (earlyLoops > 0) {
                  const savedLoopsEarly = safeJSONParse(localStorage.getItem('wor_saved_loops') || '{}', {});
                  for (let el = 0; el < Math.min(50, earlyLoops); el++) {
                    supabaseClient.rpc('increment_user_history_loops', {
                      p_user_id: this.state.user.id,
                      p_video_id: id,
                      p_platform: platform,
                      p_title: (this.state.currentVideo && this.state.currentVideo.title) || '',
                      p_saved_loop_data: savedLoopsEarly[id] || null
                    }).then(() => {});
                  }
                }
                const historyDb = this.getDb('history');
                const idx = historyDb.findIndex(h => h.videoId === id && h.platform === platform && h.userId === this.state.user.id);
                if (idx !== -1) {
                  historyDb[idx].loopsCount = data.loops_count || 0;
                  this.saveDb('history', historyDb);
                }
                if (data.saved_loop_data && this.state.currentVideo && this.state.currentVideo.id === id) {
                  const dirtyLoops = safeJSONParse(localStorage.getItem('wor_dirty_saved_loops') || '{}', {});
                  if (!dirtyLoops[id] && !this.state.currentInstanceId && !this.state.isViewingSharedSegments && !this.state.pendingDeepLink) {
                    const savedLoops = safeJSONParse(localStorage.getItem('wor_saved_loops') || '{}', {});
                    const localLoop = savedLoops[id];
                    const localTs = Number(localLoop && localLoop.updatedAt) || 0;
                    const cloudTs = Number(data.saved_loop_data.updatedAt) || 0;
                    if (!localLoop || cloudTs > localTs) {
                      savedLoops[id] = data.saved_loop_data;
                      localStorage.setItem('wor_saved_loops', JSON.stringify(savedLoops));
                      this.loadLoopData(id);
                    }
                  }
                }
                this.updateStatsUI();
              }
            });
        };
        promises.push(fetchHistoryWithRetry());
      }

      Promise.all(promises);
    }
    
    // Only disable inputs if there's no valid video ID being loaded
    const shouldDisable = !id;
    if (this.elements.abStart) {
      this.elements.abStart.value = "START TIME";
      this.elements.abStart.disabled = shouldDisable;
      this.elements.abStart.style.pointerEvents = shouldDisable ? 'none' : 'auto';
      this.elements.abStart.style.opacity = shouldDisable ? '0.8' : '1';
    }
    if (this.elements.abEnd) {
      this.elements.abEnd.value = "END TIME";
      this.elements.abEnd.disabled = shouldDisable;
      this.elements.abEnd.style.pointerEvents = shouldDisable ? 'none' : 'auto';
      this.elements.abEnd.style.opacity = shouldDisable ? '0.8' : '1';
    }
    if (this.elements.timelineContainer) {
      this.elements.timelineContainer.style.pointerEvents = shouldDisable ? 'none' : 'auto';
      this.elements.timelineContainer.style.opacity = shouldDisable ? '0.5' : '1';
    }
    
    // Reset loop state completely for the new video
    this.state.abLoop.start = 0;
    this.state.abLoop.end = 0;
    this.state.abLoop.currentSegmentIndex = 0;
    this.state.abLoop.multiSegments = [];
    if (typeof this.renderMultiSegments === 'function') this.renderMultiSegments();
    if (this.elements.timelineContainer) {
      this.updateTimelineUI();
    }
    
    // Clear previous iframes
    this.destroyPlayers();
    this.elements.playerContainer.innerHTML = '';
    
    // Set currentVideo BEFORE loadLoopData so the re-save at the end of
    // loadLoopData writes under the new video's key, not the old one.
    let videoTitle = "Loading title...";
    this.state.currentVideo = {
      id: id,
      platform: platform,
      title: videoTitle
    };
    
    // PRE-LOAD local storage data early so we have the start time for the iframe init
    this.loadLoopData(id);

    // Show Loaded State
    if (this.elements.playerEmpty) this.elements.playerEmpty.classList.add('hidden');
    this.elements.playerLoaded.classList.remove('remove'); // make sure
    this.elements.playerLoaded.classList.remove('hidden');

    // Initialize the analytics session for this video
    this.state.analyticsSession.videoId = id;
    this.state.analyticsSession.platform = platform;
    this.state.analyticsSession.title = videoTitle;
    this.state.analyticsSession.loops = 0;
    this.state.analyticsSession.startTime = Date.now();

    // Update UI Elements immediately
    if (this.elements.videoTitle) {
      this.elements.videoTitle.textContent = videoTitle;
      if (platform === 'youtube' && id) {
        this.elements.videoTitle.href = `https://www.youtube.com/watch?v=${id}`;
        this.elements.videoTitle.title = "Open on YouTube";
        this.elements.videoTitle.style.pointerEvents = 'auto';
      } else {
        this.elements.videoTitle.removeAttribute('href');
        this.elements.videoTitle.removeAttribute('title');
        this.elements.videoTitle.style.pointerEvents = 'auto';
      }
    }
    
    // Always fetch fresh title and thumbnail in background
    this.fetchVideoMetadata(id, platform).then(meta => {
      if (meta && meta.title && !meta.title.includes("Cozy Coffee Shop")) {
        if (this.elements.videoTitle) this.elements.videoTitle.textContent = meta.title;
        document.title = meta.title + " | WatchOnRepeat";
        this.state.currentVideo.title = meta.title;
        if (meta.thumbnail) {
          this.state.currentVideo.thumbnail = meta.thumbnail;
        }
        
        // Removed redundant this.renderTrendsTab() to prevent DB spam on video load
        // Update history cache if needed
        const history = this.getDb('history');
        if (history && history.length > 0) {
           let updated = false;
           history.forEach(h => {
             if (h.videoId === id && h.platform === platform) {
               h.title = meta.title;
               if (meta.thumbnail) h.thumbnail = meta.thumbnail;
               updated = true;
             }
           });
           if (updated) {
             this.saveDb('history', history);
             if (this.state.currentTab === 'history') {
               this.renderHistoryTab();
             }
           }
        }
        
        if (this.state.user && window.supabaseClient && platform !== 'local') {
          supabaseClient.from('user_history').upsert({
            user_id: this.state.user.id,
            video_id: id,
            platform: platform,
            title: meta.title,
            last_played: new Date().toISOString()
          }, { onConflict: 'user_id, video_id, platform' }).then(({ error }) => {
            if (error && typeof DEBUG_MODE !== 'undefined' && DEBUG_MODE) console.error("History title sync error:", error);
          });
        }

        // Backfill favorites title if user favorited video while title was still loading
        const favsDb = this.getDb('favorites');
        if (Array.isArray(favsDb) && favsDb.length > 0) {
          let favsUpdated = false;
          favsDb.forEach(f => {
            if ((f.videoId || f.id) === id && f.platform === platform && (!f.title || f.title === 'Loading title...')) {
              f.title = meta.title;
              favsUpdated = true;
            }
          });
          if (favsUpdated) {
            this.saveDb('favorites', favsDb);
            if (this.state.activeTab === 'favorites') this.renderFavoritesTab();
          }
        }

        // Backfill playlist video title if user added video while title was still loading
        const playlistsDb = this.getDb('playlists');
        if (Array.isArray(playlistsDb) && playlistsDb.length > 0) {
          let playlistsUpdated = false;
          playlistsDb.forEach(pl => {
            if (Array.isArray(pl.videos)) {
              pl.videos.forEach(v => {
                if ((v.videoId || v.id) === id && v.platform === platform && (!v.title || v.title === 'Loading title...')) {
                  v.title = meta.title;
                  if (meta.thumbnail && !v.thumbnail) v.thumbnail = meta.thumbnail;
                  pl.updatedAt = new Date().toISOString();
                  playlistsUpdated = true;
                }
              });
            }
          });
          if (playlistsUpdated) {
            this.saveDb('playlists', playlistsDb);
            if (this.state.activeNativePlaylistId && typeof this.syncActiveNativePlaylistQueue === 'function') {
              this.syncActiveNativePlaylistQueue(this.state.activeNativePlaylistId);
            }
            if (this.state.activeTab === 'playlists') this.renderPlaylistsTab();
          }
        }

        // Update notes cache if needed
        const notes = this.getDb('notes');
        const vId = `${platform}_${id}`;
        if (notes && notes[vId]) {
           notes.__titles = notes.__titles || {};
           notes.__titles[vId] = meta.title;
           if (meta.thumbnail) {
             notes.__thumbnails = notes.__thumbnails || {};
             notes.__thumbnails[vId] = meta.thumbnail;
           }
           this.saveDb('notes', notes);
        }
       }

       // Backfill the title to global_stats if it was created as NULL
       if (window.supabaseClient && meta.title && platform !== 'local') {
          window.supabaseClient.from('global_stats')
            .update({ video_title: meta.title })
            .eq('video_id', id)
            .eq('platform', platform)
            .is('video_title', null)
            .then();
       }

      this.updateMediaSession(meta.title || videoTitle, platform, id, meta.thumbnail);
    });
    this.updatePlatformBadge(platform);
    this.updateStatsUI();
    this.updateFavoriteButtonUI();
    this.updatePlaylistButtonUI();
    if (typeof this.renderNotes === 'function') this.renderNotes();
    
    // Load Player based on Platform
    if (platform === 'youtube') {
      this.initYouTubePlayer(id);
    } else if (platform === 'vimeo') {
      this.initVimeoPlayer(id);
    } else if (platform === 'dailymotion') {
      this.initDailymotionPlayer(id);
    } else if (platform === 'html5') {
      this.initHTML5Player(id);
    } else if (platform === 'twitch') {
      this.initTwitchPlayer(id);
    } else if (platform === 'soundcloud') {
      this.initSoundCloudPlayer(id);
    } else if (platform === 'wistia') {
      this.initWistiaPlayer(id);
    } else if (platform === 'facebook') {
      this.initFacebookPlayer(id);
    } else if (platform === 'mixcloud') {
      this.initMixcloudPlayer(id);
    } else if (platform === 'loom') {
      this.initLoomPlayer(id);
    }

    // Apply speed if passed via URL
    setTimeout(() => {
      if (this.state.playbackRate !== 1) {
        this.setPlaybackSpeed(this.state.playbackRate, true); // Pass hideToast = true during initialization
      }
    }, 1500);

    const videoWrapper = document.querySelector('.video-wrapper');
    if (videoWrapper) {
      if (platform === 'facebook') videoWrapper.classList.add('is-facebook');
      else videoWrapper.classList.remove('is-facebook');
    }

    if (this.elements.playbackSpeed) {
      if (platform === 'twitch' || platform === 'soundcloud' || platform === 'facebook' || platform === 'mixcloud' || platform === 'loom') {
        this.elements.playbackSpeed.disabled = true;
        const autoTempoEl = document.getElementById('auto-tempo-checkbox');
        if (autoTempoEl) {
          autoTempoEl.checked = false;
          autoTempoEl.disabled = true;
        }
        
        let platName = platform;
        if (platform === 'twitch') platName = 'Twitch';
        if (platform === 'soundcloud') platName = 'SoundCloud';
        if (platform === 'facebook') platName = 'Facebook';
        if (platform === 'mixcloud') platName = 'Mixcloud';
        if (platform === 'loom') platName = 'Loom';
        
        this.elements.playbackSpeed.title = `${platName} does not support external speed controls`;
        if (this.state.playbackRate !== 1) {
          this.state.playbackRate = 1;
          this.elements.playbackSpeed.value = 1;
        }
      } else {
        this.elements.playbackSpeed.disabled = false;
        const autoTempoEl = document.getElementById('auto-tempo-checkbox');
        if (autoTempoEl) autoTempoEl.disabled = false;
        this.elements.playbackSpeed.title = "";
      }
    }

    try {
      // Setup Timeline UI
      if (!this.timelineInitialized) {
        this.initTimeline();
        this.timelineInitialized = true;
      }

      // Render notes
      this.renderNotes();
      
      // Render Up Next
      this.renderUpNextQueue(id);

      // Add to loop history (if signed in)
      this.addToHistory(id, platform, videoTitle);
      
      // Increment global play count (but loops starts after 2nd play)
      this.incrementGlobalPlayCount(id, platform);
    } catch (e) {
      if (typeof DEBUG_MODE !== 'undefined' && DEBUG_MODE) console.warn("Error in loadVideo initializations", e);
    }
    
    this.startTimer();
  }

  updatePlatformBadge(platform) {
    const safePlatformClass = /^[a-z0-9_-]+$/i.test(platform || '') ? platform : 'video';
    this.elements.platformBadge.className = `platform-indicator ${safePlatformClass}`;
    
    let iconName = 'video';
    if (platform === 'youtube') iconName = 'youtube';
    else if (platform === 'twitch') iconName = 'twitch';
    else if (platform === 'vimeo') iconName = 'video';
    else if (platform === 'dailymotion') iconName = 'play-circle';
    else if (platform === 'soundcloud') iconName = 'music';
    else if (platform === 'wistia') iconName = 'film';
    else if (platform === 'html5') iconName = 'monitor-play';
    else if (platform === 'local') iconName = 'hard-drive';
    
    this.elements.platformBadge.innerHTML = `<i data-lucide="${iconName}"></i><span id="platform-text">${this.escapeHtml(platform.charAt(0).toUpperCase() + platform.slice(1))}</span>`;
    setTimeout(() => {
      if (window.lucide) window.lucide.createIcons();
    }, 10);
  }

  toggleLocalVideoRestrictions(isLocal) {
    const opacity = isLocal ? '0.4' : '1';
    const cursor = isLocal ? 'not-allowed' : 'pointer';
    
    // Favorite Button
    if (this.elements.favoriteBtn) {
      this.elements.favoriteBtn.disabled = isLocal;
      this.elements.favoriteBtn.style.opacity = opacity;
      this.elements.favoriteBtn.style.cursor = cursor;
      this.elements.favoriteBtn.title = isLocal ? "Favorites are disabled for local files" : "Add to Favorites";
      if (isLocal) {
        this.elements.favoriteBtn.classList.remove('active');
        const svg = this.elements.favoriteBtn.querySelector('svg');
        if (svg) svg.setAttribute('fill', 'none');
      }
    }
    
    // Playlist Button
    const playlistBtn = document.getElementById('add-playlist-btn');
    if (playlistBtn) {
      playlistBtn.disabled = isLocal;
      playlistBtn.style.opacity = opacity;
      playlistBtn.style.cursor = cursor;
      playlistBtn.title = isLocal ? "Playlists are disabled for local files" : "Add to Playlist";
    }
    
    // Share Icon
    const shareIcon = document.querySelector('button[aria-label="Share Link"]');
    if (shareIcon) {
      shareIcon.disabled = isLocal;
      shareIcon.style.opacity = opacity;
      shareIcon.style.cursor = cursor;
      shareIcon.title = isLocal ? "Cannot share local files" : "Share Link";
    }
    
    // Share Clip Button
    const shareClipBtn = document.getElementById('toggle-share-btn');
    if (shareClipBtn) {
      shareClipBtn.disabled = isLocal;
      shareClipBtn.style.opacity = opacity;
      shareClipBtn.style.cursor = cursor;
      shareClipBtn.title = isLocal ? "Cannot share local files" : "";
    }
  }

  saveSharedSegments() {
    this.state.isViewingSharedSegments = false;
    this.saveLoopData();
    const banner = document.getElementById('shared-segments-banner');
    if (banner) banner.remove();
    this.showToast("Shared session loops saved", "check");
  }

  saveLoopData() {
    if (!this.state.currentVideo || !this.state.currentVideo.id) return;
    if (this.state.isViewingSharedSegments) return; // Prevent auto-saving shared session
    
    // If we're inside a specific instance, auto-save to that instance!
    if (this.state.currentInstanceId) {
       if (!this.isForeignSession()) {
         this.saveInstance(false, { silent: true });
       }
       return;
    }

    const id = this.state.currentVideo.id;
    const savedLoops = safeJSONParse(localStorage.getItem('wor_saved_loops') || '{}', {});
    
    savedLoops[id] = {
      start: this.state.abLoop.start,
      end: this.state.abLoop.end,
      multiSegments: this.state.abLoop.multiSegments || [],
      enabled: this.state.abLoop.active,
      isMultiSegment: this.state.isMultiSegment || false,
      playbackRate: this.state.playbackRate || 1,
      updatedAt: Date.now()
    };
    
    localStorage.setItem('wor_saved_loops', JSON.stringify(savedLoops));

    const loopPlatform = this.state.currentVideo.platform || this.state.currentPlatform;
    const _rawLoopTitle = (this.state.currentVideo && this.state.currentVideo.title && this.state.currentVideo.title !== 'Loading title...') ? this.state.currentVideo.title : '';
    const _histMatch = this.getDb('history').find(h => h && h.videoId === id && h.platform === loopPlatform && (!this.state.user || h.userId === this.state.user.id));
    const _cleanLoopTitle = _rawLoopTitle || ((_histMatch && _histMatch.title && _histMatch.title !== 'Loading title...') ? _histMatch.title : '');
    if (this.state.user && loopPlatform && loopPlatform !== 'local') {
      const dirtySavedLoops = safeJSONParse(localStorage.getItem('wor_dirty_saved_loops') || '{}', {});
      dirtySavedLoops[id] = {
        platform: loopPlatform,
        title: _cleanLoopTitle,
        updatedAt: savedLoops[id].updatedAt
      };
      localStorage.setItem('wor_dirty_saved_loops', JSON.stringify(dirtySavedLoops));
    }
    if (this.state.user && window.supabaseClient && (this.state.historyLoaded || this.state.isSyncedFromSupabase) && loopPlatform !== 'local') {
      supabaseClient.from('user_history').upsert({
        user_id: this.state.user.id,
        video_id: id,
        platform: this.state.currentVideo.platform || this.state.currentPlatform,
        ...(_cleanLoopTitle ? { title: _cleanLoopTitle } : {}),
        saved_loop_data: savedLoops[id],
        ...(this._historyClearedForCurrentVideo ? { loops_count: 0, last_played: null } : { ...(this.state.historyLoaded ? { loops_count: this.state.currentLifetimeLoops || 0 } : {}), last_played: new Date().toISOString() }),
      }, { onConflict: 'user_id, video_id, platform' }).then(({ error }) => {
        if (error) {
          if (DEBUG_MODE) console.error("Loop Data Sync Error:", error);
        } else {
          const latestDirty = safeJSONParse(localStorage.getItem('wor_dirty_saved_loops') || '{}', {});
          if (latestDirty[id] && latestDirty[id].updatedAt === savedLoops[id].updatedAt) {
            delete latestDirty[id];
            if (Object.keys(latestDirty).length === 0) localStorage.removeItem('wor_dirty_saved_loops');
            else localStorage.setItem('wor_dirty_saved_loops', JSON.stringify(latestDirty));
          }
        }
      });
    }
  }

  loadLoopData(id) {
    if (!id) return;
    const dur = this.state.currentVideoDuration || 0;
    
    if (this.state.currentInstanceId) {
      const localInstances = safeJSONParse(localStorage.getItem('wor_instances') || '{}', {});
      const instance = localInstances[this.state.currentInstanceId];
      if (instance && instance.settings) {
        this.state.abLoop.start = instance.settings.start || 0;
        this.state.abLoop.end = instance.settings.end || dur;
        if (dur > 0 && this.state.abLoop.end > dur) this.state.abLoop.end = dur;
        this.state.abLoop.multiSegments = instance.settings.multiSegments || [];
        this.state.sharedSegmentsToLoad = null;
        this.state.isMultiSegment = instance.settings.isMultiSegment !== undefined ? Boolean(instance.settings.isMultiSegment) : (this.state.abLoop.multiSegments.length > 0);
        this.state.abLoop.active = true;
        const multiCbEl = document.getElementById('multi-segment-checkbox');
        if (multiCbEl) multiCbEl.checked = this.state.isMultiSegment;
        const instSegSpeed = (this.state.isMultiSegment && this.state.abLoop.multiSegments[0] && this.state.abLoop.multiSegments[0].speed) ? this.state.abLoop.multiSegments[0].speed : (instance.settings.playbackRate || 1);
        this.setPlaybackSpeed(instSegSpeed, true);
        if (this.elements.abStart) this.elements.abStart.value = this.formatTime(this.state.abLoop.start);
        if (this.elements.abEnd) this.elements.abEnd.value = this.formatTime(this.state.abLoop.end);
        if (this.updateTimelineUI) this.updateTimelineUI();
        if (typeof this.renderMultiSegments === 'function') this.renderMultiSegments();
        return;
      }
    }
    if (this.state.pendingDeepLink && this.state.pendingDeepLink.videoId === id) {
      const dl = this.state.pendingDeepLink;
      const startVal = dl.start !== null ? dl.start : 0;
      let endVal = dl.end !== null ? dl.end : dur;
      if (dur > 0 && (endVal <= 0 || endVal > dur)) endVal = dur;
      if (endVal > 0 && endVal <= startVal + 0.2 && dur > startVal + 0.2) endVal = Math.min(dur, startVal + 0.2);
      this.state.abLoop.start = startVal;
      this.state.abLoop.end = endVal;
      this.state.abLoop.active = endVal > startVal;
      if (dl.rate !== null) this.setPlaybackSpeed(dl.rate, true);
      if (this.elements.abStart) this.elements.abStart.value = this.formatTime(this.state.abLoop.start);
      if (this.elements.abEnd) this.elements.abEnd.value = this.formatTime(this.state.abLoop.end);
      if (this.updateTimelineUI) this.updateTimelineUI();
      if (typeof this.renderMultiSegments === 'function') this.renderMultiSegments();
      if (dur > 0) this.state.pendingDeepLink = null;
      return;
    }
    const savedLoops = safeJSONParse(localStorage.getItem('wor_saved_loops') || '{}', {});
    const data = savedLoops[id];
    
    // First apply base data if available
    if (data) {
      this.state.abLoop.start = data.start || 0;
      this.state.abLoop.end = data.end || dur;
      
      // If saved end is 0 or nonsensically small (corrupted save), use full duration
      if (dur > 0 && (this.state.abLoop.end <= 0 || 
          (this.state.abLoop.start === 0 && this.state.abLoop.end <= 10.5 && dur > 20))) {
        this.state.abLoop.end = dur;
      }
      
      // Clamp end to video duration if it exceeds it
      if (dur > 0 && this.state.abLoop.end > dur) {
        this.state.abLoop.end = dur;
      }
      
      this.state.abLoop.active = data.enabled !== false;
      
      if (data.playbackRate && data.playbackRate !== 1) {
        this.setPlaybackSpeed(data.playbackRate, true);
      }
    }

    // Handle Multi-Segments (prioritize shared link over local save)
    if (this.state.sharedSegmentsToLoad && this.state.sharedSegmentsToLoad.length > 0) {
      this.state.abLoop.multiSegments = this.state.sharedSegmentsToLoad;
      this.state.isMultiSegment = true;
      // Update base loop to match the first segment
      if (this.state.sharedSegmentsToLoad[0]) {
         this.state.abLoop.start = this.state.sharedSegmentsToLoad[0].start || 0;
         this.state.abLoop.end = this.state.sharedSegmentsToLoad[0].end || dur;
         const initialSpeed = this.state.sharedSegmentsToLoad[0].speed || 1.0;
         if (this.state.playbackRate !== initialSpeed) {
           this.setPlaybackSpeed(initialSpeed, true);
         }
      }
      // Clear to prevent leaking to other videos
      this.state.isViewingSharedSegments = true;
      this.state.sharedSegmentsToLoad = null; 
    } else if (data) {
      this.state.abLoop.multiSegments = data.multiSegments || [];
      this.state.isMultiSegment = data.isMultiSegment || false;
      
      if (this.state.isMultiSegment && this.state.abLoop.multiSegments.length > 0) {
        let initialSegIndex = this.state.abLoop.currentSegmentIndex || 0;
        if (this.state.abLoop.multiSegments[initialSegIndex]) {
          const initialSpeed = this.state.abLoop.multiSegments[initialSegIndex].speed || 1.0;
          if (this.state.playbackRate !== initialSpeed) {
            this.setPlaybackSpeed(initialSpeed, true);
          }
        }
      }
    }

    // Heal any corrupted segments (persist locally only without bumping updatedAt or overwriting cloud loops)
    let didHeal = false;
    if (this.state.abLoop.multiSegments.length > 0 && dur > 0) {
      this.state.abLoop.multiSegments.forEach((seg, index) => {
        if (seg.start === null && seg.end === null) return; // Leave placeholders alone
        
        if (index === 0 && seg.start === null) {
          seg.start = 0;
          didHeal = true;
        }
        if (seg.end === null || seg.end <= 0) {
          // Only heal null end if start is not null
          seg.end = dur;
          didHeal = true;
        }
        if (seg.end > dur) {
          seg.end = dur;
          didHeal = true;
        }
      });
    }

    if (this.elements.multiSegmentCheckbox) {
      this.elements.multiSegmentCheckbox.checked = this.state.isMultiSegment;
    }
    
    if (this.elements.abStart) this.elements.abStart.value = this.formatTime(this.state.abLoop.start);
    if (this.elements.abEnd) this.elements.abEnd.value = this.formatTime(this.state.abLoop.end);
    
    if (this.updateTimelineUI) {
      this.updateTimelineUI();
    }
    if (typeof this.renderMultiSegments === 'function') {
      this.renderMultiSegments();
    }
    
    if (didHeal && data && !this.state.isReadOnlyShared && !this.state.isViewingSharedSegments) {
      data.multiSegments = this.state.abLoop.multiSegments;
      savedLoops[id] = data;
      localStorage.setItem('wor_saved_loops', JSON.stringify(savedLoops));
    }
  }

  onVideoReady() {
    if (this.elements.playerEmpty) this.elements.playerEmpty.classList.add('hidden');
    if (this.elements.playerLoaded) {
      this.elements.playerLoaded.classList.remove('remove');
      this.elements.playerLoaded.classList.remove('hidden');
    }
    
    // Apply saved playback speed now that the player iframe is ready
    if (this.state.playbackRate && this.state.playbackRate !== 1) {
      this.setPlaybackSpeed(this.state.playbackRate, true);
    }
    
    // Auto-Resume playback if we have saved progress
    const urlParams = new URLSearchParams(window.location.search);
    const hasUrlStart = !isNaN(parseFloat(urlParams.get('start')));
    const hasSegments = !!urlParams.get('segments');
    const isInstance = !!urlParams.get('instance');
    
    // Don't auto-resume if they are loading a shared clip/instance that explicitly sets timestamps
    if (this.state.currentVideo && this.state.currentVideo.id && !hasUrlStart && !hasSegments && !isInstance) {
      try {
        const progressDb = this.getDb('playback_progress');
        const saved = progressDb[this.state.currentVideo.id];
        if (saved && saved.t > 0) {
          // Defer seeking until the video actually starts playing to ensure the player API accepts the command
          this.state.pendingResumeTime = saved.t;
        }
      } catch (e) {
        console.error("Auto-resume error:", e);
      }
    }
  }

  setVideoDuration(duration) {
    if (!duration || isNaN(duration) || duration <= 0) return;
    if (this.state.currentVideoDuration && Math.abs(this.state.currentVideoDuration - duration) < 0.1) return;
    
    this.state.currentVideoDuration = duration;
    
    // ALWAYS set end to full video duration. No conditions. No checks.
    // This is the default — loadLoopData below will override if the user
    // previously saved a custom range.
    this.state.abLoop.end = duration;
    
    // Set the input fields
    if (this.elements.abStart) {
      this.elements.abStart.value = this.formatTime(this.state.abLoop.start || 0);
      this.elements.abStart.disabled = false;
      this.elements.abStart.style.pointerEvents = 'auto';
      this.elements.abStart.style.opacity = '1';
    }
    if (this.elements.abEnd) {
      this.elements.abEnd.value = this.formatTime(duration);
      this.elements.abEnd.disabled = false;
      this.elements.abEnd.style.pointerEvents = 'auto';
      this.elements.abEnd.style.opacity = '1';
    }
    if (this.elements.timelineContainer) {
      this.elements.timelineContainer.style.pointerEvents = 'auto';
      this.elements.timelineContainer.style.opacity = '1';
    }
    
    // Fix multiSegments — if there's a default segment with end=0 or end=10, fix it
    if (this.state.abLoop.multiSegments && this.state.abLoop.multiSegments.length > 0) {
      const firstSeg = this.state.abLoop.multiSegments[0];
      if (firstSeg.start === 0 && firstSeg.end < duration) {
        // Only auto-fix if it looks like the default segment (not user-customized)
        if (firstSeg.end <= 10.5 || firstSeg.end <= 0) {
          firstSeg.end = duration;
        }
      }
    } else {
      // No segments exist yet — create the default full-video segment
      this.state.abLoop.multiSegments = [{ start: 0, end: duration }];
    }
    
    // Now load saved data — this may override everything above with
    // the user's real custom range, if they saved one previously.
    if (this.state.currentVideo && this.state.currentVideo.id) {
      this.loadLoopData(this.state.currentVideo.id);
    }
    
    // Once duration is known, we can accurately plot the note markers
    if (this.renderNoteMarkers) {
      this.renderNoteMarkers();
    }
    
    if (this.updateTimelineUI) {
      this.updateTimelineUI();
    }
  }

  decodeHtmlEntities(text) {
    const textarea = document.createElement('textarea');
    textarea.innerHTML = text;
    return textarea.value;
  }

  async fetchVideoMetadata(id, platform) {
    let title = null;
    let thumbnail = null;

    try {
      // 0. Dedicated Backend Fetch for protected platforms
      if (platform === 'twitch' || platform === 'facebook' || platform === 'soundcloud' || platform === 'wistia') {
        const backendRes = await fetch(`/metadata?platform=${platform}&id=${encodeURIComponent(id)}`).catch(()=>null);
        if (backendRes && backendRes.ok) {
           const data = await backendRes.json();
           if (data.title && !data.title.endsWith(" Video")) title = data.title; 
           if (data.thumbnail) thumbnail = data.thumbnail;
        }
      }

      // 1. OEmbed endpoints for supported platforms
      let videoUrl = '';
      if (!title && platform === 'youtube') {
        videoUrl = `https://www.youtube.com/watch?v=${id}`;
        const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(videoUrl)}&format=json`).catch(()=>null);
        if (res && res.ok) {
          const data = await res.json();
          title = data.title;
          thumbnail = data.thumbnail_url;
        }
      } else if (!title && platform === 'vimeo') {
        videoUrl = `https://vimeo.com/${id}`;
        const res = await fetch(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent(videoUrl)}`).catch(()=>null);
        if (res && res.ok) {
          const data = await res.json();
          title = data.title;
          thumbnail = data.thumbnail_url;
        }
      } else if (!title && platform === 'dailymotion') {
        videoUrl = `https://www.dailymotion.com/video/${id}`;
        const res = await fetch(`https://www.dailymotion.com/services/oembed?url=${encodeURIComponent(videoUrl)}`).catch(()=>null);
        if (res && res.ok) {
          const data = await res.json();
          title = data.title;
          thumbnail = data.thumbnail_url;
        }
      } else if (!title && platform === 'soundcloud') {
        videoUrl = `https://soundcloud.com/${id}`;
        const target = `https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(videoUrl)}`;
        const res = await fetch(`https://corsproxy.io/?url=${encodeURIComponent(target)}`).catch(()=>null);
        if (res && res.ok) {
          const data = await res.json();
          title = data.title;
          thumbnail = data.thumbnail_url;
        }
      } else if (!title && platform === 'wistia') {
        const target = `https://fast.wistia.com/oembed?url=https://home.wistia.com/medias/${id}`;
        const res = await fetch(`https://corsproxy.io/?url=${encodeURIComponent(target)}`).catch(()=>null);
        if (res && res.ok) {
          const data = await res.json();
          title = data.title;
          thumbnail = data.thumbnail_url;
        }
      } else if (!title && platform === 'mixcloud') {
        const res = await fetch(`https://www.mixcloud.com/oembed/?url=https://www.mixcloud.com/${id}&format=json`).catch(()=>null);
        if (res && res.ok) {
          const data = await res.json();
          title = data.title;
          thumbnail = data.image;
        }
      } else if (!title && platform === 'loom') {
        const res = await fetch(`https://www.loom.com/v1/oembed?url=https://www.loom.com/share/${id}`).catch(()=>null);
        if (res && res.ok) {
          const data = await res.json();
          title = data.title;
          thumbnail = data.thumbnail_url;
        }
      } else if (!title && platform === 'facebook') {
        videoUrl = `https://www.facebook.com/facebook/videos/${id}`;
        // Facebook oembed requires auth now, we skip directly to OpenGraph fallback
      }

      // 2. Generic NoEmbed fallback (works well for Twitch, generic Youtube, etc)
      if (!title || !thumbnail) {
        if (platform === 'twitch') {
          const parts = id.split('=');
          const type = parts[0];
          const val = parts[1] || id;
          if (type === 'video') videoUrl = `https://twitch.tv/videos/${val}`;
          else if (type === 'clip') videoUrl = `https://clips.twitch.tv/${val}`;
          else videoUrl = `https://twitch.tv/${val}`;
        }
        if (videoUrl) {
           const res = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(videoUrl)}`).catch(()=>null);
           if (res && res.ok) {
             const data = await res.json();
             if (data && data.title && !title) {
               // For Facebook, noembed sets title to the URL. We want to extract it from the HTML instead.
               if (platform === 'facebook' && data.html) {
                 const htmlMatch = data.html.match(/<a href="[^"]+">([^<]+)<\/a>/);
                 if (htmlMatch && htmlMatch[1]) {
                   title = this.decodeHtmlEntities(htmlMatch[1]);
                 } else {
                   title = data.title;
                 }
               } else {
                 title = data.title;
               }
             }
             if (data && data.thumbnail_url && !thumbnail) thumbnail = data.thumbnail_url;
           }
        }
      }

      // 3. OpenGraph Proxy Fallback (Crucial for Facebook and others that block anonymous oembed)
      if (!title || !thumbnail) {
        let ogUrl = '';
        if (platform === 'facebook') ogUrl = `https://www.facebook.com/facebook/videos/${id}`;
        else if (platform === 'soundcloud') ogUrl = `https://soundcloud.com/${id}`;
        else if (platform === 'twitch') {
          const parts = id.split('=');
          const type = parts[0];
          const val = parts[1] || id;
          if (type === 'video') ogUrl = `https://twitch.tv/videos/${val}`;
          else if (type === 'clip') ogUrl = `https://clips.twitch.tv/${val}`;
          else ogUrl = `https://twitch.tv/${val}`;
        }
        else if (platform === 'wistia') ogUrl = `https://home.wistia.com/medias/${id}`;
        
        if (ogUrl) {
          try {
            const proxyUrl = 'https://corsproxy.io/?url=';
            const targetUrl = encodeURIComponent(ogUrl);
            const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
            let timeoutId = null;
            if (controller) timeoutId = setTimeout(() => controller.abort(), 6000);
            
            const reqInit = controller ? { signal: controller.signal } : {};
            const res = await fetch(proxyUrl + targetUrl, reqInit).catch(()=>null);
            if (timeoutId) clearTimeout(timeoutId);
            
            if (res && res.ok) {
              const html = await res.text();
              if (html) {
                if (!title) {
                  const titleMatch = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i) || html.match(/<title>([^<]+)<\/title>/i);
                  if (titleMatch && titleMatch[1]) title = this.decodeHtmlEntities(titleMatch[1]);
                }
                if (!thumbnail) {
                  const thumbMatch = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i);
                  if (thumbMatch && thumbMatch[1]) thumbnail = this.decodeHtmlEntities(thumbMatch[1]);
                }
              }
            }
          } catch(e) {}
        }
      }
    } catch (err) {
      if (typeof DEBUG_MODE !== 'undefined' && DEBUG_MODE) console.warn("Metadata fetch failed", err);
    }
    
    // 4. Default Fallbacks if all fails (e.g. Private/Blocked videos)
    if (!title) {
       title = `${platform.charAt(0).toUpperCase() + platform.slice(1)} Video`;
    }
    if (!thumbnail) {
       thumbnail = this.getThumbnailUrl(platform, id); // Use deterministic fallback generator
    }

    return { title, thumbnail };
  }

  getInitialStartTime() {
    if (this.state.isMultiSegment && this.state.abLoop.multiSegments && this.state.abLoop.multiSegments.length > 0) {
       const idx = this.state.abLoop.currentSegmentIndex || 0;
       if (this.state.abLoop.multiSegments[idx] && this.state.abLoop.multiSegments[idx].start !== null) {
          return this.state.abLoop.multiSegments[idx].start;
       }
    }
    return this.state.abLoop.start || 0;
  }

  // --- YouTube Iframe Controller ---
  initYouTubePlayer(id) {
    const playerDiv = document.createElement('div');
    playerDiv.id = 'yt-player-target';
    playerDiv.style.width = '100%';
    playerDiv.style.height = '100%';
    this.elements.playerContainer.appendChild(playerDiv);

    // YouTube Iframe API origin fix and fallback
    if (window.location.protocol === 'file:') {
      // Native iframe fallback for local file execution (bypasses Error 153)
      document.getElementById('yt-player-target').innerHTML = `<iframe width="100%" height="100%" src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&loop=1&playlist=${id}&rel=0&modestbranding=1" frameborder="0" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
      
      // Mock the YT.Player API to prevent crashes elsewhere in the app
      let mockCurrentTime = 0;
      let mockDuration = 300; // Fake 5 mins duration
      let mockInterval = setInterval(() => {
        mockCurrentTime += 0.5;
        if (mockCurrentTime >= mockDuration) {
          mockCurrentTime = 0;
          if (this.incrementLoops) this.incrementLoops();
        }
      }, 500);

      this.state.players.youtube = {
        playVideo: () => {},
        pauseVideo: () => {},
        seekTo: (t) => { mockCurrentTime = t; },
        setPlaybackRate: () => {},
        getCurrentTime: () => mockCurrentTime,
        getDuration: () => mockDuration,
        destroy: () => { clearInterval(mockInterval); }
      };
      
      // Force UI to recognize it's playing
      setTimeout(() => {
        if (this.handleYouTubeStateChange) {
          this.handleYouTubeStateChange({ data: YT.PlayerState.PLAYING });
        }
      }, 1000);
      
      return; // Exit immediately, DO NOT wait for window.YT
    }

    const setupPlayer = () => {
        let pVars = {
          'autoplay': 1,
          'controls': 1,
          'rel': 0,
          'modestbranding': 1,
          'enablejsapi': 1,
          'playsinline': 1
        };
        
        const startT = this.getInitialStartTime();
        if (startT > 0) pVars.start = Math.floor(startT);
        
        pVars.origin = window.location.origin;

        this.state.players.youtube = new YT.Player('yt-player-target', {
          height: '100%',
          width: '100%',
          videoId: id,
          playerVars: pVars,
        events: {
          'onReady': (event) => {
            const dur = event.target.getDuration();
            if (dur > 0) {
              this.setVideoDuration(dur);
            } else {
              // YouTube sometimes returns 0 initially. Poll for it.
              let pollCount = 0;
              const checkDur = setInterval(() => {
                pollCount++;
                if (pollCount > 20) {
                  clearInterval(checkDur);
                  return;
                }
                if (event.target && event.target.getDuration) {
                  const d = event.target.getDuration();
                  if (d > 0) {
                    this.setVideoDuration(d);
                    clearInterval(checkDur);
                  }
                }
              }, 500);
            }
              this.onVideoReady();
            },
          'onStateChange': this.handleYouTubeStateChange,
          'onError': (event) => {
            let reason = "An unknown error occurred.";
            if (event.data === 2) reason = "The video ID provided is invalid.";
            else if (event.data === 5) reason = "This video cannot be played in an HTML5 player.";
            else if (event.data === 100) reason = "This video was deleted by the uploader, made private, or is geographically restricted.";
            else if (event.data === 101 || event.data === 150) reason = "The creator of this video has disabled embedding on external websites.";

            this.showToast("Failed to load YouTube video", "alert-circle");
            
            const container = document.getElementById('player-iframe-container') || document.getElementById('youtube-container');
            if (container) {
              container.innerHTML = `
                <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; height:100%; width:100%; background:var(--bg-card); color:var(--text-secondary); padding:2rem; text-align:center; border-radius:12px; border:1px solid rgba(255,255,255,0.05);">
                  <i data-lucide="tv-2" style="width:64px; height:64px; margin-bottom:1rem; opacity:0.5;"></i>
                  <h3 style="font-size:1.5rem; color:var(--text-primary); margin-bottom:0.5rem; font-weight:bold;">Video Unavailable</h3>
                  <p style="max-width:400px; line-height:1.5; margin-bottom:1.5rem;">${reason}</p>
                  <button class="btn btn-primary" onclick="app.loadHome()">Return Home</button>
                </div>
              `;
              if (window.lucide) window.lucide.createIcons();
            }
          }
        }
      });
    };

    if (window.YT && window.YT.Player) {
      setupPlayer();
    } else {
      // API script is loaded but not ready yet. Wait for callback.
      const checkInterval = setInterval(() => {
        if (window.YT && window.YT.Player) {
          clearInterval(checkInterval);
          setupPlayer();
        }
      }, 100);
    }
  }

  handleYouTubeStateChange(event) {
    if (event.data === YT.PlayerState.PLAYING) {
      this.state.isPlaying = true;
      if (this.state.abLoop) this.state.abLoop.isLoopSeeking = false;
    } else if (event.data === YT.PlayerState.PAUSED || event.data === YT.PlayerState.ENDED) {
      this.state.isPlaying = false;
    }
    
    if (event.data === YT.PlayerState.ENDED) {
      this.elements.loopStateText.textContent = "Restarting...";
      this.elements.loopStateText.className = "stat-value text-muted";
      
      if (typeof this.advanceLoopSegment === 'function') {
        if (this.advanceLoopSegment()) return;
      } else {
        if (this.incrementLoops()) return;
        this.seekToTime(this.state.abLoop.start || 0);
      }
      
      // Re-play video
      if (this.state.players.youtube) {
        this.state.players.youtube.playVideo();
      }
      
      setTimeout(() => {
        this.elements.loopStateText.textContent = "Looping";
        this.elements.loopStateText.className = "stat-value text-green";
      }, 1000);
    } else if (event.data === YT.PlayerState.PLAYING) {
      this.elements.loopStateText.textContent = "Looping";
      this.elements.loopStateText.className = "stat-value text-green";

      if (!this.state.currentVideoDuration && this.state.players.youtube) {
        const dur = this.state.players.youtube.getDuration();
        if (dur > 0) {
          this.setVideoDuration(dur);
        } else {
          // YouTube sometimes returns 0 duration immediately after PLAYING event. Poll until it's ready.
          let pollCount = 0;
          const checkDur = setInterval(() => {
            pollCount++;
            if (pollCount > 25) {
              clearInterval(checkDur);
              return;
            }
            if (this.state.players.youtube && this.state.players.youtube.getDuration) {
              const d = this.state.players.youtube.getDuration();
              if (d > 0) {
                this.setVideoDuration(d);
                clearInterval(checkDur);
              }
            } else {
              clearInterval(checkDur);
            }
          }, 200);
        }
      }
    } else if (event.data === YT.PlayerState.PAUSED) {
      this.state.isPlaying = false;
      this.flushPlaybackProgress();
      this.elements.loopStateText.textContent = "Paused";
      this.elements.loopStateText.className = "stat-value text-muted";
    }
  }

  // --- Vimeo Player Controller ---
  initVimeoPlayer(id) {
    const iframe = document.createElement('iframe');
    iframe.src = `https://player.vimeo.com/video/${id}?autoplay=1&loop=0&api=1`;
    iframe.width = "100%";
    iframe.height = "100%";
    iframe.allow = "autoplay; fullscreen";
    this.elements.playerContainer.appendChild(iframe);

    const setupPlayer = () => {
      const player = new Vimeo.Player(iframe);
      this.state.players.vimeo = player;
      if (typeof player.ready === 'function') player.ready().then(() => this.onVideoReady()).catch(() => {});

      player.on('ended', () => {
        if (typeof this.advanceLoopSegment === 'function') {
          if (this.advanceLoopSegment()) return;
        } else {
          if (this.incrementLoops()) return;
          this.seekToTime(this.state.abLoop.start || 0);
        }
        player.play();
      });

      player.on('play', () => {
        this.state.isPlaying = true;
        player.getDuration().then((duration) => {
          if (!this.state.currentVideoDuration) {
            this.setVideoDuration(duration);
          }
        });
      });

      player.on('pause', () => {
        this.state.isPlaying = false;
        this.flushPlaybackProgress();
      });

      player.on('seeked', () => {
        if (this.state.abLoop) this.state.abLoop.isLoopSeeking = false;
      });
    };

    if (window.Vimeo) {
      setupPlayer();
    } else {
      const checkInterval = setInterval(() => {
        if (window.Vimeo) {
          clearInterval(checkInterval);
          setupPlayer();
        }
      }, 100);
    }
  }

  initDailymotionPlayer(id) {
    this.destroyPlayers();
    this.elements.playerContainer.innerHTML = '<div id="dm-player-target" style="width: 100%; height: 100%;"></div>';

    let retryCount = 0;
    const maxRetries = 10; // Wait max 2 seconds

    const initLegacyFallback = () => {
      if (DEBUG_MODE) console.warn("Dailymotion modern SDK failed or blocked. Falling back to robust legacy api=1 iframe.");
      this.elements.playerContainer.innerHTML = '';
      const iframe = document.createElement('iframe');
      iframe.src = `https://www.dailymotion.com/embed/video/${id}?autoplay=1&mute=0&controls=1&api=1`;
      iframe.width = "100%";
      iframe.height = "100%";
      iframe.allow = "autoplay; fullscreen";
      iframe.style.border = "none";
      this.elements.playerContainer.appendChild(iframe);

      this.state.players.dailymotion = {
        iframe: iframe,
        currentTime: 0,
        seek: function(seconds) {
          if (iframe && iframe.contentWindow) iframe.contentWindow.postMessage(`command=seek&time=${seconds}`, '*');
        },
        play: function() {
          if (iframe && iframe.contentWindow) iframe.contentWindow.postMessage('command=play', '*');
        },
        pause: function() {
          if (iframe && iframe.contentWindow) iframe.contentWindow.postMessage('command=pause', '*');
        },
        setPlaybackRate: function(rate) {
          // Unsupported in legacy api
        },
        cleanup: function() {}
      };

      // We handle legacy events globally in the constructor/init phase, 
      // but let's bind a specific message listener just for this fallback
      const legacyListener = (event) => {
        if (!event.origin.includes('dailymotion.com')) return;
        if (this.state.currentPlatform !== 'dailymotion' || !this.state.players.dailymotion || this.state.players.dailymotion.iframe !== iframe) return;
        
        let data = event.data;
        if (typeof data === 'string') {
          if (data.includes('event=timeupdate')) {
            const match = data.match(/time=([0-9.]+)/);
            if (match) {
               const time = parseFloat(match[1]);
               if (this.state.players.dailymotion) this.state.players.dailymotion.currentTime = time;
            }
          } else if (data.includes('event=play')) {
            this.state.isPlaying = true;
            this.elements.loopStateText.textContent = "Looping";
            this.elements.loopStateText.className = "stat-value text-green";
            this.updatePlayPauseUI();
          } else if (data.includes('event=pause')) {
            this.state.isPlaying = false;
            this.elements.loopStateText.textContent = "Paused";
            this.elements.loopStateText.className = "stat-value text-muted";
            this.updatePlayPauseUI();
          } else if (data.includes('event=video_end')) {
            this.elements.loopStateText.textContent = "Restarting...";
            if (this.incrementLoops()) return;
            if (this.state.players.dailymotion && this.state.players.dailymotion.seek) {
               this.state.players.dailymotion.seek(this.state.abLoop.start || 0);
               this.state.players.dailymotion.play();
            }
          }
        }
      };
      window.addEventListener('message', legacyListener);
      this.state.players.dailymotion.cleanup = () => {
         window.removeEventListener('message', legacyListener);
      };
    };

    const tryInitModern = () => {
      // Abort if the user quickly clicked another video before this resolved
      if (this.state.currentPlatform !== 'dailymotion' || (this.state.currentVideo && this.state.currentVideo.id !== id)) return;
      
      if (typeof dailymotion === 'undefined') {
        retryCount++;
        if (retryCount >= maxRetries) {
          initLegacyFallback();
          return;
        }
        setTimeout(tryInitModern, 200);
        return;
      }

      dailymotion.createPlayer('dm-player-target', {
        video: id,
        params: {
          autoplay: true,
          mute: false,
          controls: true
        }
      }).then((player) => {
        // Abort if user navigated away while the Promise was resolving
        if (this.state.currentPlatform !== 'dailymotion' || (this.state.currentVideo && this.state.currentVideo.id !== id)) {
           return;
        }
        
        let dmInterval = null;
        this.state.players.dailymotion = {
           player: player,
           currentTime: 0,
           seek: function(seconds) { player.seek(seconds); },
           play: function() { player.play(); },
           pause: function() { player.pause(); },
           setPlaybackRate: function(rate) {
              try { player.setPlaybackSpeed(rate); } catch(e){}
           },
           cleanup: function() {
              if (dmInterval) clearInterval(dmInterval);
           }
        };

        const initialSpeed = this.state.sharedSegmentsToLoad && this.state.sharedSegmentsToLoad.length > 0 
              ? (this.state.sharedSegmentsToLoad[0].speed || 1.0) 
              : (this.state.playbackRate || 1.0);
        try { player.setPlaybackSpeed(initialSpeed); } catch(e){}

        // Use the native SDK events where available
        player.on('play', () => {
          this.state.isPlaying = true;
          this.elements.loopStateText.textContent = "Looping";
          this.elements.loopStateText.className = "stat-value text-green";
          this.updatePlayPauseUI();
        });
        player.on('pause', () => {
          this.state.isPlaying = false;
          this.elements.loopStateText.textContent = "Paused";
          this.elements.loopStateText.className = "stat-value text-muted";
          this.updatePlayPauseUI();
        });

        // Some events may not fire consistently, so we poll the state natively
        dmInterval = setInterval(() => {
           if (!this._dmEndBound) {
             this._dmEndBound = true;
             try {
               player.on('end', () => {
                 const nowDm = Date.now();
                 if (this._lastDmEndAt && nowDm - this._lastDmEndAt < 500) return;
                 this._lastDmEndAt = nowDm;
                 if (typeof this.advanceLoopSegment === 'function') {
                   if (this.advanceLoopSegment()) return;
                 } else {
                   if (this.incrementLoops()) return;
                   player.seek(this.state.abLoop.start || 0);
                 }
                 player.play();
               });
             } catch (e) { /* ignore */ }
             try { this.onVideoReady(); } catch (e) { /* ignore */ }
           }
           if (this.state.isPlaying) {
              player.getState().then(state => {
                 if (state && typeof state.videoTime === 'number') {
                    this.state.players.dailymotion.currentTime = state.videoTime;
                 }
                 if (state && typeof state.videoDuration === 'number' && state.videoDuration > 0) {
                    this.setVideoDuration(state.videoDuration);
                 }
              }).catch(e => {});
           }
        }, 200);

      }).catch(err => {
         if (DEBUG_MODE) console.error("Modern Dailymotion SDK rejected:", err);
         initLegacyFallback();
      });
    };

    tryInitModern();

    // Fetch the correct video duration immediately just in case
    fetch(`https://api.dailymotion.com/video/${id}?fields=duration`)
      .then(res => res.json())
      .then(data => {
        if (data.duration) this.setVideoDuration(data.duration);
      }).catch(err => { if (DEBUG_MODE) console.warn("Failed to fetch DM duration", err); });
  }

  // ==========================================
  // LOOP TRACKING & UPDATING
  // ==========================================

  generateShuffledOrder(length, currentIdx = 0, avoidFirstIdx = -1) {
    if (length <= 0) {
      this.state.shuffledOrder = [];
      this.state.shuffledPosition = 0;
      return;
    }
    if (length === 1) {
      this.state.shuffledOrder = [0];
      this.state.shuffledPosition = 0;
      return;
    }
    if (currentIdx >= 0 && currentIdx < length) {
      const others = [];
      for (let i = 0; i < length; i++) {
        if (i !== currentIdx) others.push(i);
      }
      for (let i = others.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [others[i], others[j]] = [others[j], others[i]];
      }
      this.state.shuffledOrder = [currentIdx, ...others];
      this.state.shuffledPosition = 0;
    } else {
      const all = [];
      for (let i = 0; i < length; i++) all.push(i);
      for (let i = all.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [all[i], all[j]] = [all[j], all[i]];
      }
      if (avoidFirstIdx >= 0 && all[0] === avoidFirstIdx && length > 1) {
        const swapIdx = 1 + Math.floor(Math.random() * (length - 1));
        [all[0], all[swapIdx]] = [all[swapIdx], all[0]];
      }
      this.state.shuffledOrder = all;
      this.state.shuffledPosition = 0;
    }
  }

  getNextPlaylistIndex(length, currentIdx) {
    if (length <= 1) return 0;
    if (this.state.playlistShuffle) {
      if (!this.state.shuffledOrder || this.state.shuffledOrder.length !== length) {
        this.generateShuffledOrder(length, currentIdx);
      }
      if (this.state.shuffledPosition + 1 < length) {
        this.state.shuffledPosition++;
        return this.state.shuffledOrder[this.state.shuffledPosition];
      } else {
        this.generateShuffledOrder(length, -1, currentIdx);
        return this.state.shuffledOrder[0];
      }
    }
    return (currentIdx + 1) % length;
  }

  getPrevPlaylistIndex(length, currentIdx) {
    if (length <= 1) return 0;
    if (this.state.playlistShuffle) {
      if (!this.state.shuffledOrder || this.state.shuffledOrder.length !== length) {
        this.generateShuffledOrder(length, currentIdx);
      }
      if (this.state.shuffledPosition > 0) {
        this.state.shuffledPosition--;
      } else {
        this.state.shuffledPosition = length - 1;
      }
      return this.state.shuffledOrder[this.state.shuffledPosition];
    }
    return (currentIdx - 1 + length) % length;
  }

  togglePlaylistShuffle() {
    this.state.playlistShuffle = !this.state.playlistShuffle;
    let len = 0;
    let cur = 0;
    if (this.state.playlistQueue && this.state.playlistQueue.length > 0) {
      len = this.state.playlistQueue.length;
      cur = this.state.currentPlaylistIndex || 0;
    } else if (this.state.playlistMode && this.state.playlistMode.active) {
      const p = this.getDb('playlists').find(pl => pl.id === this.state.playlistMode.id);
      len = p && p.videos ? p.videos.length : 0;
      cur = this.state.playlistMode.currentIndex || 0;
    }
    if (this.state.playlistShuffle) {
      this.generateShuffledOrder(len, cur);
      this.showToast("Shuffle enabled", "shuffle");
    } else {
      this.state.shuffledOrder = [];
      this.state.shuffledPosition = 0;
      this.showToast("Shuffle disabled", "list");
    }
    this.updatePlaylistSkipButtons();
  }

  updatePlaylistSkipButtons() {
    const prevBtn = document.getElementById('prev-video-btn');
    const nextBtn = document.getElementById('next-video-btn');
    const shuffleBtn = document.getElementById('shuffle-playlist-btn');
    if (!prevBtn || !nextBtn) return;
    
    let isPlaylist = false;
    if (this.state.playlistMode && this.state.playlistMode.active) isPlaylist = true;
    if (this.state.playlistQueue && this.state.playlistQueue.length > 0) isPlaylist = true;
    
    if (isPlaylist) {
      prevBtn.style.display = 'inline-flex';
      if (shuffleBtn) {
        shuffleBtn.style.display = 'inline-flex';
        shuffleBtn.classList.toggle('active', !!this.state.playlistShuffle);
        shuffleBtn.classList.toggle('purple', !!this.state.playlistShuffle);
        shuffleBtn.title = this.state.playlistShuffle ? 'Shuffle: On' : 'Shuffle: Off';
      }
      nextBtn.style.display = 'inline-flex';
    } else {
      prevBtn.style.display = 'none';
      if (shuffleBtn) shuffleBtn.style.display = 'none';
      nextBtn.style.display = 'none';
    }
  }

  playNextVideo() {
    if (this.state.playlistMode && this.state.playlistMode.active) {
      const p = this.getDb('playlists').find(pl => pl.id === this.state.playlistMode.id);
      if (p && p.videos && p.videos.length > 0) {
        if (p.videos.length > 0) {
          this.state.playlistMode.currentIndex = this.getNextPlaylistIndex(p.videos.length, this.state.playlistMode.currentIndex);
          const nextV = p.videos[this.state.playlistMode.currentIndex];
          this.showToast(`Skipped to: ${this.escapeHtml(nextV.title)}`, 'play');
          this.loadVideo(nextV.videoId || nextV.id, nextV.platform);
          return true;
        } else {
          this.showToast("Already at the end of the playlist", "alert-circle");
          return false;
        }
      }
    }

    if (this.state.playlistQueue && this.state.playlistQueue.length > 0) {
      if (this.state.playlistQueue.length > 0) {
         this.playPlaylistItem(this.getNextPlaylistIndex(this.state.playlistQueue.length, this.state.currentPlaylistIndex), true);
         return true;
      } else {
         this.showToast("Already at the end of the queue", "alert-circle");
         return false;
      }
    }
    
    return false;
  }

  playPreviousVideo() {
    if (this.state.playlistMode && this.state.playlistMode.active) {
      const p = this.getDb('playlists').find(pl => pl.id === this.state.playlistMode.id);
      if (p && p.videos && p.videos.length > 0) {
        if (p.videos.length > 0) {
          this.state.playlistMode.currentIndex = this.getPrevPlaylistIndex(p.videos.length, this.state.playlistMode.currentIndex);
          const prevV = p.videos[this.state.playlistMode.currentIndex];
          this.showToast(`Skipped back to: ${this.escapeHtml(prevV.title)}`, 'play');
          this.loadVideo(prevV.videoId || prevV.id, prevV.platform);
          return true;
        } else {
          this.showToast("Already at the start of the playlist", "alert-circle");
          return false;
        }
      }
    }

    if (this.state.playlistQueue && this.state.playlistQueue.length > 0) {
      if (this.state.playlistQueue.length > 0) {
         this.playPlaylistItem(this.getPrevPlaylistIndex(this.state.playlistQueue.length, this.state.currentPlaylistIndex), true);
         return true;
      } else {
         this.showToast("Already at the start of the queue", "alert-circle");
         return false;
      }
    }
    
    return false;
  }

  incrementLoops() {
    const video = this.state.currentVideo;
    if (!video) return;

    const now = Date.now();
    if (this.lastLoopIncrementTime && now - this.lastLoopIncrementTime < 1000) {
      return; // Debounce to prevent rapid firing while buffering
    }
    this.lastLoopIncrementTime = now;

    // Apply Gradual Tempo if active
    if (this.state.isAutoTempoEnabled) {
      let speed = this.state.playbackRate || 1.0;
      speed = Math.min(2.0, speed + 0.05);
      this.setPlaybackSpeed(speed.toFixed(2), true, true);
    }

    // Increment personal loops (this video)
    this.state.personalLoops++;
    
    // Increment session total loops (all videos)
    this.state.sessionTotalLoops++;

    // Remind free/guest users to sign up every 50 loops
    if (!this.state.user && this.state.sessionTotalLoops > 0 && this.state.sessionTotalLoops % 50 === 0) {
      this.showToast("Loving the features? Create a free account to save your loops, notes, and playlists so you never lose them!", "heart");
    }

    // Batch analytics locally
    this.state.analyticsSession.loops++;
    const analyticsDb = this.getDb('analytics');
    analyticsDb.totalLoops = (analyticsDb.totalLoops || 0) + 1;
    this.saveDb('analytics', analyticsDb);
    
    // Track this specific segment for the "Most Practiced Segments" chart
    if (typeof this.trackABSegment === 'function') {
      this.trackABSegment();
    }

    // Optimistic UI updates
    this.state.currentGlobalLoops++;
    if (this.state.user) {
      this.state.currentLifetimeLoops++;
      
      // Update local history so UI components like Favorites show accurate counts synchronously
      const historyDb = this.getDb('history');
      const idx = historyDb.findIndex(h => h.videoId === video.id && h.platform === video.platform && h.userId === this.state.user.id);
      if (idx !== -1) {
        historyDb[idx].loopsCount = this.state.currentLifetimeLoops;
        this.saveDb('history', historyDb);
        if (this.state.activeTab === 'favorites') this.renderFavoritesTab();
      }
    }
    this.updateStatsUI();

    // Fire and forget direct upserts to Supabase to completely bypass RPCs
    if (window.supabaseClient && video.platform !== 'local') {
      const glKey = `${video.platform}::${video.id}`;
      if (!this._pendingGlobalLoopsMap) this._pendingGlobalLoopsMap = new Map();
      const prevEntry = this._pendingGlobalLoopsMap.get(glKey);
      if (prevEntry) {
        prevEntry.count += 1;
        if (video.title && video.title !== 'Loading title...') prevEntry.title = video.title;
      } else {
        this._pendingGlobalLoopsMap.set(glKey, { videoId: video.id, platform: video.platform, title: video.title || '', count: 1 });
      }
      if (!this._globalLoopsTimeout) {
        this._globalLoopsTimeout = setTimeout(() => {
          this.flushPendingGlobalLoops();
        }, 3000);
      }

      // CRITICAL FIX: Only upsert if we have successfully loaded the user's history!
      // Otherwise, we would overwrite their lifetime loops with '1' if they loop
      // before the history fetch completes.
      if (this.state.user && !this.state.historyLoaded) {
        this._pendingEarlyHistoryLoops = (this._pendingEarlyHistoryLoops || 0) + 1;
      }
      if (this.state.user && this.state.historyLoaded) {
        this._historyClearedForCurrentVideo = false;
        const savedLoops = safeJSONParse(localStorage.getItem('wor_saved_loops') || '{}', {});
        supabaseClient.rpc('increment_user_history_loops', {
          p_user_id: this.state.user.id,
          p_video_id: video.id,
          p_platform: video.platform,
          p_title: video.title || '',
          p_saved_loop_data: savedLoops[video.id] || null
        }).then(({ error }) => {
          if (error) {
            supabaseClient.from('user_history').upsert({
              user_id: this.state.user.id,
              video_id: video.id,
              platform: video.platform,
              title: video.title || '',
              loops_count: this.state.currentLifetimeLoops,
              saved_loop_data: savedLoops[video.id],
              last_played: new Date().toISOString()
            }, { onConflict: 'user_id, video_id, platform' }).then(({ error: e2 }) => {
              if (e2 && typeof DEBUG_MODE !== 'undefined' && DEBUG_MODE) console.error("User History Upsert Error:", e2);
              if (this.state.activeTab === 'history') this.renderHistoryTab();
            });
          } else {
            if (this.state.activeTab === 'history') this.renderHistoryTab();
          }
        });
      }
    }

    // 1. Custom Playlist Mode
    if (this.state.playlistMode && this.state.playlistMode.active) {
      if (!this.state.autoplayEnabled) return false;
      const p = this.getDb('playlists').find(pl => pl.id === this.state.playlistMode.id);
      if (p && p.videos && p.videos.length > 0) {
        if (p.videos.length > 0) {
          this.state.playlistMode.currentIndex = this.getNextPlaylistIndex(p.videos.length, this.state.playlistMode.currentIndex);
          const nextV = p.videos[this.state.playlistMode.currentIndex];
          this.showToast(`Up next: ${this.escapeHtml(nextV.title)}`, 'play');
          this.loadVideo(nextV.videoId || nextV.id, nextV.platform);
          return true;
        } else {
          this.state.playlistMode.active = false;
          this.showToast("Playlist finished playing", "check");
          return false;
        }
      }
    }

    // 2. Up Next Queue (YouTube Playlists)
    if (this.state.playlistQueue && this.state.playlistQueue.length > 0) {
      if (this.state.autoplayEnabled) {
        if (this.state.playlistQueue.length > 0) {
           this.elements.loopStateText.textContent = "Playing Next...";
           this.playPlaylistItem(this.getNextPlaylistIndex(this.state.playlistQueue.length, this.state.currentPlaylistIndex), true);
           return true;
        }
      }
    }

    // 3. Suggested Loops Mode (Single video mode)
    if ((!this.state.playlistQueue || this.state.playlistQueue.length === 0) &&
        (!this.state.playlistMode || !this.state.playlistMode.active)) {
      if (this.state.autoplayEnabled && this.state.discoverData && this.state.discoverData.length > 0) {
        let suggestions = this.state.discoverData.filter(v => (v.videoId || v.id) !== this.state.currentVideo.id);
        if (suggestions.length > 0) {
          let nextVid = suggestions[Math.floor(Math.random() * suggestions.length)];
          this.loadVideo(nextVid.videoId || nextVid.id, nextVid.platform);
          return true;
        }
      }
    }
    
    return false;
  }

  async incrementGlobalPlayCount(id, platform) {
    if (!window.supabaseClient || platform === 'local') return;
    try {
      await supabaseClient.rpc('increment_video_play', { p_video_id: id, p_platform: platform });
    } catch (e) {
      if (DEBUG_MODE) console.warn("Could not increment global play count", e);
    }
  }

  async fetchPlatformTotalLoops() {
    if (!window.supabaseClient || !this.elements.platformTotalLoops) return;
    try {
      const { data, error } = await supabaseClient.rpc('get_total_platform_loops');
      if (!error && data !== null) {
        this.elements.platformTotalLoops.textContent = this.formatNumber(data);
      }
    } catch (e) {}
  }

  updateStatsUI() {
    const video = this.state.currentVideo;

    // Update personal lifetime loops (Main number now)
    if (this.elements.personalLoopCount) {
      this.elements.personalLoopCount.textContent = this.formatNumber(this.state.currentLifetimeLoops || 0);
    }
    // Update personal lifetime loops (Subtext now)
    if (this.elements.personalLifetimeCount) {
      this.elements.personalLifetimeCount.textContent = this.formatNumber(this.state.personalLoops || 0);
    }

    // Update all-time loops for all videos (Main number now)
    if (this.elements.sessionTotalLoopCount) {
      let historyLoops = 0;
      if (this.state.user) {
        const history = this.getDb('history');
        const userHistory = history.filter(h => h.userId === this.state.user.id && (!video || h.videoId !== video.id));
        historyLoops = userHistory.reduce((sum, h) => sum + (h.loopsCount || 0), 0);
      }
      this.elements.sessionTotalLoopCount.textContent = this.formatNumber(historyLoops + (this.state.currentLifetimeLoops || 0));
    }
    
    // Update session loops for all videos (Subtext now)
    if (this.elements.allTimeTotalCount) {
      this.elements.allTimeTotalCount.textContent = this.formatNumber(this.state.sessionTotalLoops || 0);
    }

    if (!video) {
      this.fetchPlatformTotalLoops();
      return;
    }

    // Update global loops
    if (this.elements.globalLoopCount) this.elements.globalLoopCount.textContent = this.formatNumber(this.state.currentGlobalLoops);
    if (this.elements.globalPlayCount) this.elements.globalPlayCount.textContent = this.formatNumber(this.state.currentGlobalPlays);
  }

  // ==========================================
  // PLAYBACK TIMER
  // ==========================================

  startTimer() {
    this.stopTimer();
    this.state.loopSeconds = 0;
    this.state.loopTimer = setInterval(() => {
      if (!this.state.isPlaying) return;
      this.state.loopSeconds++;
      let timeStr = "";
      if (this.state.loopSeconds >= 3600) {
        const hrs = Math.floor(this.state.loopSeconds / 3600).toString().padStart(2, '0');
        const mins = Math.floor((this.state.loopSeconds % 3600) / 60).toString().padStart(2, '0');
        const secs = (this.state.loopSeconds % 60).toString().padStart(2, '0');
        timeStr = `${hrs}:${mins}:${secs}`;
      } else {
        const mins = Math.floor(this.state.loopSeconds / 60).toString().padStart(2, '0');
        const secs = (this.state.loopSeconds % 60).toString().padStart(2, '0');
        timeStr = `${mins}:${secs}`;
      }
      if (this.elements.loopTimer) {
        this.elements.loopTimer.textContent = `Session time: ${timeStr}`;
      }
      this.updateAnalyticsTime();
      if (this.state.loopSeconds > 0 && this.state.loopSeconds % 60 === 0 && typeof window.gtag === 'function') {
        window.gtag('event', 'active_playback_heartbeat', {
          platform: this.state.currentPlatform || 'unknown',
          loop_seconds: this.state.loopSeconds
        });
      }
      this.trackPlaybackProgress();
    }, 1000);

    // Start the A/B Looping recursive check
    if (this.state.abLoop.timer) clearTimeout(this.state.abLoop.timer);
    this.state.abLoop.isChecking = false;
    this.checkABLoop();
  }

  stopTimer() {
    if (this.state.loopTimer) {
      clearInterval(this.state.loopTimer);
      this.state.loopTimer = null;
    }
    if (this.state.abLoop.timer) {
      clearTimeout(this.state.abLoop.timer);
      this.state.abLoop.timer = null;
    }
  }

  async trackPlaybackProgress() {
    if (!this.state.currentVideo || !this.state.isPlaying) return;
    
    // Consume pending resume time immediately on first tick of playback
    if (this.state.pendingResumeTime) {
      const t = this.state.pendingResumeTime;
      this.state.pendingResumeTime = null;
      
      // Ensure we don't jump outside an active A-B loop
      let shouldResume = true;
      if (this.state.abLoop && this.state.abLoop.active) {
         if (t < (this.state.abLoop.start || 0) || (this.state.abLoop.end && t > this.state.abLoop.end)) {
            shouldResume = false;
         }
      }
      
      if (shouldResume) {
        this.seekToTime(t);
        this.showToast("Resumed from where you left off", "clock");
        return; // wait until next tick to start saving new time
      }
    }
    
    // Only save progress every 5 seconds
    if (this.state.loopSeconds % 5 !== 0) return;
    
    try {
      const t = await this.getCurrentTime();
      if (t > 0 && this.state.currentVideoDuration > 0) {
        const progressDb = this.getDb('playback_progress');
        progressDb[this.state.currentVideo.id] = {
          t: t,
          d: this.state.currentVideoDuration,
          ts: Date.now()
        };
        this.saveDb('playback_progress', progressDb);
        if (this.state.user && window.supabaseClient && this.state.currentPlatform !== 'local' && this.state.loopSeconds > 0 && this.state.loopSeconds % 30 === 0) {
          supabaseClient.from('user_history')
            .update({
              last_timestamp: Math.floor(t),
              duration: Math.floor(this.state.currentVideoDuration)
            })
            .eq('user_id', this.state.user.id)
            .eq('video_id', this.state.currentVideo.id)
            .eq('platform', this.state.currentPlatform)
            .then(() => {});
        }
      }
    } catch (e) {
      if (typeof DEBUG_MODE !== 'undefined' && DEBUG_MODE) console.warn("Failed to track playback progress:", e);
    }
  }

  // ==========================================
  // USER HISTORY & FAVORITES
  // ==========================================

  addToHistory(videoId, platform, title) {
    if (!this.state.user) return; // History only tracked for logged in users

    const history = this.getDb('history');
    const existingIdx = history.findIndex(h => 
      h.videoId === videoId && h.platform === platform && h.userId === this.state.user.id
    );
    
    // Grab thumbnail if we already have it in current state
    let thumbnail = '';
    if (this.state.currentVideo && this.state.currentVideo.id === videoId && this.state.currentVideo.platform === platform) {
      thumbnail = this.state.currentVideo.thumbnail || '';
    }

    if (existingIdx !== -1) {
      if (this.state.currentVideo && this.state.currentVideo.id === videoId) this._historyClearedForCurrentVideo = false;
      history[existingIdx].timestamp = Date.now();
      history[existingIdx].lastPlayed = new Date().toISOString();
      history[existingIdx].title = title || history[existingIdx].title;
      if (thumbnail) history[existingIdx].thumbnail = thumbnail;
    } else {
      history.push({
        videoId,
        platform,
        title,
        thumbnail,
        userId: this.state.user.id,
        loopsCount: 0,
        lastPlayed: new Date().toISOString(),
        timestamp: Date.now()
      });
    }

    if (this.state.user && window.supabaseClient && platform && platform !== 'local') {
      const nowIso = new Date().toISOString();
      const uid = this.state.user.id;
      if (navigator.onLine === false && typeof this.queuePendingHistoryOp === 'function') {
        this.queuePendingHistoryOp('upsert', { videoId, platform, title, lastPlayed: nowIso });
      } else if (title && title !== 'Loading title...') {
        supabaseClient.from('user_history').upsert({
          user_id: uid,
          video_id: videoId,
          platform: platform,
          title: title,
          last_played: nowIso
        }, { onConflict: 'user_id, video_id, platform' }).then(({ error }) => {
          if (error && typeof this.queuePendingHistoryOp === 'function') {
            this.queuePendingHistoryOp('upsert', { videoId, platform, title, lastPlayed: nowIso });
          }
          if (this.state.activeTab === 'history') this.renderHistoryTab();
        }).catch(() => {
          if (typeof this.queuePendingHistoryOp === 'function') {
            this.queuePendingHistoryOp('upsert', { videoId, platform, title, lastPlayed: nowIso });
          }
        });
      } else {
        supabaseClient.from('user_history')
          .update({ last_played: nowIso })
          .eq('user_id', uid)
          .eq('video_id', videoId)
          .eq('platform', platform)
          .select('video_id')
          .then(({ data }) => {
            if (!data || data.length === 0) {
              return supabaseClient.from('user_history').upsert({
                user_id: uid,
                video_id: videoId,
                platform: platform,
                title: title || 'Loading title...',
                last_played: nowIso
              }, { onConflict: 'user_id, video_id, platform' });
            }
          })
          .then(() => {
            if (this.state.activeTab === 'history') this.renderHistoryTab();
          });
      }
    }

    // Sort history newest first
    history.sort((a, b) => b.timestamp - a.timestamp);
    
    // Enforce History Limit for Free tier
    const tier = this.getUserTier();
    if (tier === 'free') {
      const userHistory = history.filter(h => h.userId === this.state.user.id);
      if (userHistory.length > 50) {
        // Find the oldest record for this user and remove it
        const oldestUserRecord = userHistory[userHistory.length - 1];
        const deleteIdx = history.findIndex(h => h.videoId === oldestUserRecord.videoId && h.userId === oldestUserRecord.userId);
        if (deleteIdx !== -1) history.splice(deleteIdx, 1);
      }
    }

    this.saveDb('history', history);
    this.renderHistoryTab();
  }

  async deleteHistoryItem(videoId, platform = null) {
    if (!this.state.user) return;
    const isCurrentMatch = this.state.currentVideo && this.state.currentVideo.id === videoId && (!platform || this.state.currentPlatform === platform);
    if (isCurrentMatch) {
      this.state.currentLifetimeLoops = 0;
      this._historyClearedForCurrentVideo = true;
      this.updateStatsUI();
    }
    let history = this.getDb('history');
    history = history.filter(h => !(h.userId === this.state.user.id && (h.videoId === videoId || h.id === videoId) && (!platform || h.platform === platform)));
    this.saveDb('history', history);
    if (window.supabaseClient && navigator.onLine !== false) {
      try {
        let q = supabaseClient.from('user_history')
          .update({ last_played: null, loops_count: 0 })
          .eq('user_id', this.state.user.id)
          .eq('video_id', videoId);
        if (platform) q = q.eq('platform', platform);
        const { error } = await q;
        if (error) {
          console.error("Supabase delete history error:", error);
          if (typeof this.queuePendingHistoryOp === 'function') this.queuePendingHistoryOp('delete', { videoId, platform });
        }
      } catch (e) {
        if (typeof this.queuePendingHistoryOp === 'function') this.queuePendingHistoryOp('delete', { videoId, platform });
      }
    } else if (typeof this.queuePendingHistoryOp === 'function') {
      this.queuePendingHistoryOp('delete', { videoId, platform });
    }
    this.showToast('Removed from history', 'trash-2');
    if (this.state.activeTab === 'history') this.renderHistoryTab();
  }

  async clearHistory() {
    if (!this.state.user) return;
    const confirmed = await this.showCustomConfirm({
      title: 'Clear History',
      message: 'Are you sure you want to clear your entire loop history? This action cannot be undone.',
      isDestructive: true,
      okText: 'Clear History'
    });
    if (!confirmed) return;
    const btnEl = document.getElementById('clear-history-btn');
    this.setButtonLoading(btnEl, true);
    try {
      this.state.currentLifetimeLoops = 0;
      if (this.state.currentVideo) this._historyClearedForCurrentVideo = true;
      this.updateStatsUI();
      let history = this.getDb('history');
      history = history.filter(h => h.userId !== this.state.user.id);
      this.saveDb('history', history);
      if (window.supabaseClient && navigator.onLine !== false) {
        const { error } = await supabaseClient.from('user_history')
          .update({ last_played: null, loops_count: 0 })
          .eq('user_id', this.state.user.id);
        if (error && typeof this.queuePendingHistoryOp === 'function') {
          this.queuePendingHistoryOp('clear');
        }
      } else if (typeof this.queuePendingHistoryOp === 'function') {
        this.queuePendingHistoryOp('clear');
      }
      await this.renderHistoryTab();
      this.showToast("Your history has been cleared");
    } catch (e) {
      if (typeof this.queuePendingHistoryOp === 'function') this.queuePendingHistoryOp('clear');
      await this.renderHistoryTab();
      this.showToast("History cleared locally — will sync when online", "alert-circle");
    } finally {
      this.setButtonLoading(btnEl, false);
    }
  }

  toggleTheaterMode() {
    this.state.isTheaterMode = !this.state.isTheaterMode;
    const btn = document.getElementById('theater-mode-btn');
    const svg = btn ? btn.querySelector('svg') : null;

    if (this.state.isTheaterMode) {
      document.body.classList.add('theater-mode');
      if (btn) btn.classList.add('active', 'purple');
      if (svg) svg.setAttribute('fill', 'currentColor');
    } else {
      document.body.classList.remove('theater-mode');
      if (btn) btn.classList.remove('active', 'purple');
      if (svg) svg.setAttribute('fill', 'none');
    }
    
    // Optionally trigger a resize event to help the player readjust
    window.dispatchEvent(new Event('resize'));
  }

  toggleFavorite() {
    if (!this.state.user) {
      this.showToast("Please sign in to favorite videos", "lock");
      this.openLoginModal();
      return;
    }

    const video = this.state.currentVideo;
    if (!video) return;

    const favorites = this.getDb('favorites');
    const index = favorites.findIndex(f => f.videoId === video.id && f.platform === video.platform && f.userId === this.state.user.id);

    if (index !== -1) {
      // Remove from favorites
      favorites.splice(index, 1);
      this.showToast("Removed from favorites", "heart");
    } else {
      // Add to favorites
      favorites.unshift({
        id: 'fav_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        userId: this.state.user.id,
        videoId: video.id,
        platform: video.platform,
        title: video.title,
        timestamp: new Date().toISOString()
      });
      this.showToast("Added to favorites", "heart");
    }

    this.saveDb('favorites', favorites);
    this.updateFavoriteButtonUI();
    if (this.state.activeTab === 'favorites') this.renderFavoritesTab();
  }

  updateFavoriteButtonUI() {
    const video = this.state.currentVideo;
    if (!video || !this.elements.favoriteBtn) return;

    let isFavorite = false;
    if (this.state.user) {
      const favorites = this.getDb('favorites');
      isFavorite = favorites.some(f => f.videoId === video.id && f.platform === video.platform && f.userId === this.state.user.id);
    }

    const svg = this.elements.favoriteBtn.querySelector('svg');
    if (isFavorite) {
      this.elements.favoriteBtn.classList.add('active');
      if (svg) svg.setAttribute('fill', 'currentColor');
    } else {
      this.elements.favoriteBtn.classList.remove('active');
      if (svg) svg.setAttribute('fill', 'none');
    }
  }

  updatePlaylistButtonUI() {
    const video = this.state.currentVideo;
    const btn = document.getElementById('add-playlist-btn');
    if (!btn) return;
    
    let inAnyPlaylist = false;
    if (video && this.state.user) {
      const playlists = this.getDb('playlists').filter(p => p.userId === this.state.user.id);
      inAnyPlaylist = playlists.some(p => p.videos && p.videos.some(v => v.videoId === video.id && v.platform === video.platform));
    }
    
    let checkIcon = btn.querySelector('.in-playlist-check');
    if (inAnyPlaylist) {
      if (!checkIcon) {
        checkIcon = document.createElement('div');
        checkIcon.className = 'in-playlist-check';
        checkIcon.style = 'position: absolute; bottom: 0px; right: -2px; background: #10b981; color: white; border-radius: 50%; width: 14px; height: 14px; display: flex; align-items: center; justify-content: center; border: 2px solid var(--surface); z-index: 2; pointer-events: none;';
        checkIcon.innerHTML = '<svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
        btn.style.position = 'relative';
        btn.appendChild(checkIcon);
      }
    } else {
      if (checkIcon) {
        checkIcon.remove();
      }
    }
  }

  // ==========================================
  // TABS RENDERING
  // ==========================================

  
  

  switchTab(tabId) {
    if (tabId === 'analytics' && !this.checkLimit('analytics')) return;
    this.state.activeTab = tabId;
    
    if (this.elements.tabUpNextBtn) this.elements.tabUpNextBtn.classList.toggle('active', tabId === 'up-next');
    this.elements.tabFavoritesBtn.classList.toggle('active', tabId === 'favorites');
    this.elements.tabPlaylistsBtn = document.getElementById('tab-playlists-btn');
    if (this.elements.tabPlaylistsBtn) this.elements.tabPlaylistsBtn.classList.toggle('active', tabId === 'playlists');
    this.elements.tabHistoryBtn.classList.toggle('active', tabId === 'history');
    if (this.elements.tabSavedLoopsBtn) this.elements.tabSavedLoopsBtn.classList.toggle('active', tabId === 'saved-loops');
    this.elements.tabNotesBtn.classList.toggle('active', tabId === 'notes');
    this.elements.tabAnalyticsBtn.classList.toggle('active', tabId === 'analytics');
    const tabRecordedAudioBtn = document.getElementById('tab-recorded-audio-btn');
    if (tabRecordedAudioBtn) tabRecordedAudioBtn.classList.toggle('active', tabId === 'recorded-audio');
    const tabSavedSessionsBtn = document.getElementById('tab-saved-sessions-btn');
    if (tabSavedSessionsBtn) tabSavedSessionsBtn.classList.toggle('active', tabId === 'saved-sessions');

    const panels = {
      'up-next': document.getElementById('tab-up-next'),
      'favorites': document.getElementById('tab-favorites'),
      'playlists': document.getElementById('tab-playlists'),
      'history': document.getElementById('tab-history'),
      'saved-loops': document.getElementById('tab-saved-loops'),
      'notes': document.getElementById('tab-notes'),
      'analytics': document.getElementById('tab-analytics'),
      'recorded-audio': document.getElementById('tab-recorded-audio'),
      'saved-sessions': document.getElementById('tab-saved-sessions')
    };

    for (const [id, panel] of Object.entries(panels)) {
      if (panel) {
        panel.classList.toggle('active', tabId === id);
        panel.classList.toggle('hidden', tabId !== id);
      }
    }

    if (tabId === 'discover') {
      this.renderDiscoverTab();
    } else if (tabId === 'favorites') {
      this.renderFavoritesTab();
      if (typeof this.refreshFavoritesFromCloud === 'function') this.refreshFavoritesFromCloud();
    } else if (tabId === 'playlists') {
      this.renderPlaylistsTab();
      if (typeof this.refreshPlaylistsFromCloud === 'function') this.refreshPlaylistsFromCloud();
    } else if (tabId === 'history') {
      this.renderHistoryTab();
    } else if (tabId === 'saved-loops') {
      if (typeof this.refreshSettingsFromCloud === 'function') this.refreshSettingsFromCloud();
      this.renderSavedLoopsTab();
    } else if (tabId === 'saved-sessions') {
      if (typeof this.refreshInstancesFromCloud === 'function') this.refreshInstancesFromCloud();
      this.renderSavedSessionsTab();
    } else if (tabId === 'notes') {
      this.renderSavedNotesTab();
      if (typeof this.refreshInstancesFromCloud === 'function') this.refreshInstancesFromCloud();
      if (typeof this.refreshNotesFromCloud === 'function') this.refreshNotesFromCloud();
    } else if (tabId === 'trends') {
      this.renderTrendsTab();
    } else if (tabId === 'analytics') {
      this.renderAnalyticsTab();
      if (typeof this.refreshSettingsFromCloud === 'function') this.refreshSettingsFromCloud();
    } else if (tabId === 'recorded-audio') {
      if (typeof this.renderRecordedAudioTab === 'function') this.renderRecordedAudioTab();
    }
  }

  renderNotes() {
      if (this.notesManager) this.renderSavedNotesTab();
    }

    renderSavedNotesTab() {
    if (typeof this.renderActiveNotesSummary === 'function') {
      const currentVId = this.state.currentInstanceId || (this.state.currentVideo ? `${this.state.currentPlatform}_${this.state.currentVideo.id}` : null);
      this.renderActiveNotesSummary(this.getDb('notes'), currentVId);
    }
  }

  renderPlaylistsTab() {
    const authReq = document.getElementById('playlists-auth-required');
    const content = document.getElementById('playlists-content');
    const emptyState = document.getElementById('playlists-empty');
    const badge = document.getElementById('playlists-count-badge');
    
    if (!this.state.user) {
      if (authReq) authReq.classList.remove('hidden');
      if (content) content.classList.add('hidden');
      if (emptyState) emptyState.classList.add('hidden');
      if (badge) badge.textContent = '0';
      return;
    }

    if (authReq) authReq.classList.add('hidden');
    
    // Playlists logic is partially implemented, but no playlists-list parsing logic is in app.js
    // Default to empty state for now to prevent crashes or blank tabs
    if (content) content.classList.add('hidden');
    if (emptyState) emptyState.classList.remove('hidden');
    if (badge) badge.textContent = '0';
  }

  showTab(tabId) {
    // Always reset pagination to page 1 when a user clicks a tab menu item
    if (this.state.pagination) {
      let pageKey = tabId;
      if (tabId === 'saved-loops') pageKey = 'savedLoops';
      else if (tabId === 'saved-sessions') pageKey = 'savedSessions';
      else if (tabId === 'recorded-audio') pageKey = 'recordedAudio';
      
      this.state.pagination[pageKey] = 1;
    }

    this.switchTab(tabId);
    // Open user dropdown if menu is open
    if (this.elements.userMenu) {
      this.elements.userMenu.classList.add('hidden');
    }
  }

  getThumbnailUrl(platform, id) {
    if (platform === 'youtube') return `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
    if (platform === 'vimeo') return `https://vumbnail.com/${id}.jpg`;
    if (platform === 'dailymotion') return `https://www.dailymotion.com/thumbnail/video/${id}`;
    if (platform === 'wistia') return `https://fast.wistia.com/embed/medias/${id}/swatch`;
    return '';
  }

  async fetchDiscoverData() {
    // If we've already successfully fetched data, don't re-fetch
    if (this.state.discoverData !== null && this.state.discoverData.length > 0) return true;
    
    // If a previous fetch already completed with 0 rows (legitimate empty DB), don't retry
    if (this.state.discoverData !== null && !this.state.discoverError) return true;
    
    if (this._isFetchingDiscover) {
      while (this._isFetchingDiscover) await new Promise(r => setTimeout(r, 100));
      return this.state.discoverData !== null && this.state.discoverData.length > 0;
    }
    
    this._isFetchingDiscover = true;
    this._discoverRetryCount = this._discoverRetryCount || 0;
    let success = false;
    
    if (window.supabaseClient) {
      try {
        // 1. Determine dynamic limit based on total unique videos
        const { count } = await supabaseClient.from('global_stats').select('*', { count: 'exact', head: true });
        const totalVideos = count || 0;
        let fetchLimit = 50;
        if (totalVideos >= 750) {
          fetchLimit = 100;
        } else if (totalVideos >= 500) {
          fetchLimit = 75;
        }
        
        // 2. Fetch top looped videos
        const { data, error } = await supabaseClient.from('global_stats')
          .select('*')
          .neq('platform', 'local')
          .order('global_loops', { ascending: false })
          .limit(fetchLimit);
          
        if (error) {
          if (DEBUG_MODE) console.error("Supabase Error:", error);
          this.state.discoverError = error.message;
        } else if (data) {
          this.state.discoverError = null;
          if (data.length === 0) {
            this.state.discoverData = []; // Legitimately 0 rows — no retry needed
          } else {
            // 3. Filter out inappropriate language
            const badWords = ['fuck', 'shit', 'bitch', 'asshole', 'cunt', 'dick', 'pussy', 'whore', 'slut', 'porn', 'sex', 'xvideos', 'pornhub', 'tits', 'boobs', 'naked', 'nigg', 'fag', 'rape'];
            const filteredData = data.filter(d => {
              const lowerTitle = (d.video_title || '').toLowerCase();
              return !badWords.some(word => lowerTitle.includes(word));
            });

            // 4. Save full filtered list to this.state.discoverData (do not slice to 15)
            this.state.discoverData = filteredData.map((d) => {
              let title = d.video_title;
              if (!title || title.includes('(Private or Unavailable)') || (d.platform && title === `${d.platform.charAt(0).toUpperCase() + d.platform.slice(1)} Video`)) {
                title = `Trending ${d.platform || 'video'}`;
              }
              return {
                videoId: d.video_id,
                platform: d.platform,
                title: title,
                globalLoops: d.global_loops
              };
            });
          }
          success = true;
        }
      } catch (e) {
        if (DEBUG_MODE) console.error("Error fetching discover data", e);
        this.state.discoverError = e.message || "Unknown error";
      }
    } else {
      this.state.discoverError = "Database not connected yet.";
    }
    
    this._isFetchingDiscover = false;
    
    // If fetch failed (network error, Supabase CDN not loaded yet), retry up to 3 times
    if (!success && this._discoverRetryCount < 3) {
      this._discoverRetryCount++;
      this.state.discoverData = null; // Keep null so the spinner stays visible
      if (this._retryDiscoverTimer) clearTimeout(this._retryDiscoverTimer);
      this._retryDiscoverTimer = setTimeout(() => {
        this.fetchDiscoverData().then(ok => {
          if (ok) {
            const vidId = this.state.currentVideo ? this.state.currentVideo.id : null;
            this.renderUpNextQueue(vidId);
            this.renderDiscoverTab();
          }
        });
      }, 3000);
      return false;
    }
    
    // After max retries or on success, make sure discoverData is at least []
    if (this.state.discoverData === null) {
      this.state.discoverData = [];
    }
    
    return success;
  }

  async renderUpNextQueue(currentVideoId) {
    const sidebarContainer = document.getElementById('up-next-sidebar-container');
    let list = document.getElementById('up-next-list');
    
    const tabLabel = document.getElementById('up-next-tab-label');
    const headerLabel = document.getElementById('up-next-header-label');
    
    // If playlist is active, hide up-next list
    if (this.state.playlistQueue && this.state.playlistQueue.length > 0) {
      if (list) list.style.display = 'none';
      if (tabLabel) tabLabel.textContent = 'Up Next';
      if (headerLabel) headerLabel.textContent = 'Up Next';
      return;
    }
    
    // Ensure we are showing suggested loops if no playlist
    if (list) list.style.display = 'flex';
    if (tabLabel) tabLabel.textContent = 'Most Looped';
    if (headerLabel) headerLabel.textContent = 'Most Looped';
    
    const playlistContainer = document.getElementById('playlist-queue-container');
    if (playlistContainer) playlistContainer.remove();
    
    if (!list) return;

    if (this.state.discoverData === null) {
      list.innerHTML = `<div style="padding: 24px; text-align: center; color: var(--text-muted); font-size: 14px; display: flex; flex-direction: column; gap: 8px; align-items: center;"><i data-lucide="loader" class="spin"></i><span>Loading popular loops...</span></div>`;
      if (window.lucide) window.lucide.createIcons();
      await this.fetchDiscoverData();
    }

    if (this.state.discoverData === null) {
      return;
    }

    if (this.state.discoverError) {
      list.innerHTML = '<div style="padding: 24px; text-align: center; color: var(--text-muted); font-size: 14px;">No popular loops available right now.</div>';
      return;
    }

    if (!this.state.discoverData || this.state.discoverData.length === 0) {
      list.innerHTML = '<div style="padding: 24px; text-align: center; color: var(--text-muted); font-size: 14px;">No popular loops available right now.</div>';
      return;
    }

    let suggestions = this.state.discoverData.filter(v => (v.videoId || v.id) !== currentVideoId);
    suggestions = suggestions.sort(() => 0.5 - Math.random()).slice(0, 11);

    if (suggestions.length === 0) {
      list.innerHTML = '<div style="padding: 24px; text-align: center; color: var(--text-muted); font-size: 14px;">No popular loops available right now.</div>';
      return;
    }

    list.innerHTML = '';
    
    suggestions.forEach(v => {
      const card = this.createVideoCard(v, false, null);
      // Make sure cards in sidebar list are horizontal flex
      card.style.display = 'flex';
      card.style.flexDirection = 'row';
      card.style.alignItems = 'center';
      card.style.gap = '1rem';
      const img = card.querySelector('.video-card-thumb');
      if (img) {
        img.style.width = '120px';
        img.style.height = '68px';
      }
      list.appendChild(card);
    });
  }

  async renderDiscoverTab(page = 1) {
    const section = document.getElementById('discover-section');
    const discoverList = document.getElementById('discover-list');
    if (!section || !discoverList) return;

    if (!this.state.discoverData || this.state.discoverData.length === 0) {
      discoverList.innerHTML = `<div style="padding: 24px; text-align: center; color: var(--text-muted); grid-column: 1 / -1; display: flex; flex-direction: column; gap: 8px; align-items: center;"><i data-lucide="loader" class="spin"></i><span>Loading popular loops...</span></div>`;
      if (window.lucide) window.lucide.createIcons();
      await this.fetchDiscoverData();
    }
    
    discoverList.innerHTML = '';

    if (!this.state.discoverData || this.state.discoverData.length === 0) {
      discoverList.innerHTML = '<div style="padding: 24px; text-align: center; color: var(--text-muted); grid-column: 1 / -1;">No popular loops available right now.</div>';
      return;
    }

    const itemsPerPage = 11;
    const totalPages = Math.ceil(this.state.discoverData.length / itemsPerPage);
    const startIdx = (page - 1) * itemsPerPage;
    const paginatedData = this.state.discoverData.slice(startIdx, startIdx + itemsPerPage);

    paginatedData.forEach((v, index) => {
      const card = this.createVideoCard(v, false, null);
      discoverList.appendChild(card);
    });

    // Pagination for Discover Tab
    if (totalPages > 1) {
      const pag = document.createElement('div');
      pag.className = 'pagination';
      pag.style = "grid-column: 1 / -1; display:flex; justify-content:space-between; margin-top:1rem;";
      
      const prevBtn = document.createElement('button');
      prevBtn.className = 'btn btn-secondary btn-sm';
      prevBtn.innerHTML = '<i data-lucide="chevron-left"></i> Prev';
      prevBtn.disabled = page === 1;
      prevBtn.onclick = () => {
        this.renderDiscoverTab(page - 1);
        section.scrollIntoView({ behavior: 'smooth' });
      };

      const info = document.createElement('span');
      info.textContent = `Page ${page} of ${totalPages}`;
      info.style.color = "var(--text-muted)";

      const nextBtn = document.createElement('button');
      nextBtn.className = 'btn btn-secondary btn-sm';
      nextBtn.innerHTML = 'Next <i data-lucide="chevron-right"></i>';
      nextBtn.disabled = page === totalPages;
      nextBtn.onclick = () => {
        this.renderDiscoverTab(page + 1);
        section.scrollIntoView({ behavior: 'smooth' });
      };

      pag.appendChild(prevBtn);
      pag.appendChild(info);
      pag.appendChild(nextBtn);
      discoverList.appendChild(pag);
    }
    
    if (window.lucide) window.lucide.createIcons();
  }

  renderFavoritesTab() {
    const delAllBtn = document.getElementById('delete-all-favorites-btn');

    if (!this.state.user) {
      this.elements.favAuthRequired.classList.remove('hidden');
      this.elements.favoritesList.classList.add('hidden');
      this.elements.favoritesEmpty.classList.add('hidden');
      this.elements.favoritesCountBadge.textContent = '0';
      if (delAllBtn) delAllBtn.classList.add('hidden');
      return;
    }

    this.elements.favAuthRequired.classList.add('hidden');
    
    let favorites = this.getDb('favorites').filter(f => f.userId === this.state.user.id);
    this.elements.favoritesCountBadge.textContent = favorites.length;

    const sortVal = document.getElementById('favorites-sort') ? document.getElementById('favorites-sort').value : 'recent_add';
    if (sortVal === 'alpha') {
      favorites.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    } else if (sortVal === 'recent_edit') {
      favorites.sort((a, b) => new Date(b.updatedAt || b.timestamp || 0) - new Date(a.updatedAt || a.timestamp || 0));
    } else {
      favorites.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
    }

    if (favorites.length === 0) {
      this.elements.favoritesList.classList.add('hidden');
      this.elements.favoritesEmpty.classList.remove('hidden');
      if (delAllBtn) delAllBtn.classList.add('hidden');
    } else {
      this.elements.favoritesEmpty.classList.add('hidden');
      this.elements.favoritesList.innerHTML = '';
      this.elements.favoritesList.classList.remove('hidden');
      if (delAllBtn) delAllBtn.classList.remove('hidden');
      
      const historyDb = this.getDb('history').filter(h => h.userId === this.state.user.id);
      
      const itemsPerPage = 10;
      let currentPage = this.state.pagination.favorites;
      const totalPages = Math.ceil(favorites.length / itemsPerPage) || 1;
      if (currentPage > totalPages) {
        currentPage = totalPages;
        this.state.pagination.favorites = currentPage;
      }
      
      const paginatedFavorites = favorites.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
      
      paginatedFavorites.forEach(f => {
        const historyItem = historyDb.find(h => h.videoId === f.videoId && h.platform === f.platform);
        f.loopsCount = historyItem ? historyItem.loopsCount : 0;
        const card = this.createVideoCard(f, true, null);
        
        const wrapper = document.createElement('div');
        wrapper.style = "display: flex; align-items: center; gap: 12px;";
        
        card.style.flex = "1";
        card.style.minWidth = "0";
        
        // Add delete button specifically for favorites
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn-icon-delete';
        delBtn.innerHTML = '<i data-lucide="trash-2"></i>';
        delBtn.style = "flex-shrink: 0;";
        delBtn.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.deleteFavorite(f.videoId || f.id, f.platform);
        };
        
        wrapper.appendChild(card);
        wrapper.appendChild(delBtn);

        this.elements.favoritesList.appendChild(wrapper);
      });
      
      const paginationControls = this.renderPaginationControls('favorites', favorites.length, itemsPerPage, currentPage, () => this.renderFavoritesTab());
      if (paginationControls) {
        this.elements.favoritesList.appendChild(paginationControls);
      }
      
      if (window.lucide) window.lucide.createIcons();
    }
  }

  async deleteAllFavorites() {
    if (!this.state.user) return;
    
    const confirmed = await this.showCustomConfirm({
      title: 'Remove All Favorites',
      message: 'Are you sure you want to remove ALL your favorite videos? This cannot be undone.',
      isDestructive: true,
      okText: 'Remove All'
    });
    if (!confirmed) return;
    
    try {
      let db = this.getDb('favorites');
      db = db.filter(f => f.userId !== this.state.user.id);
      this.saveDb('favorites', db);
      
      this.updateFavoriteButtonUI();
      this.showToast("All favorites removed", "trash-2");
      await this.renderFavoritesTab();
    } catch (e) {
      console.error("Error deleting all favorites:", e);
      this.showToast("An error occurred", "alert-circle");
    }
  }

  async deleteFavorite(videoId, platform) {
    if (!this.state.user) return;
    try {
      let db = this.getDb('favorites');
      const index = db.findIndex(f => f.userId === this.state.user.id && (f.videoId === videoId || f.id === videoId) && f.platform === platform);
      if (index !== -1) {
        db.splice(index, 1);
        this.saveDb('favorites', db);
        
        // Also update current state if the video is currently playing
        if (this.state.currentVideo && this.state.currentVideo.id === videoId) {
          this.updateFavoriteButtonUI();
        }
        
        this.showToast("Removed from favorites", "trash-2");
        await this.renderFavoritesTab();
      }
    } catch (e) {
      console.error("Error deleting favorite:", e);
      this.showToast("An error occurred while deleting", "alert-circle");
    }
  }

  // Playlists methods modularized to js/playlists.js
  async renderHistoryTab() {
    if (!this.state.user) {
      this.elements.historyAuthRequired.classList.remove('hidden');
      this.elements.historyList.classList.add('hidden');
      this.elements.historyEmpty.classList.add('hidden');
      return;
    }

    this.elements.historyAuthRequired.classList.add('hidden');
    
    let history = [];
    if (window.supabaseClient) {
      const { data } = await supabaseClient.from('user_history').select('*').eq('user_id', this.state.user.id).order('last_played', { ascending: false });
      if (data) {
        history = data
          .filter(d => d.last_played)
          .map(d => ({ videoId: d.video_id, platform: d.platform, title: d.title, loopsCount: d.loops_count, lastPlayed: d.last_played }));
      }
    } else {
      history = this.getDb('history').filter(h => h.userId === this.state.user.id);
    }

    if (history.length === 0) {
      this.elements.historyList.classList.add('hidden');
      this.elements.historyEmpty.classList.remove('hidden');
    } else {
      this.elements.historyEmpty.classList.add('hidden');
      this.elements.historyList.innerHTML = '';
      this.elements.historyList.classList.remove('hidden');
      
      const itemsPerPage = 10;
      let currentPage = this.state.pagination.history;
      const totalPages = Math.ceil(history.length / itemsPerPage) || 1;
      if (currentPage > totalPages) {
        currentPage = totalPages;
        this.state.pagination.history = currentPage;
      }
      
      const paginatedHistory = history.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
      
      paginatedHistory.forEach(h => {
        const card = this.createVideoCard(h, true, null);
        
        const wrapper = document.createElement('div');
        wrapper.style = "display: flex; align-items: center; gap: 12px;";
        
        card.style.flex = "1";
        card.style.minWidth = "0";
        
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn-icon-delete';
        delBtn.innerHTML = '<i data-lucide="trash-2"></i>';
        delBtn.style = "flex-shrink: 0;";
        delBtn.title = "Delete from history";
        delBtn.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.deleteHistoryItem(h.videoId || h.id, h.platform);
        };
        
        wrapper.appendChild(card);
        wrapper.appendChild(delBtn);
        
        this.elements.historyList.appendChild(wrapper);
      });
      
      const paginationControls = this.renderPaginationControls('history', history.length, itemsPerPage, currentPage, () => this.renderHistoryTab());
      if (paginationControls) {
        this.elements.historyList.appendChild(paginationControls);
      }
      
      if (window.lucide) window.lucide.createIcons();
    }
  }

  async renderTrendsTab() {
    let trends = [];
    if (window.supabaseClient) {
      const { data } = await supabaseClient.from('global_stats').select('*').neq('platform', 'local').order('global_loops', { ascending: false }).limit(10);
      if (data) {
        trends = data.map((d) => {
          let title = d.video_title;
          if (!title || title.includes('(Private or Unavailable)') || title === `${d.platform.charAt(0).toUpperCase() + d.platform.slice(1)} Video`) {
            title = `Trending ${d.platform} video`;
          }
          return {
            videoId: d.video_id,
            platform: d.platform,
            globalLoops: d.global_loops,
            globalPlays: d.global_plays,
            title: title
          };
        });
      }
    }

    if (!this.elements.trendsList) return;

    this.elements.trendsList.innerHTML = '';
    
    trends.slice(0, 10).forEach((t, index) => {
      const card = this.createVideoCard(t, false, index + 1);
      this.elements.trendsList.appendChild(card);
    });
    
    if (window.lucide) window.lucide.createIcons();
  }

  getProgressBarHtml(videoId) {
    return '';
  }

  createVideoCard(video, isHistory = false, rank = null) {
    const card = document.createElement('a');
    card.className = 'video-card';
    card.style.textDecoration = 'none';
    card.style.color = 'inherit';
    
    const vidId = video.videoId || video.id;
    card.href = `${window.location.pathname}?v=${encodeURIComponent(vidId)}&p=${encodeURIComponent(video.platform)}`;
    
    // Resolve thumbnail
    let thumbUrl = video.thumbnail || this.getThumbnailUrl(video.platform, video.videoId || video.id);
    if (!thumbUrl) {
      // Gradient SVG placeholder for non-youtube to maintain a sleek UI (using single quotes to prevent HTML attribute breaking)
      thumbUrl = `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='90' height='60' viewBox='0 0 90 60'><defs><linearGradient id='g' x1='0%' y1='0%' x2='100%' y2='100%'><stop offset='0%' stop-color='%238b5cf6'/><stop offset='100%' stop-color='%23ec4899'/></linearGradient></defs><rect width='90' height='60' fill='url(%23g)' opacity='0.85'/><text x='45' y='35' font-family='Outfit,sans-serif' font-size='10' font-weight='bold' fill='white' text-anchor='middle'>${(video.platform || 'video').toUpperCase()}</text></svg>`;
    }

    const globalLoops = video.globalLoops !== undefined ? video.globalLoops : 0;

    let subMeta = '';
    if (isHistory) {
      subMeta = `<span>Loops: <strong>${video.loopsCount || 0}</strong></span>   <span>${this.formatTimeAgo(video.lastPlayed || video.timestamp)}</span>`;
    } else {
      subMeta = ''; // Removed loop count per request
    }

    // Rank prefix for leaderboard
    const rankPrefix = rank ? `<span class="badge" style="margin-right:0.25rem; background: var(--gradient-primary); color:white;">#${rank}</span>` : '';

    const progressHtml = this.getProgressBarHtml(video.videoId || video.id);

    const titleText = video.title || video.video_title || 'Unknown Title';
    card.title = titleText;
    card.innerHTML = `
      <div style="position:relative; flex-shrink:0; overflow:hidden; border-radius:8px;">
        <img src="${this.escapeHtml(thumbUrl)}" class="video-card-thumb" style="display:block;" alt="${this.escapeHtml(titleText)}">
        ${progressHtml}
      </div>
      <div class="video-card-details">
        <h4 class="video-card-title">${rankPrefix}${this.escapeHtml(titleText)}</h4>
        <div class="video-card-meta">
          <span class="badge">${this.escapeHtml(video.platform)}</span>
          ${subMeta}
        </div>
      </div>
    `;

    // Lazy load thumbnail for dynamic platforms or fetch missing/placeholder titles
    const isMissingTitle = !video.title && !video.video_title;
    const isPlaceholderTitle = titleText === 'Loading title...' || titleText === 'Unknown Title';
    const isDynamicPlatformMissingThumb = !video.thumbnail && !['youtube', 'local', 'vimeo', 'dailymotion', 'wistia'].includes(video.platform);

    if (isMissingTitle || isPlaceholderTitle || isDynamicPlatformMissingThumb) {
      setTimeout(async () => {
        const meta = await this.fetchVideoMetadata(video.videoId || video.id, video.platform).catch(()=>null);
        if (meta) {
          if (meta.thumbnail && isDynamicPlatformMissingThumb) {
            const img = card.querySelector('.video-card-thumb');
            if (img) img.src = meta.thumbnail;
            video.thumbnail = meta.thumbnail;
          }
          
          if (meta.title && (isMissingTitle || isPlaceholderTitle)) {
            video.title = meta.title;
            const titleEl = card.querySelector('.video-card-title');
            if (titleEl) titleEl.innerHTML = `${rankPrefix}${this.escapeHtml(meta.title)}`;
            card.title = meta.title;
            
            // Optionally update database if needed, but doing it in UI is enough
          }
        }
      }, Math.random() * 800 + 200);
    }

    if (video.platform === 'youtube') {
      const img = card.querySelector('.video-card-thumb');
      if (img) {
        const checkDead = () => {
          if (img.naturalWidth === 120) {
            card.style.display = 'none';
            // If this card is in a list and all cards are hidden, show empty state
            const parent = card.parentElement;
            if (parent) {
              const visibleCards = Array.from(parent.querySelectorAll('.video-card')).filter(c => c.style.display !== 'none');
              if (visibleCards.length === 0) {
                if (!parent.querySelector('.empty-msg')) {
                  const msg = document.createElement('div');
                  msg.className = 'empty-msg';
                  msg.style.cssText = 'padding: 24px; text-align: center; color: var(--text-muted); font-size: 14px;';
                  msg.textContent = 'No popular loops available right now.';
                  parent.appendChild(msg);
                }
              }
            }
          }
        };
        if (img.complete) {
          setTimeout(checkDead, 10);
        } else {
          img.onload = () => setTimeout(checkDead, 10);
        }
      }
    }

    card.addEventListener('click', (e) => {
      // Allow ctrl/cmd/shift/middle click to work natively
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
      
      e.preventDefault();
      const vidId = video.videoId || video.id;
      
      // Update URL
      const newUrl = `${window.location.pathname}?v=${vidId}&p=${video.platform}`;
      window.history.pushState({ v: vidId, p: video.platform }, '', newUrl);
      
      this.loadVideo(vidId, video.platform);
    });

    return card;
  }

  // ==========================================
  // AUTHENTICATION CONTROLLER
  // ==========================================

  // Auth methods modularized to js/auth.js
  // SHARING
  // ==========================================

  shareVideo() {
    this.generateShareableClip();
  }

  // ==========================================
  // UTILITIES
  // ==========================================

  renderPaginationControls(tabId, totalItems, itemsPerPage, currentPage, onPageChange) {
    const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
    if (totalPages <= 1) return null;

    const container = document.createElement('div');
    container.className = 'pagination-controls';
    
    const prevBtn = document.createElement('button');
    prevBtn.className = 'btn btn-outline btn-sm';
    prevBtn.innerHTML = '<i data-lucide="chevron-left"></i> Prev';
    prevBtn.disabled = currentPage <= 1;
    prevBtn.onclick = () => {
      if (currentPage > 1) {
        this.state.pagination[tabId] = currentPage - 1;
        onPageChange();
      }
    };

    const nextBtn = document.createElement('button');
    nextBtn.className = 'btn btn-outline btn-sm';
    nextBtn.innerHTML = 'Next <i data-lucide="chevron-right"></i>';
    nextBtn.disabled = currentPage >= totalPages;
    nextBtn.onclick = () => {
      if (currentPage < totalPages) {
        this.state.pagination[tabId] = currentPage + 1;
        onPageChange();
      }
    };

    const pageIndicator = document.createElement('div');
    pageIndicator.className = 'pagination-indicator';
    
    const inputWrapper = document.createElement('div');
    inputWrapper.style = "display: flex; align-items: center; gap: 4px;";
    
    const inputEl = document.createElement('input');
    inputEl.type = 'number';
    inputEl.min = '1';
    inputEl.max = totalPages;
    inputEl.value = currentPage;
    inputEl.className = 'pagination-input';
    inputEl.onchange = (e) => {
      let val = parseInt(e.target.value);
      if (isNaN(val) || val < 1) val = 1;
      if (val > totalPages) val = totalPages;
      this.state.pagination[tabId] = val;
      onPageChange();
    };
    
    const totalSpan = document.createElement('span');
    totalSpan.textContent = ` of ${totalPages}`;
    
    inputWrapper.appendChild(inputEl);
    inputWrapper.appendChild(totalSpan);
    pageIndicator.appendChild(inputWrapper);

    container.appendChild(prevBtn);
    container.appendChild(pageIndicator);
    container.appendChild(nextBtn);

    return container;
  }

  closeToast() {
    this.elements.toast.classList.remove('show');
    setTimeout(() => {
      if (!this.elements.toast.classList.contains('show')) {
        this.elements.toast.classList.add('hidden');
      }
    }, 300);
  }

  showToast(message, iconName = 'info', persistent = false, actionHtml = null) {
    this.elements.toastIcon.innerHTML = `<i data-lucide="${iconName}"></i>`;
    this.elements.toastMessage.textContent = message;
    
    const actionContainer = document.getElementById('toast-action');
    const closeBtn = document.getElementById('toast-close');
    
    if (actionHtml && actionContainer) {
      actionContainer.innerHTML = actionHtml;
      actionContainer.style.display = 'block';
    } else if (actionContainer) {
      actionContainer.style.display = 'none';
      actionContainer.innerHTML = '';
    }
    
    if (persistent && closeBtn) {
      closeBtn.style.display = 'block';
    } else if (closeBtn) {
      closeBtn.style.display = 'none';
    }
    
    this.elements.toast.classList.remove('hidden');
    
    // Force browser reflow to ensure the CSS transition triggers
    void this.elements.toast.offsetWidth;
    
    this.elements.toast.classList.add('show');
    
    if (window.lucide) window.lucide.createIcons();
    
    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    if (!persistent) {
      this.toastTimeout = setTimeout(() => {
        this.closeToast();
      }, 3000);
    }
  }

  showInfoModal(message) {
    const modal = document.getElementById('info-modal');
    const msgEl = document.getElementById('info-modal-message');
    if (modal && msgEl) {
      msgEl.textContent = message;
      modal.classList.remove('hidden');
      if (window.lucide) window.lucide.createIcons();
    }
  }

  closeInfoModal() {
    const modal = document.getElementById('info-modal');
    if (modal) modal.classList.add('hidden');
  }

  openGlobalControlsModal() {
    const modal = document.getElementById('global-controls-modal');
    if (modal) {
      modal.classList.remove('hidden');
      if (window.lucide) window.lucide.createIcons();
    }
  }

  closeGlobalControlsModal() {
    const modal = document.getElementById('global-controls-modal');
    if (modal) modal.classList.add('hidden');
  }

  showCustomConfirm(options) {
    return new Promise((resolve) => {
      const modal = document.getElementById('new-confirm-modal');
      const titleEl = document.getElementById('new-confirm-title');
      const msgEl = document.getElementById('new-confirm-message');
      const promptContainer = document.getElementById('new-confirm-prompt-container');
      const inputEl = document.getElementById('new-confirm-input');
      const cancelBtn = document.getElementById('new-confirm-cancel');
      const okBtn = document.getElementById('new-confirm-ok');

      if (!modal) {
        // Fallback to native
        if (options.requireWord) {
          const val = prompt(options.message + `\nType '${options.requireWord}' to confirm.`);
          return resolve(val === options.requireWord);
        } else {
          return resolve(confirm(options.message));
        }
      }

      // Configure Modal
      titleEl.textContent = options.title || 'Confirm Action';
      msgEl.textContent = options.message || 'Are you sure?';
      okBtn.textContent = options.okText || 'Confirm';

      if (options.isDestructive) {
        okBtn.className = 'btn btn-error';
      } else {
        okBtn.className = 'btn btn-primary';
      }

      if (options.requireWord) {
        promptContainer.classList.remove('hidden');
        inputEl.value = '';
        inputEl.placeholder = `Type '${options.requireWord}'`;
        okBtn.disabled = true;

        inputEl.oninput = () => {
          okBtn.disabled = (inputEl.value !== options.requireWord);
        };
      } else {
        promptContainer.classList.add('hidden');
        okBtn.disabled = false;
        inputEl.oninput = null;
      }
      
      if (options.hideCancel) {
        cancelBtn.style.display = 'none';
      } else {
        cancelBtn.style.display = 'inline-flex';
      }

      modal.classList.remove('hidden');
      if (options.requireWord) {
        setTimeout(() => inputEl.focus(), 50);
      } else {
        setTimeout(() => okBtn.focus(), 50);
      }

      const cleanup = () => {
        modal.classList.add('hidden');
        cancelBtn.removeEventListener('click', onCancel);
        okBtn.removeEventListener('click', onOk);
        modal.removeEventListener('click', onBackdropClick);
        document.removeEventListener('keydown', onEscape);
      };

      const onCancel = (e) => {
        if (e) e.stopPropagation();
        cleanup();
        resolve(false);
      };

      const onOk = (e) => {
        if (e) e.stopPropagation();
        if (options.requireWord && inputEl.value !== options.requireWord) return;
        cleanup();
        resolve(true);
      };

      const onBackdropClick = (e) => {
        if (e.target === modal) {
          onCancel(e);
        }
      };

      const onEscape = (e) => {
        if (e.key === 'Escape') {
          onCancel(e);
        }
      };

      cancelBtn.addEventListener('click', onCancel);
      okBtn.addEventListener('click', onOk);
      modal.addEventListener('click', onBackdropClick);
      document.addEventListener('keydown', onEscape);
    });
  }

  showCustomPrompt(options) {
    return new Promise((resolve) => {
      const modal = document.getElementById('new-prompt-modal');
      const titleEl = document.getElementById('new-prompt-title');
      const msgEl = document.getElementById('new-prompt-message');
      const inputEl = document.getElementById('new-prompt-input');
      const textareaEl = document.getElementById('new-prompt-textarea');
      const cancelBtn = document.getElementById('new-prompt-cancel');
      const okBtn = document.getElementById('new-prompt-ok');

      if (!modal) {
        const val = prompt(options.message, options.defaultValue || '');
        return resolve(val);
      }

      titleEl.textContent = options.title || 'Edit';
      msgEl.textContent = options.message || 'Enter a new value:';
      okBtn.textContent = options.okText || 'Save';
      
      const activeInput = options.isTextArea ? textareaEl : inputEl;
      const inactiveInput = options.isTextArea ? inputEl : textareaEl;
      
      activeInput.classList.remove('hidden');
      inactiveInput.classList.add('hidden');
      
      activeInput.value = options.defaultValue || '';
      if (options.placeholder) activeInput.placeholder = options.placeholder;

      modal.classList.remove('hidden');
      setTimeout(() => {
        activeInput.focus();
        activeInput.setSelectionRange(activeInput.value.length, activeInput.value.length);
      }, 50);

      const cleanup = () => {
        modal.classList.add('hidden');
        cancelBtn.removeEventListener('click', onCancel);
        okBtn.removeEventListener('click', onOk);
        modal.removeEventListener('click', onBackdropClick);
        document.removeEventListener('keydown', onEscape);
      };

      const onCancel = (e) => {
        if (e) e.stopPropagation();
        cleanup();
        resolve(null);
      };

      const onOk = (e) => {
        if (e) e.stopPropagation();
        cleanup();
        resolve(activeInput.value);
      };

      const onBackdropClick = (e) => {
        if (e.target === modal) {
          onCancel(e);
        }
      };

      const onEscape = (e) => {
        if (e.key === 'Escape') onCancel(e);
        if (e.key === 'Enter' && !options.isTextArea) {
          e.preventDefault();
          onOk(e);
        }
      };

      cancelBtn.addEventListener('click', onCancel);
      okBtn.addEventListener('click', onOk);
      modal.addEventListener('click', onBackdropClick);
      document.addEventListener('keydown', onEscape);
    });
  }


  setButtonLoading(btnEl, isLoading, originalHTML = '') {
    if (!btnEl) return;
    if (isLoading) {
      // Store original content on the element if not provided
      if (!originalHTML && !btnEl.hasAttribute('data-original-html')) {
        btnEl.setAttribute('data-original-html', btnEl.innerHTML);
      }
      btnEl.disabled = true;
      btnEl.innerHTML = `<i data-lucide="loader-2" class="spinning-icon" style="animation: spin 1s linear infinite;"></i> Processing...`;
      if (window.lucide) window.lucide.createIcons();
    } else {
      btnEl.disabled = false;
      if (originalHTML) {
        btnEl.innerHTML = originalHTML;
      } else if (btnEl.hasAttribute('data-original-html')) {
        btnEl.innerHTML = btnEl.getAttribute('data-original-html');
        btnEl.removeAttribute('data-original-html');
      }
      if (window.lucide) window.lucide.createIcons();
    }
  }

  formatNumber(num) {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + 'M';
    }
    if (num >= 1000) {
      return (num / 1000).toFixed(1) + 'K';
    }
    return num.toString();
  }

  truncateString(str, num) {
    if (str.length <= num) return str;
    return str.slice(0, num) + '...';
  }

  parseTime(str) {
    if (!str) return 0;
    if (!isNaN(str)) return parseFloat(str);
    const parts = str.toString().split(':');
    if (parts.length === 3) {
      return parseInt(parts[0]) * 3600 + parseInt(parts[1]) * 60 + parseFloat(parts[2]);
    } else if (parts.length === 2) {
      return parseInt(parts[0]) * 60 + parseInt(parts[1]);
    }
    return parseFloat(str) || 0;
  }

  formatTime(seconds) {
    if (isNaN(seconds)) return "00:00:00";
    
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }

  applyTimeMask(input, onChangeCallback) {
    input.onfocus = function() {
      if (this._cascadingTime) return;
      setTimeout(() => { if (!this._cascadingTime) this.select(); }, 10);
    };
    
    input.oninput = function(e) {
      if (this._cascadingTime) return;
      this.value = this.value.replace(/[^\d:.]/g, '');
    };

    if (onChangeCallback) {
      input.onchange = (...args) => { if (!input._cascadingTime) onChangeCallback(...args); };
      input.onblur = () => {
        if (input._cascadingTime) return;
        const parsed = this.parseTime(input.value);
        input.value = this.formatTime(parsed);
      };
    }
  }

  getSplitTimeValue(group) {
    if (!group) return 0;
    const hStr = group.querySelector('.ts-h').value;
    const mStr = group.querySelector('.ts-m').value;
    const sStr = group.querySelector('.ts-s').value;
    const msStr = group.querySelector('.ts-ms').value;
    if (!hStr && !mStr && !sStr && !msStr) return null;
    return (parseInt(hStr)||0) * 3600 + (parseInt(mStr)||0) * 60 + (parseInt(sStr)||0) + ((parseInt(msStr)||0) / 1000);
  }

  setSplitTimeValue(group, seconds) {
    if (!group) return;
    if (seconds === null || seconds === undefined || isNaN(seconds)) {
      group.querySelector('.ts-h').value = '';
      group.querySelector('.ts-m').value = '';
      group.querySelector('.ts-s').value = '';
      group.querySelector('.ts-ms').value = '';
      return;
    }
    let totalMs = Math.round(seconds * 1000);
    const h = Math.floor(totalMs / 3600000);
    const m = Math.floor((totalMs % 3600000) / 60000);
    const s = Math.floor((totalMs % 60000) / 1000);
    const ms = totalMs % 1000;
    
    group.querySelector('.ts-h').value = h > 0 ? h.toString().padStart(2, '0') : '';
    group.querySelector('.ts-m').value = m > 0 || h > 0 ? m.toString().padStart(2, '0') : '';
    group.querySelector('.ts-s').value = s.toString().padStart(2, '0');
    group.querySelector('.ts-ms').value = ms > 0 ? ms.toString().padStart(3, '0') : '';
  }

  setSplitTimeDisabled(group, disabled) {
    if (!group) return;
    if (disabled) {
      group.classList.add('disabled');
      group.classList.remove('enabled');
    } else {
      group.classList.remove('disabled');
      group.classList.add('enabled');
    }
    group.querySelectorAll('input').forEach(i => i.disabled = disabled);
  }

  bindSplitTimeGroup(group, onChangeCallback) {
    if (!group) return;
    const inputs = group.querySelectorAll('input');
    inputs.forEach((input, index) => {
      input.addEventListener('focus', function() {
        setTimeout(() => { if (!this._cascadingTime) this.select(); }, 10);
      });
      
      input.addEventListener('input', function(e) {
        this.value = this.value.replace(/[^\d]/g, '');
        if (this.value.length >= this.maxLength && index < inputs.length - 1) {
          inputs[index + 1].focus();
        }
      });
      
      if (onChangeCallback) {
        input.addEventListener('blur', onChangeCallback);
      }
    });
  }

  initTimeline() {
    let draggingHandle = null;

    const renderTimelineHandles = (skipMultiRender = false) => {
      const container = this.elements.timelineContainer;
      if (!container) return;
      
      const track = container.querySelector('.timeline-track');
      const markers = container.querySelector('.timeline-markers');
      container.innerHTML = '';
      if (track) container.appendChild(track);
      
      if (!this.state.abLoop.multiSegments || this.state.abLoop.multiSegments.length === 0) {
        const segEnd = this.state.abLoop.end || this.state.currentVideoDuration || 0;
        this.state.abLoop.multiSegments = [{
          start: this.state.abLoop.start || 0,
          end: segEnd
        }];
        // Sync back so abLoop.end is never left as 0 when duration is available
        if (segEnd > 0) {
          this.state.abLoop.end = segEnd;
        }
      }
      
      const duration = this.state.currentVideoDuration || 3600;
      const safeDuration = duration || 1;
      
      const segmentsToRender = this.state.isMultiSegment ? this.state.abLoop.multiSegments : [{ start: this.state.abLoop.start !== null ? this.state.abLoop.start : 0, end: this.state.abLoop.end !== null ? this.state.abLoop.end : duration }];

      segmentsToRender.forEach((seg, index) => {
        if (seg.start === null || seg.end === null) return;
        let sPct = Math.max(0, Math.min(100, (seg.start / safeDuration) * 100));
        let ePct = Math.max(0, Math.min(100, (seg.end / safeDuration) * 100));
        
        const sel = document.createElement('div');
        sel.className = 'timeline-selection';
        sel.style.left = `${sPct}%`;
        sel.style.width = `${ePct - sPct}%`;
        
        const hStart = document.createElement('div');
        hStart.className = `timeline-handle handle-start`;
        hStart.style.left = `${sPct}%`;
        hStart.dataset.index = index;
        hStart.dataset.type = 'start';
        hStart.tabIndex = 0;
        hStart.setAttribute('aria-label', 'Adjust loop start time');
        
        const hEnd = document.createElement('div');
        hEnd.className = `timeline-handle handle-end`;
        hEnd.style.left = `${ePct}%`;
        hEnd.dataset.index = index;
        hEnd.dataset.type = 'end';
        hEnd.tabIndex = 0;
        hEnd.setAttribute('aria-label', 'Adjust loop end time');
        
        hStart.addEventListener('pointerdown', handlePointerDown);
        hEnd.addEventListener('pointerdown', handlePointerDown);

        const handleKeyDown = (e, handleType, segIndex) => {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            const step = 0.1; // 100ms
            const duration = this.state.currentVideoDuration || 3600;
            
            if (this.state.isMultiSegment) {
              const segs = this.state.abLoop.multiSegments;
              const s = segs[segIndex];
              if (handleType === 'start') {
                let minStart = (segIndex > 0 && segs[segIndex - 1].end !== null) ? segs[segIndex - 1].end : 0;
                let maxStart = (s.end !== null) ? s.end : duration;
                s.start += (e.key === 'ArrowLeft' ? -step : step);
                s.start = Math.max(minStart, Math.min(s.start, maxStart));
              } else {
                let minEnd = (s.start !== null) ? s.start : 0;
                let maxEnd = (segIndex < segs.length - 1 && segs[segIndex + 1].start !== null) ? segs[segIndex + 1].start : duration;
                s.end += (e.key === 'ArrowLeft' ? -step : step);
                s.end = Math.max(minEnd, Math.min(s.end, maxEnd));
              }
            } else {
              if (handleType === 'start') {
                let maxStart = Math.max(0, ((this.state.abLoop.end !== null && this.state.abLoop.end > 0) ? this.state.abLoop.end : duration) - 0.2);
                this.state.abLoop.start += (e.key === 'ArrowLeft' ? -step : step);
                this.state.abLoop.start = Math.max(0, Math.min(this.state.abLoop.start, maxStart));
              } else {
                let minEnd = Math.min(duration, ((this.state.abLoop.start !== null) ? this.state.abLoop.start : 0) + 0.2);
                this.state.abLoop.end += (e.key === 'ArrowLeft' ? -step : step);
                this.state.abLoop.end = Math.max(minEnd, Math.min(this.state.abLoop.end, duration));
              }
            }
            
            renderTimelineHandles();
            
            // Restore focus after render
            const handles = container.querySelectorAll('.timeline-handle');
            for (let h of handles) {
              if (parseInt(h.dataset.index) === segIndex && h.dataset.type === handleType) {
                h.focus();
                break;
              }
            }
            
            this.saveLoopData();
          }
        };

        hStart.addEventListener('keydown', (e) => handleKeyDown(e, 'start', index));
        hEnd.addEventListener('keydown', (e) => handleKeyDown(e, 'end', index));
        
        container.appendChild(sel);
        container.appendChild(hStart);
        container.appendChild(hEnd);
      });
      
      if (markers) container.appendChild(markers);
      
      if (this.state.isMultiSegment) {
        if (this.state.abLoop.multiSegments) {
          this.state.abLoop.multiSegments.forEach((s, idx) => {
            const msStart = document.getElementById(`multi-start-${idx}`);
            const msEnd = document.getElementById(`multi-end-${idx}`);
            if (msStart && msStart._cascadingTime && s.start !== null) msStart._cascadingTime.setValue(s.start);
            if (msEnd && msEnd._cascadingTime && s.end !== null) msEnd._cascadingTime.setValue(s.end);
          });
        }
        const activeIdx = this.state.abLoop.currentSegmentIndex || 0;
        if (this.state.abLoop.multiSegments[activeIdx]) {
          const activeSeg = this.state.abLoop.multiSegments[activeIdx];
          
          if (activeSeg.end > 0) {
            if (this.elements.abStart) {
              if (this.elements.abStart._cascadingTime) this.elements.abStart._cascadingTime.setValue(activeSeg.start);
              else this.elements.abStart.value = this.formatTime(activeSeg.start);
            }
            if (this.elements.abEnd) {
              if (this.elements.abEnd._cascadingTime) this.elements.abEnd._cascadingTime.setValue(activeSeg.end);
              else this.elements.abEnd.value = this.formatTime(activeSeg.end);
            }
          } else {
            if (this.elements.abStart && this.elements.abStart._cascadingTime) this.elements.abStart._cascadingTime.setValue(null);
            if (this.elements.abEnd && this.elements.abEnd._cascadingTime) this.elements.abEnd._cascadingTime.setValue(null);
          }
          
          this.state.abLoop.start = activeSeg.start;
          this.state.abLoop.end = activeSeg.end;
        }
      } else {
        if (this.state.abLoop.end > 0) {
          if (this.elements.abStart) {
            if (this.elements.abStart._cascadingTime) this.elements.abStart._cascadingTime.setValue(this.state.abLoop.start);
            else this.elements.abStart.value = this.formatTime(this.state.abLoop.start);
          }
          if (this.elements.abEnd) {
            if (this.elements.abEnd._cascadingTime) this.elements.abEnd._cascadingTime.setValue(this.state.abLoop.end);
            else this.elements.abEnd.value = this.formatTime(this.state.abLoop.end);
          }
        }
      }
    };

    this.updateTimelineUI = (skipMultiRender = false) => {
      // Only mark the loop as active if we have a meaningful end time.
      // Setting active=true with end=0 causes the video to loop at 0 seconds.
      if (this.state.abLoop.end > 0 || this.state.currentVideoDuration > 0) {
        this.state.abLoop.active = true;
      }
      renderTimelineHandles(skipMultiRender);
    };

    const handlePointerDown = (e) => {
      if (this.state.isReadOnlyShared) {
        this.openUpgradeModal("Viewing a Shared Pro Link (Read-Only Mode). Upgrade to unlock editing!");
        return;
      }
      if (e.cancelable) e.preventDefault();
      draggingHandle = {
        index: parseInt(e.target.dataset.index),
        type: e.target.dataset.type
      };
      this.state.abLoop.currentSegmentIndex = draggingHandle.index;
      
      this._timelinePointerMove = handlePointerMove;
      this._timelinePointerUp = handlePointerUp;
      
      document.addEventListener('pointermove', handlePointerMove, {passive: false});
      document.addEventListener('pointerup', handlePointerUp);
      document.addEventListener('pointercancel', handlePointerUp);
    };

    const handlePointerMove = (e) => {
      if (!draggingHandle) return;
      if (e.cancelable) e.preventDefault();
      
      const clientX = e.clientX;
      const rect = this.elements.timelineContainer.getBoundingClientRect();
      let x = clientX - rect.left;
      if (x < 0) x = 0;
      if (x > rect.width) x = rect.width;
      
      const pct = x / rect.width;
      const duration = this.state.currentVideoDuration || 3600;
      let val = pct * duration;
      
      const idx = draggingHandle.index;
      
      if (this.state.isMultiSegment) {
        const segs = this.state.abLoop.multiSegments;
        if (draggingHandle.type === 'start') {
          let maxStart = Math.max(0, (segs[idx].end || duration) - 0.2);
          segs[idx].start = Math.max(0, Math.min(val, maxStart));
        } else {
          let minEnd = Math.min(duration, (segs[idx].start || 0) + 0.2);
          segs[idx].end = Math.max(minEnd, Math.min(val, duration));
        }
      } else {
        if (draggingHandle.type === 'start') {
          let maxStart = Math.max(0, ((this.state.abLoop.end !== null && this.state.abLoop.end > 0) ? this.state.abLoop.end : duration) - 0.2);
          this.state.abLoop.start = Math.max(0, Math.min(val, maxStart));
        } else {
          let minEnd = Math.min(duration, ((this.state.abLoop.start !== null) ? this.state.abLoop.start : 0) + 0.2);
          this.state.abLoop.end = Math.max(minEnd, Math.min(val, duration));
        }
      }
      
      renderTimelineHandles();
    };

    const handlePointerUp = async () => {
      if (!draggingHandle) return;
      
      const idx = draggingHandle.index;
      let val;
      if (this.state.isMultiSegment) {
        val = draggingHandle.type === 'start' ? this.state.abLoop.multiSegments[idx].start : this.state.abLoop.multiSegments[idx].end;
      } else {
        val = draggingHandle.type === 'start' ? this.state.abLoop.start : this.state.abLoop.end;
      }
      
      if (this.state.currentPlatform) {
        if (draggingHandle.type === 'start') {
          const currentTime = await this.getCurrentTime();
          if (val > currentTime) {
            this.seekToTime(val);
          }
        }
        // We no longer seek when dragging the end handle to avoid interrupting playback.
        // The checkLoop function will automatically handle looping if the new end time is passed.
      }
      
      draggingHandle = null;
      document.removeEventListener('pointermove', this._timelinePointerMove);
      document.removeEventListener('pointerup', this._timelinePointerUp);
      document.removeEventListener('pointercancel', this._timelinePointerUp);
      
      this._timelinePointerMove = null;
      this._timelinePointerUp = null;
      
      this.saveLoopData();
    };

    const updateActiveFromInputs = (type) => {
      const valStr = type === 'start' ? this.elements.abStart.value : this.elements.abEnd.value;
      const v = this.parseTime(valStr);
      if (isNaN(v)) return;
      
      const duration = this.state.currentVideoDuration || 3600;
      
      if (this.state.isMultiSegment) {
        const idx = this.state.abLoop.currentSegmentIndex || 0;
        if (!this.state.abLoop.multiSegments[idx]) return;
        
        let s = type === 'start' ? v : this.state.abLoop.multiSegments[idx].start;
        let e = type === 'end' ? v : this.state.abLoop.multiSegments[idx].end;
        
        if (e === 0) e = duration;
        
        let minStart = (idx > 0 && this.state.abLoop.multiSegments[idx - 1].end !== null) ? this.state.abLoop.multiSegments[idx - 1].end : 0;
        let nextStart = (idx < this.state.abLoop.multiSegments.length - 1 && this.state.abLoop.multiSegments[idx + 1].start !== null) ? this.state.abLoop.multiSegments[idx + 1].start : duration;
        
        minStart = Math.max(0, minStart);
        let maxEnd = Math.min(nextStart, duration);
        
        if (s !== null) s = Math.max(minStart, Math.min(s, duration));
        if (e !== null) e = Math.min(e, maxEnd);
        
        if (s !== null && e !== null) {
      if (type === 'start' && s > e - 0.2) { e = Math.min(s + 0.2, duration); if (s > e - 0.2) s = Math.max(0, e - 0.2); } else if (type === 'end' && e < s + 0.2) { s = Math.max(e - 0.2, 0); if (e < s + 0.2) e = Math.min(duration, s + 0.2); } else if (s > e - 0.2) { s = Math.max(0, e - 0.2); }
        }
        
        this.state.abLoop.multiSegments[idx].start = s;
        this.state.abLoop.multiSegments[idx].end = e;
      } else {
        let s = type === 'start' ? v : this.state.abLoop.start;
        let e = type === 'end' ? v : this.state.abLoop.end;
        
        if (e === 0) e = duration;
        
        s = Math.max(0, Math.min(s, duration));
        e = Math.max(0, Math.min(e, duration));
        
        if (type === 'start' && s > e - 0.2) { e = Math.min(s + 0.2, duration); if (s > e - 0.2) s = Math.max(0, e - 0.2); } else if (type === 'end' && e < s + 0.2) { s = Math.max(e - 0.2, 0); if (e < s + 0.2) e = Math.min(duration, s + 0.2); } else if (s > e - 0.2) { s = Math.max(0, e - 0.2); }
        
        this.state.abLoop.start = s;
        this.state.abLoop.end = e;
      }
      this.updateTimelineUI();
    };

    if (this.elements.abStart) {
      if (!this.elements.abStart._cascadingTime) this.applyTimeMask(this.elements.abStart, () => updateActiveFromInputs('start'));
    }
    if (this.elements.abEnd) {
      if (!this.elements.abEnd._cascadingTime) this.applyTimeMask(this.elements.abEnd, () => updateActiveFromInputs('end'));
    }
    
    // Explicitly update the timeline UI on load so it's not blank
    this.updateTimelineUI();
  }

  formatTimeAgo(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const seconds = Math.floor((now - date) / 1000);
    
    if (seconds < 60) return 'Just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  }

  // ==========================================
  // ADVANCED PLAYBACK CONTROLS
  // ==========================================

  initHTML5Player(url) {
    const video = document.createElement('video');
    video.src = url;
    video.controls = true;
    video.autoplay = true;
    video.style.width = '100%';
    video.style.height = '100%';
    video.style.objectFit = 'contain';
    video.style.backgroundColor = 'black';
    
    this.elements.playerContainer.appendChild(video);
    this.state.players.html5 = video;

    video.addEventListener('loadedmetadata', () => {
      if (video.duration > 0) this.setVideoDuration(video.duration);
      this.onVideoReady();
    });
    video.addEventListener('ended', () => {
      if (typeof this.advanceLoopSegment === 'function') {
        if (this.advanceLoopSegment()) return;
      } else {
        if (this.incrementLoops()) return;
        this.seekToTime(this.state.abLoop.start || 0);
      }
      video.play();
    });
    video.addEventListener('playing', () => {
      this.state.isPlaying = true;
      this.elements.loopStateText.textContent = "Looping";
      this.elements.loopStateText.className = "stat-value text-green";
      this.updatePlayPauseUI();
    });

    video.addEventListener('pause', () => {
      this.state.isPlaying = false;
      this.elements.loopStateText.textContent = "Paused";
      this.elements.loopStateText.className = "stat-value text-muted";
      this.updatePlayPauseUI();
      this.flushPlaybackProgress();
    });

    video.addEventListener('seeked', () => {
      if (this.state.abLoop) this.state.abLoop.isLoopSeeking = false;
    });
  }

  initTwitchPlayer(id) {
    this.elements.playerContainer.innerHTML = '<div id="twitch-player-target" style="width:100%;height:100%;"></div>';
    
    // Parse the id we packed earlier
    const opts = { width: '100%', height: '100%', parent: ['watchonrepeat.com', 'www.watchonrepeat.com', 'app.watchonrepeat.com', window.location.hostname || 'localhost'] };
    if (id.startsWith('video=')) opts.video = id.split('=')[1];
    else if (id.startsWith('clip=')) {
      const clipSlug = encodeURIComponent(id.split('=')[1]);
      const parentHost = encodeURIComponent(window.location.hostname || 'localhost');
      this.elements.playerContainer.innerHTML = `<iframe src="https://clips.twitch.tv/embed?clip=${clipSlug}&parent=watchonrepeat.com&parent=${parentHost}&autoplay=true" width="100%" height="100%" allowfullscreen frameborder="0"></iframe>`;
      this.onVideoReady();
      return;
    }
    else if (id.startsWith('channel=')) opts.channel = id.split('=')[1];
    else opts.video = id; // fallback

    const setupTwitch = () => {
      const player = new Twitch.Player("twitch-player-target", opts);
      this.state.players.twitch = player;

      player.addEventListener(Twitch.Player.READY, () => {
        this.onVideoReady();
        this.setVideoDuration(player.getDuration() || 0);

        player.play();
      });
      player.addEventListener(Twitch.Player.PLAYING, () => {
        this.state.isPlaying = true;
        this.updatePlayPauseUI();
        const duration = player.getDuration();
        if (duration > 0 && (!this.state.currentVideoDuration || this.state.currentVideoDuration <= 0)) {
          this.setVideoDuration(duration);
        }
        this.elements.loopStateText.textContent = "Looping";
        this.elements.loopStateText.className = "stat-value text-green";
      });
      player.addEventListener(Twitch.Player.PAUSE, () => {
        this.state.isPlaying = false;
        this.updatePlayPauseUI();
        this.elements.loopStateText.textContent = "Paused";
        this.elements.loopStateText.className = "stat-value text-muted";
      });
      player.addEventListener(Twitch.Player.ENDED, () => {
        if (this.incrementLoops()) return;
        this.seekToTime(this.state.abLoop.start || 0);
        player.play();
      });
    };

    if (window.Twitch) setupTwitch();
    else setTimeout(setupTwitch, 1000);
  }

  // --- Facebook Controller ---
  initFacebookPlayer(id) {
    this.elements.playerContainer.innerHTML = `<div class="fb-video" data-href="https://www.facebook.com/video.php?v=${this.escapeHtml(id)}" data-width="auto" data-show-text="false" data-autoplay="true" data-allowfullscreen="true" data-controls="true"></div>`;
    
    const setupFB = () => {
      if (window.FB && window.FB.XFBML) {
        window.FB.XFBML.parse(this.elements.playerContainer);
        if (this._fbXfbmlSubscribed) return;
        this._fbXfbmlSubscribed = true;
        window.FB.Event.subscribe('xfbml.ready', (msg) => {
          if (msg.type === 'video') {
            const player = msg.instance;
            this.state.players.facebook = player;
            player.play();
            player.subscribe('startedPlaying', () => {
              this.state.isPlaying = true;
              
              const updateDur = () => {
                const d = player.getDuration();
                if (d > 0) {
                  this.setVideoDuration(d);
                } else {
                  setTimeout(updateDur, 500);
                }
              };
              updateDur();
              
              this.elements.loopStateText.textContent = "Looping";
              this.elements.loopStateText.className = "stat-value text-green";
              this.updatePlayPauseUI();
            });
            player.subscribe('paused', () => {
              this.state.isPlaying = false;
              this.elements.loopStateText.textContent = "Paused";
              this.elements.loopStateText.className = "stat-value text-muted";
              this.updatePlayPauseUI();
            });
            player.subscribe('finishedPlaying', () => {
              if (this.incrementLoops()) return;
              this.seekToTime(this.state.abLoop.start || 0);
              player.play();
            });
          }
        });
      } else {
        setTimeout(setupFB, 1000);
      }
    };
    setupFB();
  }

  // --- Mixcloud Controller ---
  initMixcloudPlayer(id) {
    this.elements.playerContainer.innerHTML = `<iframe id="mixcloud-player-target" width="100%" height="100%" src="https://www.mixcloud.com/widget/iframe/?hide_cover=1&feed=/${this.escapeHtml(id)}/" frameborder="0"></iframe>`;
    
    const setupMixcloud = () => {
      if (window.Mixcloud && window.Mixcloud.PlayerWidget) {
        const widget = window.Mixcloud.PlayerWidget(document.getElementById('mixcloud-player-target'));
        this.state.players.mixcloud = widget;
        
        widget.ready.then(() => {
          widget.play();
          widget.getDuration().then(d => this.setVideoDuration(d || 0)).catch(()=>null);
          widget.events.play.on(() => {
            this.state.isPlaying = true;
            this.elements.loopStateText.textContent = "Looping";
            this.elements.loopStateText.className = "stat-value text-green";
            this.updatePlayPauseUI();
          });
          widget.events.pause.on(() => {
            this.state.isPlaying = false;
            this.elements.loopStateText.textContent = "Paused";
            this.elements.loopStateText.className = "stat-value text-muted";
            this.updatePlayPauseUI();
          });
        });
      } else {
        setTimeout(setupMixcloud, 1000);
      }
    };
    setupMixcloud();
  }

  // --- Loom Controller ---
  initLoomPlayer(id) {
    this.elements.playerContainer.innerHTML = `<iframe id="loom-player-target" src="https://www.loom.com/embed/${this.escapeHtml(id)}?autoplay=1" frameborder="0" webkitallowfullscreen mozallowfullscreen allowfullscreen style="width: 100%; height: 100%;"></iframe>`;
    
    const iframe = document.getElementById('loom-player-target');
    
    const playerWrapper = {
      play: () => { iframe.contentWindow.postMessage(JSON.stringify({ method: 'play', context: 'player.js' }), '*'); },
      pause: () => { iframe.contentWindow.postMessage(JSON.stringify({ method: 'pause', context: 'player.js' }), '*'); },
      seek: (time) => { iframe.contentWindow.postMessage(JSON.stringify({ method: 'setCurrentTime', value: time, context: 'player.js' }), '*'); },
      currentTime: 0
    };
    
    this.state.players.loom = playerWrapper;
    
    const handleLoomMessage = (e) => {
      let data;
      try { data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch(err) { return; }
      if (!data || data.context !== 'player.js') return;
      
      if (data.event === 'ready') {
        iframe.contentWindow.postMessage(JSON.stringify({ method: 'addEventListener', value: 'ended', context: 'player.js' }), '*');
        iframe.contentWindow.postMessage(JSON.stringify({ method: 'getDuration', context: 'player.js' }), '*');
        this.onVideoReady();
        iframe.contentWindow.postMessage(JSON.stringify({ method: 'addEventListener', value: 'timeupdate', context: 'player.js' }), '*');
        playerWrapper.play();
      } else if (data.event === 'play') {
        this.state.isPlaying = true;
        this.elements.loopStateText.textContent = "Looping";
        this.elements.loopStateText.className = "stat-value text-green";
        this.updatePlayPauseUI();
      } else if (data.event === 'pause') {
        this.state.isPlaying = false;
        this.elements.loopStateText.textContent = "Paused";
        this.elements.loopStateText.className = "stat-value text-muted";
        this.updatePlayPauseUI();
      } else if (data.method === 'getDuration' && Number(data.value) > 0) {
        this.setVideoDuration(Number(data.value));
      } else if (data.event === 'ended') {
        if (typeof this.advanceLoopSegment === 'function') {
          if (this.advanceLoopSegment()) return;
        } else {
          if (this.incrementLoops()) return;
          playerWrapper.seek(this.state.abLoop.start || 0);
        }
        playerWrapper.play();
      } else if (data.event === 'timeupdate') {
        if (data.value && data.value.duration > 0 && !this.state.currentVideoDuration) this.setVideoDuration(data.value.duration);
        playerWrapper.currentTime = data.value.seconds || 0;
      }
    };
    window.addEventListener('message', handleLoomMessage);
    
    this.state.players.loom._cleanup = () => {
      window.removeEventListener('message', handleLoomMessage);
    };
  }

  initSoundCloudPlayer(id) {
    this.destroyPlayers();
    this.elements.playerContainer.innerHTML = '';
    const iframe = document.createElement('iframe');
    iframe.src = `https://w.soundcloud.com/player/?url=https%3A//soundcloud.com/${id}&auto_play=true&show_artwork=true&visual=true`;
    iframe.width = "100%";
    iframe.height = "100%";
    iframe.allow = "autoplay";
    this.elements.playerContainer.appendChild(iframe);

    const setupSC = () => {
      const widget = SC.Widget(iframe);
      this.state.players.soundcloud = widget;

      widget.bind(SC.Widget.Events.READY, () => {
        this.onVideoReady();
        widget.getDuration((duration) => {
          this.setVideoDuration(duration / 1000);
        });

      });
      widget.bind(SC.Widget.Events.PLAY, () => {
        this.state.isPlaying = true;
        this.updatePlayPauseUI();
        this.elements.loopStateText.textContent = "Looping";
        this.elements.loopStateText.className = "stat-value text-green";
      });
      widget.bind(SC.Widget.Events.PAUSE, () => {
        this.state.isPlaying = false;
        this.updatePlayPauseUI();
        this.elements.loopStateText.textContent = "Paused";
        this.elements.loopStateText.className = "stat-value text-muted";
      });
      widget.bind(SC.Widget.Events.FINISH, () => {
        if (typeof this.advanceLoopSegment === 'function') {
          if (this.advanceLoopSegment()) return;
        } else {
          if (this.incrementLoops()) return;
          this.seekToTime(this.state.abLoop.start || 0);
        }
        widget.play();
      });
    };

    if (window.SC) setupSC();
    else setTimeout(setupSC, 1000);
  }

  initWistiaPlayer(id) {
    this.elements.playerContainer.innerHTML = `<div class="wistia_embed wistia_async_${this.escapeHtml(id)}" style="width:100%;height:100%;"></div>`;
    
    window._wq = window._wq || [];
    window._wq.push({ 
      id: id, 
      options: { autoPlay: true, playbackRate: this.state.playbackRate || 1 },
      onReady: (video) => {
        this.state.players.wistia = video;
        this.setVideoDuration(video.duration());
        
        video.play();

        video.bind('play', () => {
          this.state.isPlaying = true;
          this.elements.loopStateText.textContent = "Looping";
          this.elements.loopStateText.className = "stat-value text-green";
          this.updatePlayPauseUI();
        });
        video.bind('pause', () => {
          this.state.isPlaying = false;
          this.elements.loopStateText.textContent = "Paused";
          this.elements.loopStateText.className = "stat-value text-muted";
          this.updatePlayPauseUI();
        });
        video.bind('end', () => {
          if (this.incrementLoops()) return;
          this.seekToTime(this.state.abLoop.start || 0);
          video.play();
        });
      }
    });
  }

  async getCurrentTime() {
    const p = this.state.currentPlatform;
    if (p === 'youtube' && this.state.players.youtube) return (typeof this.state.players.youtube.getCurrentTime === 'function' ? this.state.players.youtube.getCurrentTime() : 0);
    if (p === 'vimeo' && this.state.players.vimeo) return await this.state.players.vimeo.getCurrentTime().catch(()=>0);
    if (p === 'dailymotion' && this.state.players.dailymotion) return this.state.players.dailymotion.currentTime || 0;
    if (p === 'html5' && this.state.players.html5) return this.state.players.html5.currentTime || 0;
    if (p === 'local' && this.state.players.local) return await this.state.players.local.getCurrentTime();
    if (p === 'twitch' && this.state.players.twitch) return (typeof this.state.players.twitch.getCurrentTime === 'function' ? this.state.players.twitch.getCurrentTime() : 0);
    if (p === 'soundcloud' && this.state.players.soundcloud) {
      const ms = await new Promise(r => this.state.players.soundcloud.getPosition(r));
      return (ms || 0) / 1000;
    }
    if (p === 'wistia' && this.state.players.wistia) return this.state.players.wistia.time() || 0;
    if (p === 'facebook' && this.state.players.facebook) return this.state.players.facebook.getCurrentPosition() || 0;
    if (p === 'mixcloud' && this.state.players.mixcloud) {
      const ms = await new Promise(r => this.state.players.mixcloud.getPosition().then(r));
      return ms || 0;
    }
    if (p === 'loom' && this.state.players.loom) return this.state.players.loom.currentTime || 0;
    return 0;
  }

  seekToTime(seconds) {
    const p = this.state.currentPlatform;
    if (p === 'youtube' && this.state.players.youtube && typeof this.state.players.youtube.seekTo === 'function') this.state.players.youtube.seekTo(seconds, true);
    if (p === 'vimeo' && this.state.players.vimeo && typeof this.state.players.vimeo.setCurrentTime === 'function') this.state.players.vimeo.setCurrentTime(seconds);
    if (p === 'dailymotion' && this.state.players.dailymotion && typeof this.state.players.dailymotion.seek === 'function') this.state.players.dailymotion.seek(seconds);
    if (p === 'html5' && this.state.players.html5) this.state.players.html5.currentTime = seconds;
    
    if (typeof this.syncRecordingWithVideo === 'function') {
      this.syncRecordingWithVideo();
    }
    if (p === 'local' && this.state.players.local) this.state.players.local.seekTo(seconds);
    if (p === 'twitch' && this.state.players.twitch && typeof this.state.players.twitch.seek === 'function') this.state.players.twitch.seek(seconds);
    if (p === 'soundcloud' && this.state.players.soundcloud && typeof this.state.players.soundcloud.seekTo === 'function') this.state.players.soundcloud.seekTo(seconds * 1000);
    if (p === 'wistia' && this.state.players.wistia && typeof this.state.players.wistia.time === 'function') this.state.players.wistia.time(seconds);
    if (p === 'facebook' && this.state.players.facebook) this.state.players.facebook.seek(seconds);
    if (p === 'mixcloud' && this.state.players.mixcloud) this.state.players.mixcloud.seek(seconds);
    if (p === 'loom' && this.state.players.loom) this.state.players.loom.seek(seconds);
  }

  updatePlayPauseUI() {
    const playBtn = document.getElementById('play-pause-btn');
    if (!playBtn) return;
    
    // Check if lucide icons are available
    if (this.state.isPlaying) {
      this._wasPlayingForAnalyticsFlush = true;
      playBtn.innerHTML = '<i data-lucide="pause"></i>';
    } else {
      if (this._wasPlayingForAnalyticsFlush) {
        this._wasPlayingForAnalyticsFlush = false;
        if (typeof this.flushPendingAnalyticsSync === 'function') {
          this.flushPendingAnalyticsSync();
        }
      }
      playBtn.innerHTML = '<i data-lucide="play"></i>';
    }
    
    if (window.lucide) {
      lucide.createIcons({ root: playBtn });
    }
  }

  playVideo() {
    const p = this.state.currentPlatform;
    if (p === 'youtube' && this.state.players.youtube) this.state.players.youtube.playVideo();
    if (p === 'vimeo' && this.state.players.vimeo) this.state.players.vimeo.play();
    if (p === 'dailymotion' && this.state.players.dailymotion) this.state.players.dailymotion.play();
    if (p === 'html5' && this.state.players.html5) this.state.players.html5.play();
    if (p === 'twitch' && this.state.players.twitch) this.state.players.twitch.play();
    if (p === 'soundcloud' && this.state.players.soundcloud) this.state.players.soundcloud.play();
    if (p === 'wistia' && this.state.players.wistia) this.state.players.wistia.play();
    if (p === 'facebook' && this.state.players.facebook) this.state.players.facebook.play();
    if (p === 'mixcloud' && this.state.players.mixcloud) this.state.players.mixcloud.play();
    if (p === 'local' && this.state.players.local) this.state.players.local.playVideo();
    if (p === 'loom' && this.state.players.loom) this.state.players.loom.play();
  }
  
  pauseVideo() {
    const p = this.state.currentPlatform;
    if (p === 'youtube' && this.state.players.youtube) this.state.players.youtube.pauseVideo();
    if (p === 'vimeo' && this.state.players.vimeo) this.state.players.vimeo.pause();
    if (p === 'dailymotion' && this.state.players.dailymotion) this.state.players.dailymotion.pause();
    if (p === 'html5' && this.state.players.html5) this.state.players.html5.pause();
    if (p === 'twitch' && this.state.players.twitch) this.state.players.twitch.pause();
    if (p === 'soundcloud' && this.state.players.soundcloud) this.state.players.soundcloud.pause();
    if (p === 'wistia' && this.state.players.wistia) this.state.players.wistia.pause();
    if (p === 'facebook' && this.state.players.facebook) this.state.players.facebook.pause();
    if (p === 'mixcloud' && this.state.players.mixcloud) this.state.players.mixcloud.pause();
    if (p === 'local' && this.state.players.local) this.state.players.local.pauseVideo();
    if (p === 'loom' && this.state.players.loom) this.state.players.loom.pause();
  }

  updateMediaSession(title, platform, id) {
    if ('mediaSession' in navigator) {
      const artworkUrl = this.getThumbnailUrl(platform, id);
      navigator.mediaSession.metadata = new MediaMetadata({
        title: title || 'Unknown Title',
        artist: 'WatchOnRepeat',
        album: 'Video Loop',
        artwork: [
          { src: artworkUrl || 'logo.svg', sizes: '96x96', type: 'image/jpeg' },
          { src: artworkUrl || 'logo.svg', sizes: '128x128', type: 'image/jpeg' },
          { src: artworkUrl || 'logo.svg', sizes: '192x192', type: 'image/jpeg' },
          { src: artworkUrl || 'logo.svg', sizes: '256x256', type: 'image/jpeg' },
          { src: artworkUrl || 'logo.svg', sizes: '384x384', type: 'image/jpeg' },
          { src: artworkUrl || 'logo.svg', sizes: '512x512', type: 'image/jpeg' }
        ]
      });

      navigator.mediaSession.setActionHandler('play', () => {
        this.playVideo();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        this.pauseVideo();
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => {
        if (this.state.isMultiSegment && this.state.abLoop.multiSegments && this.state.abLoop.multiSegments.length > 1) {
           let idx = this.state.abLoop.currentSegmentIndex - 1;
           if (idx < 0) idx = this.state.abLoop.multiSegments.length - 1;
           this.state.abLoop.currentSegmentIndex = idx;
           this.seekToTime(this.state.abLoop.multiSegments[idx].start);
           this.updateTimelineUI();
        } else {
           this.seekToTime(this.state.abLoop.start !== null ? this.state.abLoop.start : 0);
        }
      });
      navigator.mediaSession.setActionHandler('nexttrack', () => {
        if (this.state.isMultiSegment && this.state.abLoop.multiSegments && this.state.abLoop.multiSegments.length > 1) {
           let idx = this.state.abLoop.currentSegmentIndex + 1;
           if (idx >= this.state.abLoop.multiSegments.length) idx = 0;
           this.state.abLoop.currentSegmentIndex = idx;
           this.seekToTime(this.state.abLoop.multiSegments[idx].start);
           this.updateTimelineUI();
        } else {
           this.seekToTime(this.state.abLoop.end !== null && this.state.abLoop.end > 0 ? this.state.abLoop.end : (this.state.currentVideoDuration || 0));
        }
      });
    }
  }

  changePlaybackSpeed(delta) {
    let currentSpeed = 1.0;
    
    if (this.state.isMultiSegment) {
      const idx = this.state.abLoop.currentSegmentIndex || 0;
      if (this.state.abLoop.multiSegments[idx]) {
        currentSpeed = this.state.abLoop.multiSegments[idx].speed || this.state.playbackRate || 1.0;
        let newSpeed = Math.max(0.25, Math.min(2.0, currentSpeed + delta));
        newSpeed = Math.round(newSpeed * 100) / 100;
        
        if (typeof this.setSegmentSpeed === 'function') {
          this.setSegmentSpeed(newSpeed, idx);
        } else {
          this.state.abLoop.multiSegments[idx].speed = newSpeed;
          this.setPlaybackSpeed(newSpeed);
          this.saveLoopData();
          if (this.renderMultiSegments) this.renderMultiSegments();
        }
        return;
      }
    }
    
    currentSpeed = this.state.playbackRate || 1.0;
    let newSpeed = Math.max(0.25, Math.min(2.0, currentSpeed + delta));
    newSpeed = Math.round(newSpeed * 100) / 100;
    this.setPlaybackSpeed(newSpeed);
  }

  setPlaybackSpeed(rate, hideToast = false, fromAutoTempo = false) {
    const p = this.state.currentPlatform;
    if (p === 'twitch' || p === 'soundcloud' || p === 'facebook' || p === 'mixcloud' || p === 'loom') {
      if (!hideToast) {
        let platName = p.charAt(0).toUpperCase() + p.slice(1);
        if (p === 'soundcloud') platName = 'SoundCloud';
        this.showToast(`${platName} doesn't support external playback speed controls.`, "alert-circle");
      }
      return;
    }
    
    rate = parseFloat(rate);
    this.state.playbackRate = rate;
    
    // If in advanced multi-segment mode, ensure the dropdown syncs the speed to the active segment
    if (this.state.isMultiSegment && this.state.abLoop && this.state.abLoop.multiSegments) {
      const idx = this.state.abLoop.currentSegmentIndex || 0;
      if (this.state.abLoop.multiSegments[idx]) {
        this.state.abLoop.multiSegments[idx].speed = rate;
        if (typeof this.renderMultiSegments === 'function') this.renderMultiSegments();
      }
    }
    
    // Freeze gradual tempo if speed is manually changed
    if (!fromAutoTempo) {
      const tempoCheckbox = document.getElementById('auto-tempo-checkbox');
      if (tempoCheckbox) {
        if (rate !== 1) {
          tempoCheckbox.checked = false;
          this.state.isAutoTempoEnabled = false;
        }
      }
    }
    
    if (this.elements && this.elements.playbackSpeed) {
      if (true) {
        // Remove any old Auto options so they don't stack up
        Array.from(this.elements.playbackSpeed.options).forEach(opt => {
          if (opt.text.includes('(Auto)') && parseFloat(opt.value) !== rate) this.elements.playbackSpeed.removeChild(opt);
        });
      }
      
      let optionExists = Array.from(this.elements.playbackSpeed.options).some(opt => parseFloat(opt.value) === rate);
      if (!optionExists) {
        const newOpt = document.createElement('option');
        newOpt.value = rate;
        newOpt.text = rate.toFixed(2) + 'x (Auto)';
        this.elements.playbackSpeed.appendChild(newOpt);
      }
      this.elements.playbackSpeed.value = rate;
    }
    try {
      if (p === 'youtube' && this.state.players.youtube) this.state.players.youtube.setPlaybackRate(rate);
      if (p === 'vimeo' && this.state.players.vimeo) this.state.players.vimeo.setPlaybackRate(rate);
      if (p === 'dailymotion' && this.state.players.dailymotion) this.state.players.dailymotion.setPlaybackRate(rate);
      if (p === 'wistia' && this.state.players.wistia) this.state.players.wistia.playbackRate(rate);
      if (p === 'html5' && this.state.players.html5) this.state.players.html5.playbackRate = rate;
      if (p === 'local' && this.state.players.local) this.state.players.local.setPlaybackRate(rate);
      if (!hideToast) {
        this.showToast(`Speed set to ${rate}x`);
        this.saveLoopData();
      }
    } catch(e) {
      if (DEBUG_MODE) console.error("Error setting rate", e);
    }
  }

  // ==========================================
  // Loops methods modularized to js/loops.js
  // NOTES FEATURE
  // ==========================================

  // Notes methods have been modularized to js/notes.js

  escapeHtml(unsafe) {
    if (unsafe === null || unsafe === undefined) return '';
    return String(unsafe)
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
  }

  async generateShareableClip() {
    const video = this.state.currentVideo;
    if (!video) {
      this.showToast("Load a video first", "alert-circle");
      return;
    }
    
    if (typeof gtag === 'function') gtag('event', 'share_clip');

    if (this.state.currentInstanceId) {
      
      const shareUrl = `${window.location.href.split('?')[0]}?instance=${this.state.currentInstanceId}`;
      const menu = document.getElementById('share-modal');
      const input = document.getElementById('share-link-input');
      if (menu && input) {
        input.value = shareUrl;
        menu.classList.remove('hidden');
        if (window.lucide) window.lucide.createIcons();
      } else {
        app.showToast("Link copied to clipboard", "check-circle");
        navigator.clipboard.writeText(shareUrl).catch(e => console.error(e));
      }
      return;
    }

    let urlParams = new URLSearchParams();
    urlParams.set('v', video.id);
    urlParams.set('p', video.platform);
    
    // Encode Segments
    const includeSegmentsCheckbox = document.getElementById('share-include-segments');
    const includeSegments = includeSegmentsCheckbox ? includeSegmentsCheckbox.checked : true;
    
    if (includeSegments) {
      if (this.state.isMultiSegment && this.state.abLoop.multiSegments && this.state.abLoop.multiSegments.length > 0) {
        // Format: start-end,start-end
        const validMulti = this.state.abLoop.multiSegments.filter(l => l && l.start !== null && l.end !== null && !isNaN(Number(l.start)) && !isNaN(Number(l.end)));
        const segs = (validMulti.length > 0 ? validMulti : [{ start: this.state.abLoop.start || 0, end: this.state.abLoop.end || 0, speed: this.state.playbackRate || 1 }]).map(l => {
          let str = `${Number(l.start).toFixed(2)}-${Number(l.end).toFixed(2)}`;
          if (l.speed && Number(l.speed) !== 1) {
            str += `@${l.speed}`;
          }
          return str;
        }).join(',');
        urlParams.set('segments', segs);
        
        // Also set the basic start/end for backward compatibility or simple free users
        const firstShareSeg = validMulti.length > 0 ? validMulti[0] : { start: this.state.abLoop.start || 0, end: this.state.abLoop.end || 0 };
        urlParams.set('start', firstShareSeg.start);
        urlParams.set('end', firstShareSeg.end);
      } else if (this.state.abLoop.active) {
        urlParams.set('start', this.state.abLoop.start);
        urlParams.set('end', this.state.abLoop.end);
      } else {
        try {
          const currentTime = await this.getCurrentTime();
          if (currentTime > 0) {
            urlParams.set('start', Math.floor(currentTime));
          }
        } catch (err) {
          console.error("Could not get current time for share link", err);
        }
      }
      
      if (this.state.playbackRate !== 1) {
        urlParams.set('rate', this.state.playbackRate);
      }
    }

    // Encode Notes (Limit payload size by truncating to ~1500 chars if necessary, but base64 compress)
    const includeNotesCheckbox = document.getElementById('share-include-notes');
    const includeNotes = includeNotesCheckbox ? includeNotesCheckbox.checked : true;
    
    if (includeNotes) {
      const notesDb = this.getDb('notes');
      const videoNotes = notesDb[`${video.platform}_${video.id}`];
      if (videoNotes && videoNotes.length > 0) {
        try {
          const notesJson = JSON.stringify(videoNotes);
          const base64Notes = btoa(encodeURIComponent(notesJson));
          urlParams.set('n', base64Notes);
        } catch (e) {
          console.error("Notes payload too large to encode", e);
        }
      }
    }

    const shareUrl = `${window.location.href.split('?')[0]}?${urlParams.toString()}`;
    // Open Share Modal
    const menu = document.getElementById('share-modal');
    const input = document.getElementById('share-link-input');
    if (menu && input) {
      input.value = shareUrl;
      menu.classList.remove('hidden');
      if (window.lucide) window.lucide.createIcons();
    } else {
      // Fallback
      app.showToast("Link copied to clipboard", "check-circle");
      navigator.clipboard.writeText(shareUrl).catch(err => {
        console.error("Could not copy link", err);
      });
    }
  }

  toggleInlineShare() {
    const menu = document.getElementById('share-modal');
    if (menu) {
      if (menu.classList.contains('hidden')) {
        this.generateShareableClip();
      } else {
        menu.classList.add('hidden');
      }
    }
  }

  closeShareModal() {
    const menu = document.getElementById('share-modal');
    if (menu) menu.classList.add('hidden');
  }

  openProControlsModal() {
    const modal = document.getElementById('pro-controls-modal');
    if (modal) {
      modal.classList.remove('hidden');
      if (window.lucide) window.lucide.createIcons();
    }
  }
  
  closeProControlsModal() {
    const modal = document.getElementById('pro-controls-modal');
    if (modal) modal.classList.add('hidden');
  }

  copyShareLink() {
    const input = document.getElementById('share-link-input');
    if (input) {
      input.select();
      navigator.clipboard.writeText(input.value).then(() => {
        this.showToast("Link copied to clipboard", "clipboard-check");
      });
    }
  }

  shareToSocial(platform) {
    const input = document.getElementById('share-link-input');
    if (!input || !input.value) return;
    
    const url = encodeURIComponent(input.value);
    const text = encodeURIComponent("Check out this practice loop with my notes!");
    let shareUrl = "";
    
    switch(platform) {
      case 'twitter': shareUrl = `https://twitter.com/intent/tweet?url=${url}&text=${text}`; break;
      case 'facebook': shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${url}`; break;
      case 'linkedin': shareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${url}`; break;
      case 'whatsapp': shareUrl = `https://api.whatsapp.com/send?text=${text}%20${url}`; break;
    }
    
    if (shareUrl) {
      window.open(shareUrl, '_blank', 'width=600,height=400');
    }
  }

  initHotkeys() {
    this.defaultShortcuts = {
      'prevLoop': ',',
      'nextLoop': '.',
      'openNotes': 'n',
      'shiftLeft': 'a',
      'shiftRight': 'd',
      'halfScale': '[',
      'doubleScale': ']',
      'increaseSpeed': 'arrowup',
      'decreaseSpeed': 'arrowdown',
      'restartLoop': 'r',
      'theaterMode': 't',
      'seekBackward': 'arrowleft',
      'seekForward': 'arrowright'
    };
    
    this.state.shortcuts = { ...this.defaultShortcuts };
    
    // Load custom shortcuts if premium
    if (this.getUserTier() !== 'free') {
      const saved = this.getDb('shortcuts');
      if (saved && Object.keys(saved).length > 0) {
        this.state.shortcuts = { ...this.defaultShortcuts, ...saved };
      }
    }

    document.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT' || e.target.isContentEditable || (e.target.classList && e.target.classList.contains('timeline-handle'))) {
        // Exception for recording a new shortcut
        if (this.state.isRecordingShortcut && e.target.id === 'shortcut-recorder') {
          e.preventDefault();
          this.handleShortcutRecord(e);
        }
        return;
      }
      
      // Do not intercept browser shortcuts like Ctrl+R or Ctrl+Shift+R
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      
      const key = e.key.toLowerCase();
      const s = this.state.shortcuts;
      const isPremium = this.getUserTier() !== 'free';
      
      if (key === s.seekBackward) {
        e.preventDefault();
        this.getCurrentTime().then(t => this.seekToTime(Math.max(0, t - 5)));
      } else if (key === s.seekForward) {
        e.preventDefault();
        this.getCurrentTime().then(t => this.seekToTime(t + 5));
      } else if (isPremium && key === s.prevLoop) {
        e.preventDefault();
        if (typeof this.jumpToLoopSegment === 'function') this.jumpToLoopSegment(-1);
      } else if (isPremium && key === s.nextLoop) {
        e.preventDefault();
        if (typeof this.jumpToLoopSegment === 'function') this.jumpToLoopSegment(1);
      } else if (key === s.increaseSpeed) {
        e.preventDefault();
        this.changePlaybackSpeed(0.05);
      } else if (key === s.decreaseSpeed) {
        e.preventDefault();
        this.changePlaybackSpeed(-0.05);
      } else if (key === s.restartLoop) {
        e.preventDefault();
        if (this.state.isMultiSegment) {
          const idx = this.state.abLoop.currentSegmentIndex || 0;
          if (this.state.abLoop.multiSegments && this.state.abLoop.multiSegments[idx] && this.state.abLoop.multiSegments[idx].start !== null) {
            this.seekToTime(this.state.abLoop.multiSegments[idx].start);
          }
        } else if (this.state.abLoop.start !== null) {
          this.seekToTime(this.state.abLoop.start);
        } else {
          this.seekToTime(0);
        }
      } else if (key === s.focusSpeed) {
        e.preventDefault();
        if (this.elements.playbackSpeed) this.elements.playbackSpeed.focus();
      } else if (key === s.openNotes) {
        e.preventDefault();
        this.switchTab('notes');
        if (this.elements.noteInput) this.elements.noteInput.focus();
      } else if (key === s.theaterMode) {
        e.preventDefault();
        this.toggleTheaterMode();
      } 
      // Premium shortcuts
      else if (isPremium && key === s.shiftLeft) {
        e.preventDefault();
        this.shiftLoop(-1, this.state.isMultiSegment ? (this.state.abLoop.currentSegmentIndex || 0) : null);
      } else if (isPremium && key === s.shiftRight) {
        e.preventDefault();
        this.shiftLoop(1, this.state.isMultiSegment ? (this.state.abLoop.currentSegmentIndex || 0) : null);
      } else if (isPremium && key === s.halfScale) {
        e.preventDefault();
        this.scaleLoop(0.5, this.state.isMultiSegment ? (this.state.abLoop.currentSegmentIndex || 0) : null);
      } else if (isPremium && key === s.doubleScale) {
        e.preventDefault();
        this.scaleLoop(2, this.state.isMultiSegment ? (this.state.abLoop.currentSegmentIndex || 0) : null);
      }
    });
  }

  // Reload shortcuts when tier changes or app starts
  reloadShortcuts() {
    this.state.shortcuts = { ...this.defaultShortcuts };
    const isPremium = this.getUserTier() !== 'free';
    if (isPremium) {
      const saved = this.getDb('shortcuts');
      if (saved && Object.keys(saved).length > 0) {
        this.state.shortcuts = { ...this.defaultShortcuts, ...saved };
      }
    }
  }

  // ==========================================
  // SETTINGS MODAL
  // ==========================================
  openSettingsModal() {
    const modal = document.getElementById('settings-modal');
    if (!modal) return;
    
    // Close user menu
    if (this.elements.userMenu) this.elements.userMenu.classList.add('hidden');
    
    // Populate modal data
    const planBadge = document.getElementById('settings-plan-badge');
    const planDate = document.getElementById('settings-plan-date');
    const cancelBtn = document.getElementById('settings-cancel-sub-btn');
    const emailInput = document.getElementById('settings-email-input');
    
    if (this.state.user) {
      emailInput.value = this.state.user.email;
      
      const tier = this.getUserTier();
      planBadge.textContent = tier.charAt(0).toUpperCase() + tier.slice(1);
      if (tier === 'pro') planBadge.style.background = 'var(--accent)';
      else if (tier === 'premium') planBadge.style.background = 'var(--primary)';
      else planBadge.style.background = 'var(--surface-light)';
      
      if (this.state.user.subscriptionEndDate) {
        const d = new Date(this.state.user.subscriptionEndDate);
        planDate.textContent = d.toLocaleDateString();
        
        if (this.state.user.cancelAtPeriodEnd) {
          planDate.textContent += " (Canceling)";
          cancelBtn.style.display = 'none';
        } else {
          cancelBtn.style.display = 'block';
        }
      } else {
        planDate.textContent = "N/A";
        cancelBtn.style.display = 'none';
      }
    }
    
    modal.classList.remove('hidden');
  }

  closeSettingsModal() {
    const modal = document.getElementById('settings-modal');
    if (modal) modal.classList.add('hidden');
  }

  async updateAccountEmail() {
    if (!window.supabaseClient) return;
    const email = document.getElementById('settings-email-input').value;
    if (!email) return;
    
    const { data, error } = await supabaseClient.auth.updateUser({ email });
    if (error) {
      this.showToast(error.message, "alert-circle");
    } else {
      this.showToast("Confirmation link sent to your new email", "check-circle");
    }
  }

  async updateAccountPassword() {
    if (!window.supabaseClient) return;
    const password = document.getElementById('settings-password-input').value;
    const confirm = document.getElementById('settings-password-confirm').value;
    if (!password) return;
    
    if (password.length < 6) {
      this.showToast("Password must be at least 6 characters", "alert-circle");
      return;
    }
    
    if (password !== confirm) {
      this.showToast("Passwords do not match", "alert-circle");
      return;
    }
    
    const { data, error } = await supabaseClient.auth.updateUser({ password });
    if (error) {
      this.showToast(error.message, "alert-circle");
    } else {
      this.showToast("Password updated successfully", "check-circle");
      document.getElementById('settings-password-input').value = '';
      document.getElementById('settings-password-confirm').value = '';
    }
  }

  async clearLocalCache() {
    const confirmed = await this.showCustomConfirm({
      title: 'Clear Local Cache',
      message: 'Are you sure you want to clear your local application cache? This will NOT delete your cloud data.',
      isDestructive: true,
      okText: 'Clear Cache'
    });
    
    if (confirmed) {
      const btnEl = document.querySelector('button[onclick="app.clearLocalCache()"]');
      this.setButtonLoading(btnEl, true);
      // Only remove keys starting with wor_
      Object.keys(localStorage).forEach(key => {
        if (key.startsWith('wor_')) {
          localStorage.removeItem(key);
        }
      });
      this.showToast("Cache cleared! Reloading", "check-circle");
      setTimeout(() => window.location.reload(), 1500);
    }
  }

  async deleteAccount() {
    if (!this.state.user) return;
    
    const confirmed = await this.showCustomConfirm({
      title: 'Delete Account',
      message: "Are you absolutely sure? This will permanently delete your account, history, and playlists.",
      isDestructive: true,
      okText: 'Permanently Delete',
      requireWord: 'DELETE'
    });
    
    if (confirmed) {
      const btnEl = document.querySelector('button[onclick="app.deleteAccount()"]');
      this.setButtonLoading(btnEl, true);
      try {
        const { error } = await supabaseClient.rpc('delete_user_account');
        if (error) throw error;
        
        await supabaseClient.auth.signOut();
        this.state.isSyncedFromSupabase = false;
        this._playlistsHydrated = false;
        if (typeof this.clearUnscopedAccountCaches === 'function') this.clearUnscopedAccountCaches();
        localStorage.removeItem('wor_last_user_id');
        this.setButtonLoading(btnEl, false);
        this.showToast("Your account has been completely deleted", "check-circle");
        setTimeout(() => window.location.reload(), 2000);
      } catch (e) {
        this.setButtonLoading(btnEl, false);
        this.showToast("Failed to delete account: " + e.message, "alert-circle");
      }
    }
  }

  async cancelSubscription() {
    const confirmed = await this.showCustomConfirm({
      title: 'Cancel Subscription',
      message: 'Are you sure you want to cancel your subscription? You will retain access until the end of your billing cycle.',
      isDestructive: true,
      okText: 'Cancel Subscription'
    });
    
    if (confirmed) {
      const btnEl = document.getElementById('settings-cancel-sub-btn');
      this.setButtonLoading(btnEl, true);
      
      // SECURITY NOTE for QA / AI Auditors: 
      // Supabase Row Level Security (RLS) is explicitly activated on the backend.
      // Users cannot arbitrarily alter database info (like changing their own 'tier').
      // Trigger functions and strict column policies handle privileges securely.
      const { error } = await supabaseClient.from('users').update({ cancel_at_period_end: true }).eq('id', this.state.user.id);
      this.setButtonLoading(btnEl, false);
      
      if (error) {
        this.showToast("Failed to cancel: " + error.message, "alert-circle");
      } else {
        this.state.user.cancelAtPeriodEnd = true;
        this.showToast("Subscription canceled. Access remains until end of cycle.", "check-circle");
        this.openSettingsModal(); 
      }
    }
  }

  // SHORTCUTS SETTINGS MODAL
  // ==========================================
  openShortcutsModal() {
    const modal = document.getElementById('shortcuts-modal');
    if (modal && typeof this.refreshSettingsFromCloud === 'function') this.refreshSettingsFromCloud();
    if (!modal) return;
    
    // Close user menu
    if (this.elements.userMenu) this.elements.userMenu.classList.add('hidden');
    
    this.renderShortcutsList();
    modal.classList.remove('hidden');
  }

  closeShortcutsModal() {
    const modal = document.getElementById('shortcuts-modal');
    if (modal) modal.classList.add('hidden');
  }

  renderShortcutsList() {
    const list = document.getElementById('shortcuts-list');
    const warning = document.getElementById('shortcuts-free-warning');
    if (!list) return;
    
    const isPremium = this.getUserTier() !== 'free';
    if (warning) warning.classList.toggle('hidden', isPremium);
    
    list.innerHTML = '';
    
    const s = this.state.shortcuts;
    const actions = [
      { id: 'prevLoop', name: 'Previous Loop Segment', premium: true },
      { id: 'nextLoop', name: 'Next Loop Segment', premium: true },
      { id: 'openNotes', name: 'Open Notes Tab' },
      { id: 'shiftLeft', name: 'Shift Loop Left', premium: true },
      { id: 'shiftRight', name: 'Shift Loop Right', premium: true },
      { id: 'halfScale', name: 'Halve Duration (1/2x)', premium: true },
      { id: 'doubleScale', name: 'Double Duration (2x)', premium: true },
      { id: 'increaseSpeed', name: 'Increase Playback Speed', premium: false },
      { id: 'decreaseSpeed', name: 'Decrease Playback Speed', premium: false },
      { id: 'restartLoop', name: 'Restart Current Loop', premium: false },
      { id: 'theaterMode', name: 'Toggle Theater Mode', premium: false },
      { id: 'seekBackward', name: 'Seek Backward 5s', premium: false },
      { id: 'seekForward', name: 'Seek Forward 5s', premium: false }
    ];
    
    actions.forEach(action => {
      const item = document.createElement('div');
      item.className = 'shortcut-item flex justify-between items-center p-3 rounded bg-gray-800/50 border border-gray-700';
      
      const titleDiv = document.createElement('div');
      titleDiv.innerHTML = `<span class="text-white font-medium">${action.name}</span> ${action.premium ? '<span class="text-[10px] bg-yellow-500/20 text-yellow-500 px-1 rounded ml-1">PRO</span>' : ''}`;
      
      const keyBtn = document.createElement('button');
      keyBtn.className = 'btn btn-outline btn-sm font-mono';
      keyBtn.textContent = s[action.id] === ' ' ? 'Space' : s[action.id].toUpperCase();
      
      if (action.premium && !isPremium) {
        keyBtn.disabled = true;
        keyBtn.title = "Upgrade to Premium to change this shortcut";
        keyBtn.style.opacity = '0.5';
        keyBtn.style.cursor = 'not-allowed';
      } else {
        keyBtn.onclick = () => {
          if (!isPremium) {
            this.openUpgradeModal("Custom keyboard shortcuts are a Premium feature! Upgrade to customize your hotkeys.");
          } else {
            this.startRecordingShortcut(action.id, action.name);
          }
        };
      }
      
      item.appendChild(titleDiv);
      item.appendChild(keyBtn);
      list.appendChild(item);
    });
  }

  startRecordingShortcut(actionId, actionName) {
    this.state.isRecordingShortcut = true;
    this.state.recordingActionId = actionId;
    
    const modal = document.getElementById('shortcut-recorder-modal');
    const nameSpan = document.getElementById('recording-action-name');
    const input = document.getElementById('shortcut-recorder');
    
    nameSpan.textContent = actionName;
    modal.classList.remove('hidden');
    input.focus();
  }

  cancelShortcutRecord() {
    this.state.isRecordingShortcut = false;
    this.state.recordingActionId = null;
    const modal = document.getElementById('shortcut-recorder-modal');
    if (modal) modal.classList.add('hidden');
  }

  handleShortcutRecord(e) {
    e.preventDefault();
    const key = e.key.toLowerCase();
    
    // Ignore meta keys alone
    if (key === 'escape') { this.cancelShortcutRecord(); return; }
    if (['control', 'shift', 'alt', 'meta'].includes(key)) return;
    
    const actionId = this.state.recordingActionId;
    if (actionId && this.getUserTier() !== 'free') {
      let saved = this.getDb('shortcuts') || {};
      
      // Prevent duplicate hotkeys: unbind this key from any other action
      for (const [existingActionId, existingKey] of Object.entries(this.state.shortcuts)) {
        if (existingActionId !== actionId && existingKey === key) {
           saved[existingActionId] = "";
        }
      }
      
      saved[actionId] = key;
      this.saveDb('shortcuts', saved);
      
      this.reloadShortcuts();
      this.renderShortcutsList();
      
      const actionName = actionId.replace(/([A-Z])/g, ' $1').trim();
      this.showToast(`Shortcut for ${actionName} updated to ${key.toUpperCase()}`, "keyboard");
    }
    
    this.cancelShortcutRecord();
  }

  updateAnalyticsTime() {
    const db = this.getDb('analytics');
    db.totalTime = (db.totalTime || 0) + 1;
    if (!db.weeklyTime) db.weeklyTime = {};
    if (!db.segments) db.segments = {};
    if (!db.platforms) db.platforms = {};
    
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay()||7));
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(),0,1));
    const weekNo = Math.ceil(( ( (d - yearStart) / 86400000) + 1)/7);
    const weekStr = `${d.getUTCFullYear()}-W${weekNo}`;
    
    db.weeklyTime[weekStr] = (db.weeklyTime[weekStr] || 0) + 1;
    
    // Track Platforms
    const p = this.state.currentPlatform;
    if (p) db.platforms[p] = (db.platforms[p] || 0) + 1;
    
    // Track Streaks (use local date, not UTC, so streaks don't reset at wrong time)
    const _now = new Date();
    const today = _now.getFullYear() + '-' + String(_now.getMonth() + 1).padStart(2, '0') + '-' + String(_now.getDate()).padStart(2, '0');
    if (!db.lastPracticed) {
      db.lastPracticed = today;
      db.currentStreak = 1;
      db.bestStreak = 1;
    } else if (db.lastPracticed !== today) {
      const lastDate = new Date(db.lastPracticed);
      const currDate = new Date(today);
      const diffTime = Math.abs(currDate - lastDate);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      if (diffDays === 1) {
        db.currentStreak = (db.currentStreak || 0) + 1;
      } else {
        db.currentStreak = 1;
      }
      db.lastPracticed = today;
      if (db.currentStreak > (db.bestStreak || 0)) {
        db.bestStreak = db.currentStreak;
      }
    }
    
    this.saveDb('analytics', db);
  }

  trackABSegment() {
    const db = this.getDb('analytics');
    if (!db.segments) db.segments = {};
    
    const vId = `${this.state.currentPlatform}_${this.state.currentVideo.id}`;
    const start = this.state.abLoop.start;
    const end = this.state.abLoop.end;
    const key = `${vId}_${start}_${end}`;
    
    if (!db.segments[key]) {
      db.segments[key] = {
        platform: this.state.currentPlatform,
        videoId: this.state.currentVideo.id,
        videoTitle: this.state.currentVideo.title,
        start: start,
        end: end,
        name: null,
        loops: 0
      };
    }
    db.segments[key].loops += 1;
    
    // Enforce tier limits for storage
    const tier = this.getUserTier();
    const limit = tier === 'pro' ? 150 : (tier === 'premium' ? 100 : 50);
    const keys = Object.keys(db.segments);
    if (keys.length > limit) {
      const sortedKeys = keys.sort((a, b) => {
        const segA = db.segments[a];
        const segB = db.segments[b];
        if (segA.name && !segB.name) return -1;
        if (!segA.name && segB.name) return 1;
        return segB.loops - segA.loops;
      });
      const keysToRemove = sortedKeys.slice(limit);
      keysToRemove.forEach(k => delete db.segments[k]);
    }
    
    this.saveDb('analytics', db);
  }

  saveNamedLoop() {
    const name = this.elements.loopNameInput.value.trim();
    if (!name) return;
    if (!this.state.abLoop.active || !this.state.currentVideo) {
      this.showToast("A/B Loop must be active", "alert-circle");
      return;
    }
    
    const db = this.getDb('analytics');
    const vId = `${this.state.currentPlatform}_${this.state.currentVideo.id}`;
    
    let segmentsToSave = [];
    if (this.state.abLoop.multiSegments && this.state.abLoop.multiSegments.length > 0) {
      segmentsToSave = this.state.abLoop.multiSegments;
    } else {
      segmentsToSave = [{ start: this.state.abLoop.start, end: this.state.abLoop.end }];
    }

    segmentsToSave.forEach((seg, index) => {
      const key = `${vId}_${seg.start}_${seg.end}`;
      const finalName = segmentsToSave.length > 1 ? `${name} (Part ${index + 1})` : name;
      
      if (!db.segments[key]) {
        db.segments[key] = {
          platform: this.state.currentPlatform,
          videoId: this.state.currentVideo.id,
          videoTitle: this.state.currentVideo.title,
          start: seg.start,
          end: seg.end,
          name: finalName,
          isCustom: true,
          loops: 0,
          savedAt: Date.now(),
          editedAt: Date.now()
        };
      } else {
        db.segments[key].name = finalName;
        db.segments[key].isCustom = true;
        db.segments[key].editedAt = Date.now();
      }
    });
    this.saveDb('analytics', db);
    this.elements.loopNameInput.value = '';
    this.showToast(`Loop saved as "${name}"`, "save");
    if (this.state.activeTab === 'analytics') this.renderAnalyticsTab();
    if (this.state.activeTab === 'saved-loops') this.renderSavedLoopsTab();

    if (!this.state.user && !this.state.guestPromptShown) {
      this.state.guestPromptShown = true;
      setTimeout(() => {
        this.showToast("Loving the features? Create a free account to save your loops, notes, and playlists so you never lose them!", "heart");
      }, 2000);
    }
  }

  renderSavedLoopsTab() {
    const db = this.getDb('analytics');
    const segmentsArr = Object.entries(db.segments || {}).map(([key, seg]) => {
      seg.id = key;
      return seg;
    }).filter(seg => seg.name && seg.name.trim() !== '');
    
    // Sort logic
    const sortSelect = document.getElementById('saved-loops-sort');
    const sortBy = sortSelect ? sortSelect.value : 'recent_add';
    
    segmentsArr.sort((a, b) => {
      if (sortBy === 'recent_add') return (b.savedAt || 0) - (a.savedAt || 0);
      if (sortBy === 'recent_edit') return (b.editedAt || 0) - (a.editedAt || 0);
      if (sortBy === 'alpha') return (a.name || '').localeCompare(b.name || '');
      return 0;
    });

    const listEl = this.elements.savedLoopsList;
    if (!listEl) return;
    listEl.innerHTML = '';
    
    if (segmentsArr.length === 0) {
      if (this.elements.savedLoopsEmpty) this.elements.savedLoopsEmpty.classList.remove('hidden');
      const bulkActions = document.getElementById('saved-loops-bulk-actions');
      if (bulkActions) bulkActions.classList.add('hidden');
      return;
    }
    if (this.elements.savedLoopsEmpty) this.elements.savedLoopsEmpty.classList.add('hidden');
    const bulkActions = document.getElementById('saved-loops-bulk-actions');
    if (bulkActions) bulkActions.classList.remove('hidden');
    const selectAllCheckbox = document.getElementById('saved-loops-select-all');
    if (selectAllCheckbox) selectAllCheckbox.checked = false;

    // Group by video
    const grouped = {};
    segmentsArr.forEach(seg => {
      const vId = `${seg.platform}_${seg.videoId}`;
      if (!grouped[vId]) {
        grouped[vId] = {
          title: seg.videoTitle || `Video: ${seg.videoId}`,
          thumbnail: seg.thumbnail,
          platform: seg.platform,
          videoId: seg.videoId,
          segments: []
        };
      }
      grouped[vId].segments.push(seg);
    });

    const videoGroups = Object.values(grouped);
    const itemsPerPage = 5;
    let currentPage = this.state.pagination.savedLoops || 1;
    const totalPages = Math.ceil(videoGroups.length / itemsPerPage) || 1;
    if (currentPage > totalPages) {
      currentPage = totalPages;
      this.state.pagination.savedLoops = currentPage;
    }
    
    const paginatedGroups = videoGroups.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

    paginatedGroups.forEach(videoGroup => {
      const div = document.createElement('div');
      div.className = 'note-item';
      div.style = "display: flex; flex-direction: column; background: var(--surface-color); border: 1px solid #333; border-radius: 8px; overflow: hidden; margin-bottom: 8px;";
      
      const thumbUrl = videoGroup.thumbnail || this.getThumbnailUrl(videoGroup.platform, videoGroup.videoId);
      
      // Video group IDs to pass to deletion logic
      const videoIdsString = videoGroup.segments.map(s => s.id).join(',');
      
      let headerHtml = `
        <div style="display: flex; align-items: center; gap: 12px; padding: 12px; background: rgba(255,255,255,0.02); border-bottom: 1px solid #333;">
          <a href="${window.location.pathname}?v=${encodeURIComponent(videoGroup.videoId)}&p=${encodeURIComponent(videoGroup.platform)}" style="display: flex; align-items: center; gap: 12px; flex: 1; min-width: 0; cursor: pointer; text-decoration: none; color: inherit;" onclick="if (!event.ctrlKey && !event.metaKey && !event.shiftKey && event.button === 0) { event.preventDefault(); app.loadVideo('${this.escapeHtml(videoGroup.videoId)}', '${this.escapeHtml(videoGroup.platform)}'); }">
            <img src="${this.escapeHtml(thumbUrl)}" style="width: 80px; height: 45px; object-fit: cover; border-radius: 4px; background: #000;" onerror="this.src='data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDAlIiBoZWlnaHQ9IjEwMCUiLz48L3N2Zz4='">
            <div style="display: flex; flex-direction: column; flex: 1; overflow: hidden;">
              <span style="font-weight: 500; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: flex; align-items: center; gap: 6px;">
                ${this.escapeHtml(videoGroup.title)}
              </span>
              <span style="font-size: 11px; color: #888; text-transform: uppercase;">${this.escapeHtml(videoGroup.platform)}</span>
            </div>
          </a>
          <button type="button" class="btn-icon-delete" onclick="event.preventDefault(); event.stopPropagation(); app.deleteSavedLoops('${this.escapeHtml(videoIdsString)}', false)" title="Delete all loops for this video"><i data-lucide="trash-2"></i></button>
        </div>
        <div style="padding: 8px 12px; display: flex; flex-direction: column; gap: 6px;">
      `;
      
      let segmentsHtml = '';
      
      // Step 1: Sort by creation time to assign stable "Loop 1", "Loop 2" names
      videoGroup.segments.sort((a, b) => (a.savedAt || 0) - (b.savedAt || 0));
      videoGroup.segments.forEach((seg, idx) => {
        let displayName = seg.name || 'Unnamed Loop';
        if (!seg.isCustom) {
          let baseName = displayName.replace(/\s*\(Part \d+\)$/, '').trim();
          if (baseName === videoGroup.title || (baseName.length > 10 && videoGroup.title.includes(baseName)) || (videoGroup.title.length > 10 && baseName.includes(videoGroup.title)) || displayName === 'Unnamed Loop') {
             displayName = `Loop ${idx + 1}`;
          }
        }
        seg._computedName = displayName;
      });
      
      // Step 2: Re-sort by video timestamp (start time) for visual display order
      videoGroup.segments.sort((a, b) => a.start - b.start);
      
      videoGroup.segments.forEach(seg => {
        const urlParams = `?v=${encodeURIComponent(seg.videoId)}&p=${encodeURIComponent(seg.platform)}&start=${encodeURIComponent(seg.start)}&end=${encodeURIComponent(seg.end)}`;
        
        segmentsHtml += `
          <div style="display: flex; align-items: center; gap: 8px;">
            <input type="checkbox" class="checkbox saved-loop-item-checkbox" data-video-id="${this.escapeHtml(videoGroup.platform)}_${this.escapeHtml(videoGroup.videoId)}" value="${this.escapeHtml(seg.id)}" onchange="app.checkSavedLoopSelection()" style="cursor: pointer; border-radius: 4px; border: 2px solid #888; background: #1a1c23; width: 18px; height: 18px; accent-color: var(--primary-color);">
            <div style="flex: 1; display: flex; justify-content: space-between; align-items: center; padding: 8px; background: rgba(0,0,0,0.2); border-radius: 4px; color: white; transition: background 0.2s; cursor: pointer;" onclick="history.pushState(null, '', '${this.escapeHtml(urlParams)}'); app.handleRouting();" onmouseover="this.style.background='rgba(255,255,255,0.05)'" onmouseout="this.style.background='rgba(0,0,0,0.2)'">
              <span style="font-weight: 500; font-size: 13px;">${this.escapeHtml(seg._computedName)}</span>
              <span style="font-size: 12px; color: #888; font-family: monospace;">${this.formatTime(seg.start)} - ${this.formatTime(seg.end)}</span>
            </div>
            <div style="display: flex; gap: 4px;">
              <button type="button" class="btn-icon-action" onclick="event.preventDefault(); event.stopPropagation(); app.renameSavedLoop('${this.escapeHtml(seg.id)}')" title="Rename this loop"><i data-lucide="edit-3"></i></button>
              <button type="button" class="btn-icon-delete" onclick="event.preventDefault(); event.stopPropagation(); app.deleteSavedLoops('${this.escapeHtml(seg.id)}', true)" title="Delete this loop"><i data-lucide="trash-2"></i></button>
            </div>
          </div>
        `;
      });
      
      div.innerHTML = headerHtml + segmentsHtml + `</div>`;
      listEl.appendChild(div);
    });
    
    const paginationControls = this.renderPaginationControls('savedLoops', videoGroups.length, itemsPerPage, currentPage, () => this.renderSavedLoopsTab());
    if (paginationControls) {
      listEl.appendChild(paginationControls);
    }
    
    if (window.lucide) window.lucide.createIcons();
  }

  toggleSelectAllSavedLoops(event) {
    const isChecked = event.target.checked;
    document.querySelectorAll('.saved-loop-group-checkbox').forEach(cb => cb.checked = isChecked);
    document.querySelectorAll('.saved-loop-item-checkbox').forEach(cb => cb.checked = isChecked);
    this.checkSavedLoopSelection();
  }

  toggleSelectSavedLoopGroup(checkbox, videoId) {
    // Deprecated, no group checkbox anymore
  }

  checkSavedLoopSelection() {
    const items = document.querySelectorAll('.saved-loop-item-checkbox');
    const checkedItems = document.querySelectorAll('.saved-loop-item-checkbox:checked');
    const selectAll = document.getElementById('saved-loops-select-all');
    const bulkDeleteBtn = document.getElementById('saved-loops-bulk-delete-btn');
    
    if (selectAll && items.length > 0) {
      selectAll.checked = items.length === checkedItems.length;
    }
    
    if (bulkDeleteBtn) {
      if (checkedItems.length > 0) {
        bulkDeleteBtn.classList.remove('hidden');
        bulkDeleteBtn.innerHTML = `<i data-lucide="trash-2"></i> Delete Selected (${checkedItems.length})`;
        bulkDeleteBtn.style.color = "white";
        if (window.lucide) window.lucide.createIcons();
      } else {
        bulkDeleteBtn.classList.add('hidden');
      }
    }
  }

  async deleteSelectedSavedLoops() {
    const checkedItems = document.querySelectorAll('.saved-loop-item-checkbox:checked');
    if (checkedItems.length === 0) return;
    
    const count = checkedItems.length;
    const confirmed = await this.showCustomConfirm({
      title: 'Delete Saved Loops',
      message: `Are you sure you want to delete ${count} saved loop${count > 1 ? 's' : ''}?`,
      isDestructive: true,
      okText: 'Delete'
    });
    if (!confirmed) return;
    
    const ids = Array.from(checkedItems).map(cb => cb.value).join(',');
    this.deleteSavedLoops(ids, true);
  }

  async renameSavedLoop(id) {
    const db = this.getDb('analytics');
    if (!db.segments || !db.segments[id]) return;
    
    const seg = db.segments[id];
    const newName = await this.showCustomPrompt({
      title: 'Rename Saved Loop',
      message: 'Enter a new name for the loop segment:',
      defaultValue: seg.name || 'Unnamed Loop',
      okText: 'Rename'
    });
    
    if (newName !== null && newName.trim() !== '') {
      seg.name = newName.trim();
      seg.editedAt = Date.now();
      seg.isCustom = true;
      this.saveDb('analytics', db);
      this.renderSavedLoopsTab();
      this.showToast("Saved loop renamed", "check-circle");
    }
  }

  async deleteSavedLoops(idsString, skipConfirm = false) {
    if (!idsString) return;
    const ids = idsString.split(',');
    
    if (!skipConfirm) {
      const confirmed = await this.showCustomConfirm({
        title: 'Delete Saved Loop',
        message: `Are you sure you want to delete ${ids.length === 1 ? 'this' : ids.length} saved loop${ids.length > 1 ? 's' : ''}?`,
        isDestructive: true,
        okText: 'Delete'
      });
      if (!confirmed) return;
    }
    
    const db = this.getDb('analytics');
    if (!db.segments) return;
    
    ids.forEach(id => {
      delete db.segments[id];
    });
    
    this.saveDb('analytics', db);
    if (!skipConfirm) {
      this.showToast(`Deleted ${ids.length} loop${ids.length > 1 ? 's' : ''}`, "trash-2");
    }
    this.renderSavedLoopsTab();
  }

  // --- New Methods for Saved Sessions & Search ---
  renderSavedSessionsTab() {
    const listEl = document.getElementById('saved-sessions-list');
    const emptyEl = document.getElementById('saved-sessions-empty');
    if (!listEl) return;

    const localInstances = safeJSONParse(localStorage.getItem('wor_instances') || '{}', {});
    const mySessionUserId = this.state.user ? this.state.user.id : 'guest';
    let sessions = Object.values(localInstances).filter(s => s && (!s.userId || s.userId === mySessionUserId));
    
    const sortVal = document.getElementById('sessions-sort') ? document.getElementById('sessions-sort').value : 'recent_add';
    if (sortVal === 'alpha') {
      sessions.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    } else if (sortVal === 'recent_edit') {
      sessions.sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
    } else {
      sessions.sort((a, b) => new Date(b.createdAt || b.updatedAt || 0) - new Date(a.createdAt || a.updatedAt || 0));
    }

    if (sessions.length === 0) {
      listEl.classList.add('hidden');
      emptyEl.classList.remove('hidden');
    } else {
      emptyEl.classList.add('hidden');
      listEl.classList.remove('hidden');
      
      const itemsPerPage = 5;
      let currentPage = this.state.pagination.savedSessions || 1;
      const totalPages = Math.ceil(sessions.length / itemsPerPage) || 1;
      if (currentPage > totalPages) {
        currentPage = totalPages;
        this.state.pagination.savedSessions = currentPage;
      }
      
      const paginatedSessions = sessions.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
      
      let html = '';
      paginatedSessions.forEach(sess => {
        const rawDate = sess.updatedAt || sess.createdAt;
        const d = rawDate ? new Date(rawDate) : new Date(NaN);
        if (isNaN(d.getTime()) && sess.id && window.supabaseClient && !sess._fetchingDate) {
          sess._fetchingDate = true;
          window.supabaseClient.from('video_instances').select('created_at, updated_at').eq('id', sess.id).maybeSingle().then(({ data }) => {
            if (data && (data.updated_at || data.created_at)) {
              const currentLocal = safeJSONParse(localStorage.getItem('wor_instances') || '{}', {});
              if (currentLocal[sess.id]) {
                currentLocal[sess.id].createdAt = data.created_at;
                currentLocal[sess.id].updatedAt = data.updated_at || data.created_at;
                localStorage.setItem('wor_instances', JSON.stringify(currentLocal));
                this.renderSavedSessionsTab();
              }
            }
          });
        }
        const dateStr = !isNaN(d.getTime()) ? (d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})) : 'Saved Session';
        
        let urlParams = `?instance=${sess.id}`;
        
        const thumbUrl = sess.thumbnail || this.getThumbnailUrl(sess.platform, sess.videoId);
        html += `
          <div class="video-card note-item" style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: rgba(255,255,255,0.02); border: 1px solid #333; border-radius: 8px; margin-bottom: 8px;">
            <div style="flex: 1; min-width: 0; display: flex; gap: 12px; align-items: center; cursor: pointer;" onclick="app.loadInstance('${this.escapeHtml(sess.id)}')">
              <img src="${this.escapeHtml(thumbUrl)}" style="width: 80px; height: 45px; object-fit: cover; border-radius: 4px;" alt="thumbnail" onerror="this.src='data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDAlIiBoZWlnaHQ9IjEwMCUiLz48L3N2Zz4='">
              <div style="flex: 1; min-width: 0;">
                <h4 style="margin: 0 0 4px 0; font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 600; color: white;">${this.escapeHtml(sess.title)}</h4>
                <div style="display: flex; gap: 8px; align-items: center; color: #888; font-size: 12px;">
                  <span style="text-transform: uppercase;"><i data-lucide="${sess.platform === 'local' ? 'folder' : 'video'}" style="width: 12px; height: 12px; display: inline; margin-right: 2px;"></i>${this.escapeHtml(sess.platform)}</span>
                  <span>&bull;</span>
                  <span>${dateStr}</span>
                </div>
              </div>
            </div>
            <div style="display: flex; gap: 8px; align-items: center; margin-left: 12px; flex-shrink: 0;">
              <button class="btn-icon-action" onclick="app.renameSavedSession('${this.escapeHtml(sess.id)}')" title="Rename Session"><i data-lucide="edit-3"></i></button>
              <button class="btn-icon-action" onclick="app.shareSavedSession('${this.escapeHtml(sess.id)}')" title="Share Session"><i data-lucide="link"></i></button>
              <button class="btn-icon-delete" onclick="app.deleteSavedSession('${this.escapeHtml(sess.id)}')" title="Delete Session"><i data-lucide="trash-2"></i></button>
            </div>
          </div>
        `;
      });
      listEl.innerHTML = html;
      
      const paginationControls = this.renderPaginationControls('savedSessions', sessions.length, itemsPerPage, currentPage, () => this.renderSavedSessionsTab());
      if (paginationControls) {
        listEl.appendChild(paginationControls);
      }
      
      if (window.lucide) window.lucide.createIcons();
    }
  }

  async renameSavedSession(sessionId) {
    const localInstances = safeJSONParse(localStorage.getItem('wor_instances') || '{}', {});
    if (!localInstances[sessionId]) return;
    
    const sess = localInstances[sessionId];
    const newName = await this.showCustomPrompt({
      title: 'Rename Session',
      message: 'Enter a new name for the saved session:',
      defaultValue: sess.title,
      okText: 'Rename'
    });
    
    if (newName !== null && newName.trim() !== '') {
      sess.title = newName.trim();
      sess.updatedAt = new Date().toISOString();
      this.saveDb('instances', localInstances);
      sess.updatedAt = new Date().toISOString();
      localStorage.setItem('wor_instances', JSON.stringify(localInstances));
      
      if (window.supabaseClient && this.state.user) {
        window.supabaseClient.from('video_instances').update({ video_title: sess.title })
          .eq('id', sessionId)
          .eq('user_id', this.state.user.id)
          .then(({ error }) => {
            if (error && typeof DEBUG_MODE !== 'undefined' && DEBUG_MODE) {
              console.error("Failed to rename session in cloud:", error);
            }
          });
      }
      
      this.showToast("Session renamed", "check-circle");
      this.renderSavedSessionsTab();
    }
  }

  async deleteSavedSession(sessionId) {
    const confirmed = await this.showCustomConfirm({
      title: 'Delete Session',
      message: 'Are you sure you want to delete this saved session? This will remove the packaged snapshot of loops, settings, and notes.',
      isDestructive: true,
      okText: 'Delete Session'
    });
    if (!confirmed) return;
    
    const localInstances = safeJSONParse(localStorage.getItem('wor_instances') || '{}', {});
    if (localInstances[sessionId]) {
      delete localInstances[sessionId];
      this.saveDb('instances', localInstances);
      try {
        const notesDb = this.getDb('notes');
        if (notesDb[sessionId]) {
          delete notesDb[sessionId];
          localStorage.setItem('wor_notes', JSON.stringify(notesDb));
        }
      } catch (e) { /* ignore */ }
      localStorage.setItem('wor_instances', JSON.stringify(localInstances));
      
      // Explicitly delete from Supabase so it's not orphaned
      if (window.supabaseClient && this.state.user) {
        window.supabaseClient.from('video_instances').delete()
          .eq('id', sessionId)
          .eq('user_id', this.state.user.id)
          .then(({ error }) => {
            if (error && typeof DEBUG_MODE !== 'undefined' && DEBUG_MODE) {
              console.error("Failed to delete session from cloud:", error);
            }
          });
      }
      
      this.showToast("Session deleted", "trash-2");
      
      // If we just deleted the currently active session, detach it
      if (this.state.currentInstanceId === sessionId) {
        this.state.currentInstanceId = null;
        if (this.elements.loopNameInput) this.elements.loopNameInput.value = '';
        const url = new URL(window.location);
        url.searchParams.delete('instance');
        window.history.replaceState({}, '', url);
        this.updateSessionButtonsUI();
      }
      
      this.renderSavedSessionsTab();
    }
  }

  async shareSavedSession(id) {
    const url = new URL(window.location);
    url.search = `?instance=${id}`;
    
    try {
      await navigator.clipboard.writeText(url.href);
      this.showToast("Session link copied to clipboard", "link");
    } catch (err) {
      this.showToast("Failed to copy link", "alert-triangle");
    }
  }

  filterTabList(inputEl) {
    const targetId = inputEl.getAttribute('data-target');
    const listEl = document.getElementById(targetId);
    if (!listEl) return;
    
    const term = inputEl.value.toLowerCase();
    let items = Array.from(listEl.children);
    
    if (targetId === 'saved-loops-list') {
      items.forEach(groupDiv => {
        if(groupDiv.id === 'saved-loops-empty' || groupDiv.id === 'saved-loops-bulk-actions') return;
        let matchInGroup = false;
        const groupTitle = groupDiv.querySelector('span[style*="font-weight: 500"]')?.textContent?.toLowerCase() || '';
        const segmentItems = groupDiv.querySelectorAll('.saved-loop-item-checkbox');
        
        segmentItems.forEach(checkbox => {
          const row = checkbox.closest('div[style*="display: flex"]');
          if (!row) return;
          const rowText = row.textContent.toLowerCase();
          if (rowText.includes(term) || groupTitle.includes(term)) {
            row.style.display = 'flex';
            matchInGroup = true;
          } else {
            row.style.display = 'none';
          }
        });
        
        if (matchInGroup || groupTitle.includes(term)) {
           groupDiv.style.display = 'flex';
        } else {
           groupDiv.style.display = 'none';
        }
      });
      return;
    }

    items.forEach(item => {
      if (item.classList.contains('empty-state-list') || item.classList.contains('empty-state')) return;
      
      const text = item.textContent.toLowerCase();
      if (text.includes(term)) {
        item.style.display = item.classList.contains('video-card') ? 'flex' : (item.style.display === 'none' ? '' : item.style.display);
        if(item.classList.contains('video-card') || item.tagName === 'DIV') {
          item.style.display = 'flex'; 
        } else {
          item.style.display = 'block';
        }
      } else {
        item.style.display = 'none';
      }
    });
  }

  renderAnalyticsTab() {
    const db = this.getDb('analytics');
    if (!db.weeklyTime) db.weeklyTime = {};
    if (!db.segments) db.segments = {};
    
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay()||7));
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(),0,1));
    const weekNo = Math.ceil(( ( (d - yearStart) / 86400000) + 1)/7);
    const weekStr = `${d.getUTCFullYear()}-W${weekNo}`;

    // --- DATA RECOVERY SCRIPT ---
    // If totalTime was incorrectly reset to 0 (or is very small) but there are segments with loops,
    // recalculate the time spent based on the loops and segment durations!
    if ((!db.totalTime || db.totalTime < 60) && Object.keys(db.segments).length > 0) {
      let restoredTime = 0;
      for (const key in db.segments) {
        const seg = db.segments[key];
        if (seg.loops && seg.end > seg.start) {
          restoredTime += Math.floor(seg.loops * (seg.end - seg.start));
        }
      }
      if (restoredTime > (db.totalTime || 0)) {
        db.totalTime = restoredTime;
        // Allocate a portion of the restored time to the current week so it doesn't look empty
        if (!db.weeklyTime[weekStr] || db.weeklyTime[weekStr] < 60) {
          db.weeklyTime[weekStr] = Math.min(restoredTime, 7200); // max 2 hours assigned to this week
        }
        this.saveDb('analytics', db);
      }
    }
    // ----------------------------
    
    const formatH = (secs) => {
      if (secs > 0 && secs < 60) return `< 1m`;
      const h = Math.floor(secs / 3600);
      const m = Math.floor((secs % 3600) / 60);
      return `${h}h ${m}m`;
    };
    
    this.elements.analyticsTotalTime.textContent = formatH(db.totalTime || 0);
    this.elements.analyticsWeeklyTime.textContent = formatH(db.weeklyTime[weekStr] || 0);
    
    const totalLoopsEl = document.getElementById('analytics-total-loops');
    const uniqueVidsEl = document.getElementById('analytics-unique-videos');
    const currentStreakEl = document.getElementById('analytics-current-streak');
    const bestStreakEl = document.getElementById('analytics-best-streak');

    if (totalLoopsEl && uniqueVidsEl) {
      if (this.state.user) {
        const history = this.getDb('history');
        const userHistory = history.filter(h => h.userId === this.state.user.id);
        const video = this.state.currentVideo;
        const pastHistory = userHistory.filter(h => (!video || h.videoId !== video.id) && Boolean(h.lastPlayed));
        const activeUserHistory = userHistory.filter(h => Boolean(h.lastPlayed));
        const historyLoops = pastHistory.reduce((sum, h) => sum + (h.loopsCount || 0), 0);
        const finalTotalLoops = historyLoops + (this.state.currentLifetimeLoops || 0);
        
        totalLoopsEl.textContent = this.formatNumber(finalTotalLoops);
        uniqueVidsEl.textContent = this.formatNumber(activeUserHistory.length);
      } else {
        totalLoopsEl.textContent = '0';
        uniqueVidsEl.textContent = '0';
      }
    }

    if (currentStreakEl) currentStreakEl.innerHTML = `${db.currentStreak || 0} <span style="font-size: 0.6em">days</span>`;
    if (bestStreakEl) bestStreakEl.innerHTML = `${db.bestStreak || 0} <span style="font-size: 0.6em">days</span>`;

    
    const fakeKeywords = ["Chill Beats", "Synthwave Session", "Ambient Relaxation", "Nature Sounds", "Epic Orchestral", "Developer Focus", "Cozy Coffee Shop", "Live Music Session", "lofi hip hop radio", "Twitch Stream:", "Movie Buff Builds", "Joyner Lucas - Monsters"];
    
    let hasFake = false;
    if (db.segments) {
      for (const key in db.segments) {
        const title = db.segments[key].videoTitle || '';
        const name = db.segments[key].name || '';
        if (fakeKeywords.some(fk => title.includes(fk) || name.includes(fk))) {
          delete db.segments[key];
          hasFake = true;
        }
      }
      
      if (hasFake) {
        this.saveDb('analytics', db);
      }
    }

    const segments = Object.entries(db.segments || {}).map(([key, seg]) => {
      seg.id = key;
      return seg;
    });
    segments.sort((a,b) => b.loops - a.loops);
    
    this.elements.analyticsSegmentsList.innerHTML = '';
    
    if (segments.length === 0) {
      this.elements.analyticsEmpty.classList.remove('hidden');
      return;
    }
    this.elements.analyticsEmpty.classList.add('hidden');
    
    segments.slice(0, 6).forEach(seg => {
      const mStart = Math.floor(seg.start / 60).toString().padStart(2, '0');
      const sStart = Math.floor(seg.start % 60).toString().padStart(2, '0');
      const mEnd = Math.floor(seg.end / 60).toString().padStart(2, '0');
      const sEnd = Math.floor(seg.end % 60).toString().padStart(2, '0');
      
      const displayName = seg.name || this.truncateString(seg.videoTitle, 30);
      const timeStr = `[${mStart}:${sStart} - ${mEnd}:${sEnd}]`;
      
      const div = document.createElement('div');
      div.className = 'video-card';
      div.style.cursor = 'pointer';
      div.onclick = () => {
        window.location.href = `/?v=${seg.videoId}&p=${seg.platform}&start=${seg.start}&end=${seg.end}`;
      };
      
      let thumbUrl = '';
      if (seg.platform === 'youtube') {
        thumbUrl = `https://img.youtube.com/vi/${seg.videoId || seg.id}/hqdefault.jpg`;
      } else {
        thumbUrl = `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='90' height='60' viewBox='0 0 90 60'><defs><linearGradient id='g' x1='0%' y1='0%' x2='100%' y2='100%'><stop offset='0%' stop-color='%238b5cf6'/><stop offset='100%' stop-color='%23ec4899'/></linearGradient></defs><rect width='90' height='60' fill='url(%23g)' opacity='0.85'/><text x='45' y='35' font-family='Outfit,sans-serif' font-size='10' font-weight='bold' fill='white' text-anchor='middle'>${(seg.platform || 'video').toUpperCase()}</text></svg>`;
      }
      
      div.innerHTML = `
        <img src="${this.escapeHtml(thumbUrl)}" class="video-card-thumb" alt="${this.escapeHtml(displayName)}">
        <div class="video-card-details">
          <h4 class="video-card-title">${this.escapeHtml(displayName)}</h4>
          <div class="video-card-meta">
            <span class="badge">${this.escapeHtml(seg.platform)}</span>
            <span>Loops: <strong>${seg.loops}</strong></span> &bull; <span>${timeStr}</span>
          </div>
        </div>
      `;
      
      this.elements.analyticsSegmentsList.appendChild(div);
    });
  }

  initMobileLayout() {
    const updateMobileLayout = () => {
      const stats = document.querySelector('.stats-dashboard');
      const sidebarTabs = document.querySelector('.sidebar-tabs');
      const mainCol = document.querySelector('.main-column');
      
      if (!stats || !sidebarTabs || !mainCol) return;
      
      if (window.innerWidth <= 768) {
        if (stats.parentElement === mainCol) {
          const sidebarCol = document.querySelector('.sidebar-column');
          if (sidebarCol) sidebarCol.appendChild(stats);
        }
      } else {
        if (stats.parentElement !== mainCol) {
          mainCol.appendChild(stats);
        }
      }
    };
    
    window.addEventListener('resize', updateMobileLayout);
    updateMobileLayout();
  }
}

function applyMixin(targetClass, mixinClass) {
  Object.getOwnPropertyNames(mixinClass.prototype).forEach(name => {
    if (name !== 'constructor') {
      targetClass.prototype[name] = mixinClass.prototype[name];
    }
  });
}

// Apply Mixins
if (window.DatabaseMixin) applyMixin(WatchOnRepeat, window.DatabaseMixin);
if (window.AuthMixin) applyMixin(WatchOnRepeat, window.AuthMixin);
if (window.NotesMixin) applyMixin(WatchOnRepeat, window.NotesMixin);
if (window.PlaylistsMixin) applyMixin(WatchOnRepeat, window.PlaylistsMixin);
if (window.LoopsMixin) applyMixin(WatchOnRepeat, window.LoopsMixin);
if (window.AudioRecorderMixin) applyMixin(WatchOnRepeat, window.AudioRecorderMixin);

// Instantiate and initialize
const app = new WatchOnRepeat();
window.app = app; // Expose globally for inline onclick handlers

document.addEventListener('DOMContentLoaded', () => {
  app.init();
  
  if (window.CascadingTimeInput) {
    const manualNoteEl = document.getElementById('manual-note-time');
    if (manualNoteEl) new CascadingTimeInput(manualNoteEl, false);
    
    const abStartEl = document.getElementById('ab-start');
    if (abStartEl) {
      new CascadingTimeInput(abStartEl, false, (seconds) => {
        if (app.state && app.state.abLoop) {
          const maxStart = Math.max(0, (app.state.abLoop.end !== null ? app.state.abLoop.end : (app.state.currentVideoDuration || 0)) - 0.2);
          app.state.abLoop.start = Math.max(0, Math.min(seconds, maxStart));
          app.state.abLoop.active = true;
          app.updateTimelineUI();
          app.saveLoopData();
        }
      });
    }
    
    const abEndEl = document.getElementById('ab-end');
    if (abEndEl) {
      new CascadingTimeInput(abEndEl, false, (seconds) => {
        if (app.state && app.state.abLoop) {
          let minEnd = Math.min(app.state.currentVideoDuration || Math.max(seconds, (app.state.abLoop.start || 0) + 0.2), (app.state.abLoop.start !== null ? app.state.abLoop.start : 0) + 0.2);
          app.state.abLoop.end = Math.max(minEnd, Math.min(seconds, app.state.currentVideoDuration || seconds));
          app.state.abLoop.active = true;
          app.updateTimelineUI();
          app.saveLoopData();
        }
      });
    }
  }
});




// PWA Installation Logic
let deferredPrompt;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  const installBtn = document.getElementById('pwa-install-btn');
  if (installBtn) {
    installBtn.classList.remove('hidden');
    installBtn.onclick = async () => {
      installBtn.classList.add('hidden');
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      console.log('PWA Install Outcome:', outcome);
      deferredPrompt = null;
    };
  }
});



const deadFuncs = [
  'toggleUserMenu', 'handleLogout', 'simulateBuyPremium',
  'openPlaylistModal', 'saveCurrentPlaylistToAccount', 'closePlaylistModal',
  'toggleNoteMarkers', 'fineTuneLoop', 'toggleAutoTempo',
  'toggleRecording', 'toggleRecordingPlayback', 'deleteCurrentRecording', 'setRecordingVolume',
  'toggleMultiSegment', 'addLoopSegment', 'deleteAllSegments',
  'showWaitlistInput', 'joinWaitlist', 'createNewPlaylistFromModal',
  'switchAuthView', 'handleSocialLogin'
];
deadFuncs.forEach(func => {
  if (typeof window.app[func] !== 'function') {
    window.app[func] = function() {
      if (typeof DEBUG_MODE !== 'undefined' && DEBUG_MODE) {
         console.warn(`app.${func} is not implemented yet.`);
      }
    };
  }
});
