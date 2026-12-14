class DatabaseMixin {
  // LOCALSTORAGE DATABASE
  // ==========================================
  
  initDatabase() {
    if (!localStorage.getItem('wor_users')) {
      localStorage.setItem('wor_users', JSON.stringify([]));
    }
    if (!localStorage.getItem('wor_favorites')) {
      localStorage.setItem('wor_favorites', JSON.stringify([]));
    }
    if (!localStorage.getItem('wor_history')) {
      localStorage.setItem('wor_history', JSON.stringify([]));
    }
    if (!localStorage.getItem('wor_notes')) {
      localStorage.setItem('wor_notes', JSON.stringify({}));
    }
    if (!localStorage.getItem('wor_analytics')) {
      localStorage.setItem('wor_analytics', JSON.stringify({
        totalTime: 0,
        weeklyTime: {},
        segments: {}
      }));
    }
    if (!localStorage.getItem('wor_instances')) {
      localStorage.setItem('wor_instances', JSON.stringify({}));
    }
    
    // Global stats are now fetched exclusively from Supabase

    // Session is handled by Supabase
  }

  getDb(key) {
    const isObjectDb = ['shortcuts', 'analytics', 'notes', 'playback_progress', 'instances'].includes(key);
    const defaultVal = isObjectDb ? '{}' : '[]';
    let parsed;
    try {
      parsed = JSON.parse(localStorage.getItem('wor_' + key) || defaultVal);
    } catch (e) {
      console.warn(`Corrupted localStorage key wor_${key}, resetting.`);
      parsed = JSON.parse(defaultVal);
    }
    if (isObjectDb && Array.isArray(parsed)) {
      parsed = {};
    }
    return parsed;
  }

  saveDb(key, data) {
    try {
      if (key === 'playlists' && Array.isArray(data)) {
        this._playlistMutationEpoch = (this._playlistMutationEpoch || 0) + 1;
        try {
          const prevList = JSON.parse(localStorage.getItem('wor_playlists') || '[]');
          const prevMap = new Map(Array.isArray(prevList) ? prevList.map(p => [p.id, JSON.stringify(p)]) : []);
          const dirtyIds = new Set(JSON.parse(localStorage.getItem('wor_dirty_playlist_ids') || '[]'));
          const deletedIds = new Set(JSON.parse(localStorage.getItem('wor_deleted_playlists') || '[]'));
          const nextIds = new Set();
          data.forEach(p => {
            if (!p || !p.id) return;
            nextIds.add(p.id);
            deletedIds.delete(p.id);
            if (!prevMap.has(p.id) || prevMap.get(p.id) !== JSON.stringify(p)) {
              dirtyIds.add(p.id);
            }
          });
          if (Array.isArray(prevList)) {
            prevList.forEach(p => {
              if (p && p.id && !nextIds.has(p.id) && (!this.state.user || p.userId === this.state.user.id)) {
                deletedIds.add(p.id);
                dirtyIds.delete(p.id);
              }
            });
          }
          localStorage.setItem('wor_dirty_playlist_ids', JSON.stringify(Array.from(dirtyIds)));
          localStorage.setItem('wor_deleted_playlists', JSON.stringify(Array.from(deletedIds)));
        } catch (trackErr) { /* ignore storage parse issues */ }
      }
      localStorage.setItem('wor_' + key, JSON.stringify(data));
      if (key === 'playlists') {
        localStorage.setItem('wor_playlists_dirty', 'true');
      }
    } catch (e) {
      console.warn(`Failed to save wor_${key} to localStorage (quota exceeded?):`, e);
      return;
    }
    
    if (key === 'analytics') {
      if (this._analyticsTimeout) clearTimeout(this._analyticsTimeout);
      this._analyticsTimeout = setTimeout(() => {
        this.pushToSupabase(key, data);
      }, 5000);
    } else {
      this.pushToSupabase(key, data);
    }
  }

  async syncFromSupabase() {
    if (!this.state.user || !window.supabaseClient) return;
    
    const safeParse = (raw, fallback) => {
      try {
        const parsed = JSON.parse(raw);
        return parsed !== null && parsed !== undefined ? parsed : fallback;
      } catch (e) {
        return fallback;
      }
    };

    try {
      let needsPlaylistPush = false;
      const { data: playlists, error: playlistsError } = await supabaseClient.from('playlists').select('*').eq('user_id', this.state.user.id);
      if (playlistsError) {
        console.error("Playlists sync error:", playlistsError);
      } else if (playlists) {
        const cloudPlaylists = playlists.map(p => ({
          id: p.id, userId: p.user_id, name: p.name, videos: Array.isArray(p.videos) ? p.videos : [], isPublic: p.is_public,
          createdAt: p.created_at, updatedAt: p.updated_at
        }));
        const isDirty = localStorage.getItem('wor_playlists_dirty') === 'true';
        const needsReconcile = !localStorage.getItem('wor_playlists_reconciled_v2');
        const existingAll = safeParse(localStorage.getItem('wor_playlists') || '[]', []);
        const otherUsersPlaylists = Array.isArray(existingAll) ? existingAll.filter(p => p.userId && p.userId !== this.state.user.id) : [];

        if (isDirty || needsReconcile) {
          const deletedIds = new Set(safeParse(localStorage.getItem('wor_deleted_playlists') || '[]', []));
          const dirtyIds = new Set(safeParse(localStorage.getItem('wor_dirty_playlist_ids') || '[]', []));
          const localUserPlaylists = Array.isArray(existingAll) ? existingAll.filter(p => p.userId === this.state.user.id) : [];
          const mergedMap = new Map();
          cloudPlaylists.forEach(cp => {
            if (!deletedIds.has(cp.id)) mergedMap.set(cp.id, cp);
          });
          localUserPlaylists.forEach(lp => {
            if (!lp || !lp.id || deletedIds.has(lp.id)) return;
            const cp = mergedMap.get(lp.id);
            if (!cp) {
              mergedMap.set(lp.id, lp);
              dirtyIds.add(lp.id);
              needsPlaylistPush = true;
            } else {
              const localTime = new Date(lp.updatedAt || lp.createdAt || 0).getTime();
              const cloudTime = new Date(cp.updatedAt || cp.createdAt || 0).getTime();
              if (dirtyIds.has(lp.id) || (isDirty && localTime >= cloudTime)) {
                if (dirtyIds.has(lp.id) && cloudTime >= localTime) {
                  lp.updatedAt = new Date(Math.max(Date.now(), cloudTime + 1000)).toISOString();
                }
                mergedMap.set(lp.id, lp);
                needsPlaylistPush = true;
              }
            }
          });
          if (deletedIds.size > 0) needsPlaylistPush = true;
          if (needsPlaylistPush) {
            localStorage.setItem('wor_dirty_playlist_ids', JSON.stringify(Array.from(dirtyIds)));
            localStorage.setItem('wor_playlists_dirty', 'true');
          } else {
            localStorage.setItem('wor_playlists_reconciled_v2', '1');
          }
          localStorage.setItem('wor_playlists', JSON.stringify([...otherUsersPlaylists, ...Array.from(mergedMap.values())]));
        } else {
          localStorage.setItem('wor_playlists', JSON.stringify([...otherUsersPlaylists, ...cloudPlaylists]));
        }
        this._playlistsHydrated = true;
        if (this.state.activeTab === 'playlists') this.renderPlaylistsTab();
        if (needsPlaylistPush || localStorage.getItem('wor_playlists_dirty') === 'true') {
          await this.pushToSupabase('playlists', this.getDb('playlists'));
        }
      }
      
      const { data: notes, error: notesError } = await supabaseClient.from('notes').select('*').eq('user_id', this.state.user.id);
      if (notesError) {
        console.error("Notes sync error:", notesError);
      } else if (notes) {
        const cloudNotes = {};
        notes.forEach(n => {
          const vId = `${n.platform}_${n.video_id}`;
          if (!cloudNotes[vId]) cloudNotes[vId] = [];
          cloudNotes[vId].push({
            id: n.id, userId: n.user_id, text: n.text, transcript: n.transcript || null,
            time: n.timestamp, timestamp: n.timestamp, timestampFormatted: n.timestamp_formatted
          });
        });
        // Merge: cloud notes take priority, but preserve local __titles AND session UUIDs
        const existingNotes = JSON.parse(localStorage.getItem('wor_notes') || '{}');
        if (existingNotes.__titles) cloudNotes.__titles = existingNotes.__titles;
        
        const validPlatforms = ['youtube', 'vimeo', 'dailymotion', 'soundcloud', 'twitch', 'facebook', 'mixcloud', 'wistia'];
        for (const key of Object.keys(existingNotes)) {
          if (key !== '__titles' && !validPlatforms.includes(key.split('_')[0])) {
            cloudNotes[key] = existingNotes[key]; // Preserve session notes
          }
        }
        
        localStorage.setItem('wor_notes', JSON.stringify(cloudNotes));
      }
      // If notes is empty/null, do NOT overwrite local notes — they may just not have synced yet
      
      const { data: settings } = await supabaseClient.from('user_settings').select('*').eq('user_id', this.state.user.id).single();
      if (settings) {
        localStorage.setItem('wor_shortcuts', JSON.stringify(settings.shortcuts || {}));
        localStorage.setItem('wor_analytics', JSON.stringify(settings.analytics || {"totalTime":0,"segments":{}}));
      }

      const { data: instances } = await supabaseClient.from('video_instances').select('*').eq('user_id', this.state.user.id);
      if (instances) {
        const localInstances = JSON.parse(localStorage.getItem('wor_instances') || '{}');
        const localNotes = JSON.parse(localStorage.getItem('wor_notes') || '{}');
        let notesUpdated = false;
        
        instances.forEach(inst => {
          localInstances[inst.id] = {
            id: inst.id,
            videoId: inst.video_id,
            platform: inst.platform,
            title: inst.video_title,
            settings: inst.settings,
            userId: inst.user_id,
            createdAt: inst.created_at,
            updatedAt: inst.updated_at
          };
          
          // Seed local notes database with session notes so they appear in Active Notes summary
          if (inst.settings && inst.settings.notes && Array.isArray(inst.settings.notes)) {
             localNotes[inst.id] = inst.settings.notes;
             notesUpdated = true;
          }
        });
        localStorage.setItem('wor_instances', JSON.stringify(localInstances));
        if (notesUpdated) {
          localStorage.setItem('wor_notes', JSON.stringify(localNotes));
        }
      }

      const { data: fullHistory } = await supabaseClient.from('user_history').select('*').eq('user_id', this.state.user.id);
      if (fullHistory) {
        const localHistory = fullHistory.map(h => ({
          videoId: h.video_id, platform: h.platform, title: h.title,
          userId: h.user_id, loopsCount: h.loops_count, lastPlayed: h.last_played,
          timestamp: new Date(h.last_played).getTime()
        }));
        
        const existingHistory = JSON.parse(localStorage.getItem('wor_history') || '[]');
        const otherUsersHistory = existingHistory.filter(h => h.userId !== this.state.user.id);
        localStorage.setItem('wor_history', JSON.stringify([...otherUsersHistory, ...localHistory]));
        
        // Sync playback_progress and legacy notes_data
        let progressDb = JSON.parse(localStorage.getItem('wor_playback_progress') || '{}');
        let localNotes = JSON.parse(localStorage.getItem('wor_notes') || '{}');
        let progressUpdated = false;
        let notesUpdatedFromHistory = false;

        // Also sync any saved_loop_data (A-B timestamps) attached to their history
        const savedLoops = JSON.parse(localStorage.getItem('wor_saved_loops') || '{}');
        let loopsUpdated = false;
        fullHistory.forEach(h => {
          if (h.saved_loop_data) {
            savedLoops[h.video_id] = h.saved_loop_data;
            loopsUpdated = true;
          }
          if (h.notes_data) {
            const vId = `${h.platform}_${h.video_id}`;
            localNotes[vId] = h.notes_data;
            notesUpdatedFromHistory = true;
          }
          if (h.last_timestamp > 0 && h.duration > 0) {
            const existing = progressDb[h.video_id];
            const cloudTime = new Date(h.last_played || 0).getTime();
            if (!existing || cloudTime > (existing.ts || 0)) {
               progressDb[h.video_id] = { t: h.last_timestamp, d: h.duration, ts: cloudTime };
               progressUpdated = true;
            }
          }
        });
        if (loopsUpdated) {
          localStorage.setItem('wor_saved_loops', JSON.stringify(savedLoops));
          // If the currently playing video got synced, reload its timestamps!
          if (this.state.currentVideo && savedLoops[this.state.currentVideo.id]) {
            this.loadLoopData(this.state.currentVideo.id);
          }
        }
        if (progressUpdated) {
          localStorage.setItem('wor_playback_progress', JSON.stringify(progressDb));
        }
        if (notesUpdatedFromHistory) {
          localStorage.setItem('wor_notes', JSON.stringify(localNotes));
        }

        const localFavs = fullHistory.filter(h => h.is_favorite).map(h => ({
          id: 'fav_' + h.video_id, userId: h.user_id, videoId: h.video_id,
          platform: h.platform, title: h.title, timestamp: h.last_played
        }));
        localStorage.setItem('wor_favorites', JSON.stringify(localFavs));
      }
      
      this.state.isSyncedFromSupabase = true;

      if (this.state.activeTab === 'playlists') this.renderPlaylistsTab();
      if (!this.state.activeNativePlaylistId && (!this.state.playlistQueue || this.state.playlistQueue.length === 0)) {
        try {
          const savedNativePlId = sessionStorage.getItem('wor_active_playlist_id');
          if (savedNativePlId && this.state.currentVideo) {
            const savedPl = this.getDb('playlists').find(pl => pl.id === savedNativePlId);
            if (savedPl && Array.isArray(savedPl.videos) && savedPl.videos.some(v => (v.videoId || v.id) === this.state.currentVideo.id)) {
              this.state.activeNativePlaylistId = savedNativePlId;
            }
          }
        } catch (e) { /* ignore */ }
      }
      if (this.state.activeNativePlaylistId && typeof this.syncActiveNativePlaylistQueue === 'function') {
        this.syncActiveNativePlaylistQueue(this.state.activeNativePlaylistId);
      }
      if (typeof this.updatePlaylistButtonUI === 'function') this.updatePlaylistButtonUI();
      if (this.state.activeTab === 'notes') this.renderNotes();
      this.updateFavoriteButtonUI();

      if (needsPlaylistPush || localStorage.getItem('wor_playlists_dirty') === 'true') {
        await this.pushToSupabase('playlists', this.getDb('playlists'));
      }
    } catch (err) {
      console.error("Error syncing from Supabase:", err);
      this.state.isSyncedFromSupabase = true;
      if (localStorage.getItem('wor_playlists_dirty') === 'true') {
        await this.pushToSupabase('playlists', this.getDb('playlists'));
      }
    }
  }

  async refreshPlaylistsFromCloud() {
    if (!this.state.user || !window.supabaseClient) return;
    const now = Date.now();
    if (this._lastPlaylistCloudRefresh && (now - this._lastPlaylistCloudRefresh) < 3000) return;
    this._lastPlaylistCloudRefresh = now;
    try {
      const needsReconcile = !localStorage.getItem('wor_playlists_reconciled_v2');
      if (needsReconcile) {
        const existingLocal = this.getDb('playlists');
        const userLocal = Array.isArray(existingLocal) ? existingLocal.filter(p => p && p.id && p.userId === this.state.user.id) : [];
        if (userLocal.length > 0) {
          localStorage.setItem('wor_playlists_dirty', 'true');
        } else {
          localStorage.setItem('wor_playlists_reconciled_v2', '1');
        }
      }
      if (localStorage.getItem('wor_playlists_dirty') === 'true') {
        if (this.state.isSyncedFromSupabase || this._playlistsHydrated) {
          await this.pushToSupabase('playlists', this.getDb('playlists'));
        }
        return;
      }
      const fetchEpoch = this._playlistMutationEpoch || 0;
      const { data: playlists, error } = await supabaseClient.from('playlists').select('*').eq('user_id', this.state.user.id);
      if (error || !playlists || localStorage.getItem('wor_playlists_dirty') === 'true' || (this._playlistMutationEpoch || 0) !== fetchEpoch) return;
      const cloudPlaylists = playlists.map(p => ({
        id: p.id, userId: p.user_id, name: p.name, videos: Array.isArray(p.videos) ? p.videos : [], isPublic: p.is_public,
        createdAt: p.created_at, updatedAt: p.updated_at
      }));
      const existingAll = this.getDb('playlists');
      const otherUsersPlaylists = Array.isArray(existingAll) ? existingAll.filter(p => p.userId && p.userId !== this.state.user.id) : [];
      localStorage.setItem('wor_playlists', JSON.stringify([...otherUsersPlaylists, ...cloudPlaylists]));
      if (typeof this.updatePlaylistButtonUI === 'function') this.updatePlaylistButtonUI();
      if (this.state.activeTab === 'playlists') this.renderPlaylistsTab();
      if (!this.state.activeNativePlaylistId && (!this.state.playlistQueue || this.state.playlistQueue.length === 0)) {
        try {
          const savedNativePlId = sessionStorage.getItem('wor_active_playlist_id');
          if (savedNativePlId && this.state.currentVideo) {
            const savedPl = this.getDb('playlists').find(pl => pl.id === savedNativePlId);
            if (savedPl && Array.isArray(savedPl.videos) && savedPl.videos.some(v => (v.videoId || v.id) === this.state.currentVideo.id)) {
              this.state.activeNativePlaylistId = savedNativePlId;
            }
          }
        } catch (e) { /* ignore */ }
      }
      if (this.state.activeNativePlaylistId && typeof this.syncActiveNativePlaylistQueue === 'function') {
        this.syncActiveNativePlaylistQueue(this.state.activeNativePlaylistId);
      }
      if (typeof this.updatePlaylistButtonUI === 'function') this.updatePlaylistButtonUI();
    } catch (e) {
      console.warn("Failed to refresh playlists from cloud:", e);
    }
  }

  async pushToSupabase(key, data) {
    const canPushKey = this.state.isSyncedFromSupabase || (key === 'playlists' && this._playlistsHydrated);
    if (!this.state.user || !window.supabaseClient || !canPushKey) return;
    try {
      if (key === 'playlists') {
        this._playlistPushChain = (this._playlistPushChain || Promise.resolve()).then(async () => {
          if (!this.state.user || !window.supabaseClient) return;
          const pushEpoch = this._playlistMutationEpoch || 0;
          const latestPlaylists = this.getDb('playlists');
          const userPlaylists = latestPlaylists.filter(p => p.userId === this.state.user.id);

          const runSync = async () => {
            const safeParseArr = (raw) => {
              try {
                const parsed = JSON.parse(raw || '[]');
                return Array.isArray(parsed) ? parsed : [];
              } catch (e) {
                return [];
              }
            };
            const explicitDeletedIds = new Set(safeParseArr(localStorage.getItem('wor_deleted_playlists')));
            const dirtyIds = new Set(safeParseArr(localStorage.getItem('wor_dirty_playlist_ids')));

            const { data: serverPlaylists, error: selectErr } = await supabaseClient.from('playlists').select('id, user_id, name, videos, is_public, created_at, updated_at').eq('user_id', this.state.user.id);
            if (selectErr) return selectErr;
            const serverMap = new Map((serverPlaylists || []).map(sp => [sp.id, sp]));

            if (serverPlaylists) {
              // ONLY delete playlists explicitly deleted on this device — never wipe playlists created on another device!
              const toDelete = serverPlaylists.filter(p => explicitDeletedIds.has(p.id)).map(p => p.id);
              if (toDelete.length > 0) {
                const { error: delErr } = await supabaseClient.from('playlists').delete().eq('user_id', this.state.user.id).in('id', toDelete);
                if (delErr) return delErr;
                toDelete.forEach(id => serverMap.delete(id));
              }

              // Pull-merge any remote playlists created/updated on another device into localStorage without bumping mutation epoch
              const localMap = new Map(userPlaylists.map(p => [p.id, p]));
              let pulledRemoteChanges = false;
              serverPlaylists.forEach(sp => {
                if (explicitDeletedIds.has(sp.id)) return;
                const mappedRemote = {
                  id: sp.id,
                  userId: sp.user_id || this.state.user.id,
                  name: sp.name,
                  videos: Array.isArray(sp.videos) ? sp.videos : [],
                  isPublic: sp.is_public,
                  createdAt: sp.created_at,
                  updatedAt: sp.updated_at
                };
                if (!localMap.has(sp.id)) {
                  userPlaylists.push(mappedRemote);
                  pulledRemoteChanges = true;
                } else if (!dirtyIds.has(sp.id)) {
                  const lp = localMap.get(sp.id);
                  const localTime = new Date(lp.updatedAt || lp.createdAt || 0).getTime();
                  const remoteTime = new Date(sp.updated_at || sp.created_at || 0).getTime();
                  if (remoteTime > localTime || JSON.stringify(lp.videos || []) !== JSON.stringify(mappedRemote.videos)) {
                    Object.assign(lp, mappedRemote);
                    pulledRemoteChanges = true;
                  }
                }
              });
              if (pulledRemoteChanges && (this._playlistMutationEpoch || 0) === pushEpoch) {
                const otherUsers = latestPlaylists.filter(p => p.userId && p.userId !== this.state.user.id);
                localStorage.setItem('wor_playlists', JSON.stringify([...otherUsers, ...userPlaylists]));
                if (typeof this.updatePlaylistButtonUI === 'function') this.updatePlaylistButtonUI();
                if (this.state.activeTab === 'playlists') this.renderPlaylistsTab();
                if (this.state.activeNativePlaylistId && typeof this.syncActiveNativePlaylistQueue === 'function') {
                  this.syncActiveNativePlaylistQueue(this.state.activeNativePlaylistId);
                }
              }
            }

            if (userPlaylists.length > 0) {
              const toSafeIso = (val, fallback) => {
                if (!val) return fallback;
                const d = new Date(val);
                return isNaN(d.getTime()) ? fallback : d.toISOString();
              };
              const nowFallback = new Date().toISOString();
              const rows = userPlaylists.map(p => {
                const createdIso = toSafeIso(p.createdAt, nowFallback);
                const updatedIso = toSafeIso(p.updatedAt, createdIso);
                return {
                  id: p.id,
                  user_id: p.userId,
                  name: p.name,
                  videos: Array.isArray(p.videos) ? p.videos : [],
                  is_public: p.isPublic || false,
                  updated_at: updatedIso
                };
              });
              const toInsert = rows.filter(r => !serverMap.has(r.id) && !explicitDeletedIds.has(r.id));
              const toUpdate = rows.filter(r => {
                if (!serverMap.has(r.id) || explicitDeletedIds.has(r.id)) return false;
                if (dirtyIds.size > 0 && !dirtyIds.has(r.id)) return false;
                const sp = serverMap.get(r.id);
                if (!sp) return true;
                const contentChanged = r.name !== sp.name ||
                  Boolean(r.is_public) !== Boolean(sp.is_public) ||
                  JSON.stringify(r.videos) !== JSON.stringify(Array.isArray(sp.videos) ? sp.videos : []);
                if (contentChanged) return true;
                if (!sp.updated_at) return true;
                return new Date(r.updated_at).getTime() !== new Date(sp.updated_at).getTime();
              });
              if (toInsert.length > 0) {
                const { data: insertedRows, error: insertErr } = await supabaseClient.from('playlists').insert(toInsert).select('id');
                if (insertErr) return insertErr;
                if (!insertedRows || insertedRows.length === 0) return new Error('Playlist insert affected 0 rows');
              }
              for (const r of toUpdate) {
                const { data: updatedRows, error: updateErr } = await supabaseClient.from('playlists')
                  .update({
                    name: r.name,
                    videos: r.videos,
                    is_public: r.is_public,
                    updated_at: r.updated_at
                  })
                  .eq('id', r.id)
                  .eq('user_id', r.user_id)
                  .select('id');
                if (updateErr) return updateErr;
                if (!updatedRows || updatedRows.length === 0) {
                  const { data: upsertedRows, error: upsertErr } = await supabaseClient.from('playlists')
                    .upsert(r)
                    .select('id');
                  if (!upsertErr && upsertedRows && upsertedRows.length > 0) continue;
                  if (upsertErr && upsertErr.code !== '42501') return upsertErr;
                  const { data: deletedRows, error: delFallbackErr } = await supabaseClient.from('playlists')
                    .delete()
                    .eq('id', r.id)
                    .eq('user_id', r.user_id)
                    .select('id');
                  if (delFallbackErr || !deletedRows || deletedRows.length === 0) {
                    return upsertErr || delFallbackErr || new Error('Playlist update affected 0 rows (check Supabase UPDATE/DELETE RLS policies)');
                  }
                  const { data: reInserted, error: insFallbackErr } = await supabaseClient.from('playlists')
                    .insert([r])
                    .select('id');
                  if (insFallbackErr) return insFallbackErr;
                  if (!reInserted || reInserted.length === 0) {
                    return new Error('Playlist re-insert affected 0 rows');
                  }
                }
              }
            }
            return null;
          };

          let authExpiredAfterRefresh = false;
          let syncError = await runSync();
          if (syncError) {
            const msg = (syncError.message || '').toLowerCase();
            if (syncError.code === 'PGRST301' || msg.includes('jwt') || msg.includes('expired')) {
              try {
                const { data: refreshData, error: refreshErr } = await supabaseClient.auth.refreshSession();
                if (!refreshErr && refreshData && refreshData.session) {
                  syncError = await runSync();
                } else {
                  authExpiredAfterRefresh = true;
                }
              } catch (refreshErr) {
                authExpiredAfterRefresh = true;
                console.warn("Session refresh before playlist retry failed:", refreshErr);
              }
            }
          }

          if (!syncError) {
            localStorage.setItem('wor_playlists_reconciled_v2', '1');
            if ((this._playlistMutationEpoch || 0) === pushEpoch) {
              localStorage.removeItem('wor_playlists_dirty');
              localStorage.removeItem('wor_dirty_playlist_ids');
              localStorage.removeItem('wor_deleted_playlists');
            }
          } else {
            const errMsg = (syncError.message || '').toLowerCase();
            const isPaywallLimit = errMsg.includes('limit') ||
              (this.getUserTier() === 'free' && userPlaylists.length > 5 && (syncError.code === '42501' || syncError.code === 'P0001' || errMsg.includes('row-level security')));
            if (isPaywallLimit) {
              localStorage.removeItem('wor_playlists_dirty');
              localStorage.removeItem('wor_dirty_playlist_ids');
              localStorage.removeItem('wor_deleted_playlists');
              this.openUpgradeModal("Free tier limit: Max 5 playlists. Please upgrade to Pro for unlimited playlists.");
              await this.syncFromSupabase();
            } else {
              console.warn("Playlist cloud sync deferred (saved locally):", syncError);
              const isNavigationAbort = errMsg.includes('abort') || errMsg.includes('failed to fetch') || errMsg.includes('load failed') || errMsg.includes('networkerror') || errMsg.includes('access control');
              if (!isNavigationAbort && typeof this.logEvent === 'function') {
                Promise.resolve(this.logEvent('playlist_sync_deferred', {
                  code: syncError.code || 'unknown',
                  message: syncError.message || String(syncError),
                  count: userPlaylists.length,
                  tier: typeof this.getUserTier === 'function' ? this.getUserTier() : 'unknown'
                })).catch(() => {});
              }
              if (authExpiredAfterRefresh) {
                const nowTs = Date.now();
                if (!this._lastAuthSyncToastAt || (nowTs - this._lastAuthSyncToastAt) > 30000) {
                  this._lastAuthSyncToastAt = nowTs;
                  this.showToast("Session expired — please sign in again to sync playlists across devices.", "alert-circle");
                }
              }
            }
          }
        }).catch(err => console.error("Playlist push queue error:", err));
        await this._playlistPushChain;
      } else if (key === 'notes') {
          const userNotes = [];
          const validPlatforms = ['youtube', 'vimeo', 'dailymotion', 'soundcloud', 'twitch', 'facebook', 'mixcloud', 'wistia'];
          for (const vId in data) {
             if (vId === '__titles') continue;
             const parts = vId.split('_');
             if (!validPlatforms.includes(parts[0])) continue; // Skip session UUIDs, they sync via video_instances
             
             data[vId].forEach(n => {
               if (!n.userId || n.userId === this.state.user.id) {
                 userNotes.push({
                   id: n.id, user_id: this.state.user.id, video_id: parts.slice(1).join('_'), platform: parts[0],
                   text: n.text, transcript: n.transcript || null, timestamp: n.time !== undefined ? n.time : (n.timestamp || 0), timestamp_formatted: n.timestampFormatted || n.timestamp_formatted || '0:00'
                 });
               }
             });
          }
          
          // Clean up deleted notes from Supabase
          const { data: serverNotes } = await supabaseClient.from('notes').select('id').eq('user_id', this.state.user.id);
          if (serverNotes) {
            const localIds = new Set(userNotes.map(n => n.id));
            const toDelete = serverNotes.filter(n => !localIds.has(n.id)).map(n => n.id);
            if (toDelete.length > 0) {
              await supabaseClient.from('notes').delete().eq('user_id', this.state.user.id).in('id', toDelete);
            }
          }

          for (const note of userNotes) {
            const { error } = await supabaseClient.from('notes').upsert(note);
            if (error && (error.code === '42501' || error.message.includes('row-level security'))) {
               this.openUpgradeModal("Free tier limit: Notes can only be added to 5 videos. Please upgrade to Pro.");
               await this.syncFromSupabase(); // Rollback local changes from server
            } else if (error) {
               console.error("Note upsert failed:", error, "Note:", note);
            }
          }
      } else if (key === 'shortcuts') {
        await supabaseClient.from('user_settings').upsert({ user_id: this.state.user.id, shortcuts: data }).then(({ error }) => {
          if (error) console.error("Shortcuts upsert failed:", error);
        });
      } else if (key === 'analytics') {
        await supabaseClient.from('user_settings').upsert({ user_id: this.state.user.id, analytics: data }).then(({ error }) => {
          if (error) console.error("Analytics upsert failed:", error);
        });
      } else if (key === 'instances') {
        const instancesToPush = [];
        for (const uuid in data) {
          const inst = data[uuid];
          if (!inst.userId || inst.userId === this.state.user.id) {
            instancesToPush.push({
              id: inst.id,
              user_id: this.state.user.id,
              video_id: inst.videoId,
              platform: inst.platform,
              video_title: inst.title,
              settings: inst.settings,
              updated_at: inst.updatedAt || new Date().toISOString()
            });
          }
        }
        
        // Clean up deleted instances from Supabase
        const { data: serverInstances } = await supabaseClient.from('video_instances').select('id').eq('user_id', this.state.user.id);
        if (serverInstances) {
          const localIds = new Set(instancesToPush.map(i => i.id));
          const toDelete = serverInstances.filter(i => !localIds.has(i.id)).map(i => i.id);
          if (toDelete.length > 0) {
            await supabaseClient.from('video_instances').delete().eq('user_id', this.state.user.id).in('id', toDelete);
          }
        }

        for (const inst of instancesToPush) {
          const { error } = await supabaseClient.from('video_instances').upsert(inst);
          if (error) console.error("Instance upsert failed:", error);
        }
      } else if (key === 'favorites') {
        const userFavs = data.filter(f => !f.userId || f.userId === this.state.user.id);
        
        // Clean up deleted favorites (set is_favorite = false)
        const { data: serverFavs } = await supabaseClient.from('user_history')
          .select('video_id, platform')
          .eq('user_id', this.state.user.id)
          .eq('is_favorite', true);
          
        if (serverFavs) {
          const localKeys = new Set(userFavs.map(f => `${f.videoId || f.id}_${f.platform}`));
          for (const sf of serverFavs) {
            if (!localKeys.has(`${sf.video_id}_${sf.platform}`)) {
              await supabaseClient.from('user_history').update({ is_favorite: false })
                .eq('user_id', this.state.user.id).eq('video_id', sf.video_id).eq('platform', sf.platform);
            }
          }
        }

        // Upsert active favorites
        for (const f of userFavs) {
          const videoId = f.videoId || f.id;
          if (videoId.startsWith('fav_')) continue; // Should not happen, but safeguard
          await supabaseClient.from('user_history').upsert({
            user_id: this.state.user.id,
            video_id: videoId,
            platform: f.platform,
            title: f.title || 'Unknown Video',
            is_favorite: true
          }, { onConflict: 'user_id, video_id, platform' });
        }
      }
    } catch (e) {
      console.error("Push error:", e);
    }
  }

  // ==========================================
  // EVENT LISTENERS & SDKs
  // ==========================================

  setupEventListeners() {
    if (this._listenersAttached) return;
    this._listenersAttached = true;

    // Close dropdown when clicking outside
    document.addEventListener('click', () => {
      if (this.elements.userMenu && !this.elements.userMenu.classList.contains('hidden')) {
        this.elements.userMenu.classList.add('hidden');
      }
    });

    // Handle back/forward navigation
    window.addEventListener('popstate', () => {
      this.handleRouting();
    });
  }
}
window.DatabaseMixin = DatabaseMixin;
