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
    if (isObjectDb && (Array.isArray(parsed) || !parsed || typeof parsed !== 'object')) {
      parsed = {};
    }
    if (key === 'analytics') {
      if (parsed.totalTime === undefined) parsed.totalTime = 0;
      if (!parsed.weeklyTime || typeof parsed.weeklyTime !== 'object') parsed.weeklyTime = {};
      if (!parsed.segments || typeof parsed.segments !== 'object') parsed.segments = {};
    }
    return parsed;
  }

  _getCloudNotePlatforms() {
    return ['youtube', 'vimeo', 'dailymotion', 'soundcloud', 'twitch', 'facebook', 'mixcloud', 'wistia', 'loom', 'html5'];
  }

  _safeParseJson(raw, fallback) {
    try {
      if (raw === null || raw === undefined || raw === '') return fallback;
      const parsed = JSON.parse(raw);
      return parsed !== null && parsed !== undefined ? parsed : fallback;
    } catch (e) {
      return fallback;
    }
  }

  _isReconciled(flagName) {
    const uid = this.state && this.state.user ? this.state.user.id : null;
    const lastUid = localStorage.getItem('wor_last_user_id');
    if (uid && localStorage.getItem(`${flagName}_${uid}`) === '1') return true;
    return (!lastUid || !uid || lastUid === uid) && localStorage.getItem(flagName) === '1';
  }

  _markReconciled(flagName) {
    const uid = this.state && this.state.user ? this.state.user.id : null;
    localStorage.setItem(flagName, '1');
    if (uid) localStorage.setItem(`${flagName}_${uid}`, '1');
  }

  clearUnscopedAccountCaches() {
    localStorage.setItem('wor_analytics', JSON.stringify({ totalTime: 0, weeklyTime: {}, segments: {} }));
    localStorage.setItem('wor_shortcuts', JSON.stringify({}));
    localStorage.setItem('wor_saved_loops', JSON.stringify({}));
    localStorage.setItem('wor_playback_progress', JSON.stringify({}));

    try {
      const notesDb = this._safeParseJson(localStorage.getItem('wor_notes') || '{}', {});
      const instancesDb = this._safeParseJson(localStorage.getItem('wor_instances') || '{}', {});
      const cloudPlatforms = this._getCloudNotePlatforms();
      const keptNotes = {};
      Object.keys(notesDb).forEach(k => {
        if (k === '__titles' || k === '__thumbnails') return;
        const plat = k.split('_')[0];
        if (plat === 'local') {
          keptNotes[k] = notesDb[k];
        } else if (!cloudPlatforms.includes(plat)) {
          const inst = instancesDb[k];
          if (inst && inst.userId === 'guest') {
            keptNotes[k] = notesDb[k];
          }
        }
      });
      if (notesDb.__titles) {
        const keptTitles = {};
        Object.keys(notesDb.__titles).forEach(tk => {
          if (tk.startsWith('local_')) keptTitles[tk] = notesDb.__titles[tk];
        });
        if (Object.keys(keptTitles).length > 0) keptNotes.__titles = keptTitles;
      }
      localStorage.setItem('wor_notes', JSON.stringify(keptNotes));
    } catch (e) { /* ignore */ }

    const keysToRemove = [
      'wor_playlists_dirty', 'wor_dirty_playlist_ids', 'wor_deleted_playlists', 'wor_playlists_reconciled_v2',
      'wor_favorites_dirty', 'wor_dirty_fav_adds', 'wor_dirty_fav_removes', 'wor_favorites_reconciled_v1',
      'wor_instances_dirty', 'wor_dirty_instance_ids', 'wor_deleted_instances', 'wor_instances_reconciled_v1',
      'wor_notes_dirty', 'wor_dirty_note_ids', 'wor_deleted_notes', 'wor_cleared_note_videos', 'wor_notes_reconciled_v1',
      'wor_shortcuts_dirty', 'wor_analytics_dirty', 'wor_dirty_loop_segment_ids', 'wor_deleted_loop_segments', 'wor_analytics_reconciled_v1',
      'wor_dirty_saved_loops', 'wor_pending_history_ops', 'wor_history_reconciled_v1'
    ];
    keysToRemove.forEach(k => localStorage.removeItem(k));
  }

  _mergeAnalyticsData(localRaw, cloudRaw, deletedSegIdsSet, options = {}) {
    const local = (localRaw && typeof localRaw === 'object' && !Array.isArray(localRaw)) ? localRaw : {};
    const cloud = (cloudRaw && typeof cloudRaw === 'object' && !Array.isArray(cloudRaw)) ? cloudRaw : {};
    const deletedSegs = deletedSegIdsSet instanceof Set ? deletedSegIdsSet : new Set();
    const allowUnpushedLocal = options.allowUnpushedLocal !== false;
    const dirtySegs = options.dirtySegIds instanceof Set ? options.dirtySegIds : null;

    const merged = {
      totalTime: Math.max(Number(local.totalTime) || 0, Number(cloud.totalTime) || 0),
      weeklyTime: {},
      platforms: {},
      segments: {}
    };

    if (local.totalLoops !== undefined || cloud.totalLoops !== undefined) {
      merged.totalLoops = Math.max(Number(local.totalLoops) || 0, Number(cloud.totalLoops) || 0);
    }
    if (local.bestStreak !== undefined || cloud.bestStreak !== undefined) {
      merged.bestStreak = Math.max(Number(local.bestStreak) || 0, Number(cloud.bestStreak) || 0);
    }

    const localLP = typeof local.lastPracticed === 'string' ? local.lastPracticed : '';
    const cloudLP = typeof cloud.lastPracticed === 'string' ? cloud.lastPracticed : '';
    if (localLP || cloudLP) {
      if (localLP > cloudLP) {
        merged.lastPracticed = localLP;
        merged.currentStreak = Number(local.currentStreak) || 1;
      } else if (cloudLP > localLP) {
        merged.lastPracticed = cloudLP;
        merged.currentStreak = Number(cloud.currentStreak) || 1;
      } else {
        merged.lastPracticed = localLP;
        merged.currentStreak = Math.max(Number(local.currentStreak) || 0, Number(cloud.currentStreak) || 0);
      }
      merged.bestStreak = Math.max(merged.bestStreak || 0, merged.currentStreak || 0);
    }

    const allWeeks = new Set([
      ...Object.keys((cloud.weeklyTime && typeof cloud.weeklyTime === 'object') ? cloud.weeklyTime : {}),
      ...Object.keys((local.weeklyTime && typeof local.weeklyTime === 'object') ? local.weeklyTime : {})
    ]);
    allWeeks.forEach(w => {
      merged.weeklyTime[w] = Math.max(
        Number(local.weeklyTime && local.weeklyTime[w]) || 0,
        Number(cloud.weeklyTime && cloud.weeklyTime[w]) || 0
      );
    });

    const allPlats = new Set([
      ...Object.keys((cloud.platforms && typeof cloud.platforms === 'object') ? cloud.platforms : {}),
      ...Object.keys((local.platforms && typeof local.platforms === 'object') ? local.platforms : {})
    ]);
    allPlats.forEach(p => {
      merged.platforms[p] = Math.max(
        Number(local.platforms && local.platforms[p]) || 0,
        Number(cloud.platforms && cloud.platforms[p]) || 0
      );
    });

    const cloudSegs = (cloud.segments && typeof cloud.segments === 'object') ? cloud.segments : {};
    const localSegs = (local.segments && typeof local.segments === 'object') ? local.segments : {};
    const allSegKeys = new Set([...Object.keys(cloudSegs), ...Object.keys(localSegs)]);
    allSegKeys.forEach(k => {
      if (deletedSegs.has(k)) return;
      const cSeg = cloudSegs[k];
      const lSeg = localSegs[k];
      if (cSeg && !lSeg) {
        merged.segments[k] = { ...cSeg };
      } else if (lSeg && !cSeg) {
        if (allowUnpushedLocal || (dirtySegs && dirtySegs.has(k))) {
          merged.segments[k] = { ...lSeg };
        }
      } else if (lSeg && cSeg) {
        const lTs = Number(lSeg.editedAt || lSeg.savedAt || 0);
        const cTs = Number(cSeg.editedAt || cSeg.savedAt || 0);
        const winner = lTs >= cTs ? lSeg : cSeg;
        const loser = lTs >= cTs ? cSeg : lSeg;
        const combined = {
          ...loser,
          ...winner,
          loops: Math.max(Number(lSeg.loops) || 0, Number(cSeg.loops) || 0)
        };
        if (!combined.name && loser.name) {
          combined.name = loser.name;
          combined.isCustom = Boolean(loser.isCustom);
          combined.savedAt = combined.savedAt || loser.savedAt;
          combined.editedAt = Math.max(lTs, cTs);
        }
        merged.segments[k] = combined;
      }
    });

    return merged;
  }

  saveDb(key, data, options = {}) {
    let namedSegmentsChanged = false;
    try {
      const uid = this.state && this.state.user ? this.state.user.id : null;

      if (key === 'playlists' && Array.isArray(data)) {
        this._playlistMutationEpoch = (this._playlistMutationEpoch || 0) + 1;
        try {
          const prevList = this._safeParseJson(localStorage.getItem('wor_playlists'), []);
          const prevMap = new Map(Array.isArray(prevList) ? prevList.map(p => [p.id, JSON.stringify(p)]) : []);
          const dirtyIds = new Set(this._safeParseJson(localStorage.getItem('wor_dirty_playlist_ids'), []));
          const deletedIds = new Set(this._safeParseJson(localStorage.getItem('wor_deleted_playlists'), []));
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
              if (p && p.id && !nextIds.has(p.id) && (!uid || p.userId === uid)) {
                deletedIds.add(p.id);
                dirtyIds.delete(p.id);
              }
            });
          }
          localStorage.setItem('wor_dirty_playlist_ids', JSON.stringify(Array.from(dirtyIds)));
          localStorage.setItem('wor_deleted_playlists', JSON.stringify(Array.from(deletedIds)));
        } catch (trackErr) { /* ignore storage parse issues */ }
      } else if (key === 'favorites' && Array.isArray(data)) {
        this._favoritesMutationEpoch = (this._favoritesMutationEpoch || 0) + 1;
        try {
          const prevFavs = this._safeParseJson(localStorage.getItem('wor_favorites'), []);
          const dirtyAdds = this._safeParseJson(localStorage.getItem('wor_dirty_fav_adds'), {});
          const dirtyRemoves = new Set(this._safeParseJson(localStorage.getItem('wor_dirty_fav_removes'), []));
          const toFavKey = (f) => {
            if (!f || !f.platform || f.platform === 'local') return null;
            const vid = f.videoId || f.id;
            if (!vid || String(vid).startsWith('fav_')) return null;
            if (uid && f.userId && f.userId !== uid) return null;
            return `${f.platform}_${vid}`;
          };
          const prevMap = new Map();
          if (Array.isArray(prevFavs)) {
            prevFavs.forEach(f => {
              const k = toFavKey(f);
              if (k) prevMap.set(k, f);
            });
          }
          const nextMap = new Map();
          data.forEach(f => {
            const k = toFavKey(f);
            if (!k) return;
            nextMap.set(k, f);
            const prevF = prevMap.get(k);
            if (!prevF || (f.title && f.title !== 'Loading title...' && prevF.title !== f.title)) {
              dirtyAdds[k] = {
                videoId: f.videoId || f.id,
                platform: f.platform,
                title: f.title || 'Unknown Video',
                timestamp: f.timestamp || new Date().toISOString()
              };
              dirtyRemoves.delete(k);
            }
          });
          prevMap.forEach((_, k) => {
            if (!nextMap.has(k)) {
              dirtyRemoves.add(k);
              delete dirtyAdds[k];
            }
          });
          localStorage.setItem('wor_dirty_fav_adds', JSON.stringify(dirtyAdds));
          localStorage.setItem('wor_deleted_favs_v1', '1');
          localStorage.setItem('wor_dirty_fav_removes', JSON.stringify(Array.from(dirtyRemoves)));
          if (Object.keys(dirtyAdds).length > 0 || dirtyRemoves.size > 0) {
            localStorage.setItem('wor_favorites_dirty', 'true');
          }
        } catch (trackErr) { /* ignore */ }
      } else if (key === 'instances' && data && typeof data === 'object' && !Array.isArray(data)) {
        this._instancesMutationEpoch = (this._instancesMutationEpoch || 0) + 1;
        try {
          const prevInst = this._safeParseJson(localStorage.getItem('wor_instances'), {});
          const dirtyIds = new Set(this._safeParseJson(localStorage.getItem('wor_dirty_instance_ids'), []));
          const deletedIds = new Set(this._safeParseJson(localStorage.getItem('wor_deleted_instances'), []));
          const isOwned = (inst) => inst && (!inst.userId || (uid ? inst.userId === uid : inst.userId === 'guest'));
          Object.keys(data).forEach(id => {
            const inst = data[id];
            if (!isOwned(inst)) return;
            deletedIds.delete(id);
            if (!prevInst[id] || JSON.stringify(prevInst[id]) !== JSON.stringify(inst)) {
              dirtyIds.add(id);
            }
          });
          if (prevInst && typeof prevInst === 'object') {
            Object.keys(prevInst).forEach(id => {
              if (!data[id] && isOwned(prevInst[id])) {
                deletedIds.add(id);
                dirtyIds.delete(id);
              }
            });
          }
          localStorage.setItem('wor_dirty_instance_ids', JSON.stringify(Array.from(dirtyIds)));
          localStorage.setItem('wor_deleted_instances', JSON.stringify(Array.from(deletedIds)));
          if (dirtyIds.size > 0 || deletedIds.size > 0) {
            localStorage.setItem('wor_instances_dirty', 'true');
          }
        } catch (trackErr) { /* ignore */ }
      } else if (key === 'notes' && data && typeof data === 'object' && !Array.isArray(data)) {
        this._notesMutationEpoch = (this._notesMutationEpoch || 0) + 1;
        try {
          const cloudPlatforms = this._getCloudNotePlatforms();
          const prevNotesDb = this._safeParseJson(localStorage.getItem('wor_notes'), {});
          const dirtyIds = new Set(this._safeParseJson(localStorage.getItem('wor_dirty_note_ids'), []));
          const deletedIds = new Set(this._safeParseJson(localStorage.getItem('wor_deleted_notes'), []));
          const clearedVideos = new Set(this._safeParseJson(localStorage.getItem('wor_cleared_note_videos'), []));

          const extractCloudNotes = (dbObj) => {
            const noteMap = new Map();
            const activeVids = new Set();
            if (!dbObj || typeof dbObj !== 'object') return { noteMap, activeVids };
            Object.keys(dbObj).forEach(vId => {
              if (vId === '__titles' || vId === '__thumbnails') return;
              const plat = vId.split('_')[0];
              if (!cloudPlatforms.includes(plat)) return;
              const arr = dbObj[vId];
              if (!Array.isArray(arr) || arr.length === 0) return;
              activeVids.add(vId);
              arr.forEach(n => {
                if (!n || !n.id) return;
                if (uid && n.userId && n.userId !== uid) return;
                noteMap.set(String(n.id), JSON.stringify({ vId, text: n.text, time: n.time !== undefined ? n.time : n.timestamp, transcript: n.transcript || null }));
              });
            });
            return { noteMap, activeVids };
          };

          const prevInfo = extractCloudNotes(prevNotesDb);
          const nextInfo = extractCloudNotes(data);

          nextInfo.activeVids.forEach(vId => clearedVideos.delete(vId));
          prevInfo.activeVids.forEach(vId => {
            if (!nextInfo.activeVids.has(vId)) clearedVideos.add(vId);
          });

          nextInfo.noteMap.forEach((jsonStr, noteId) => {
            deletedIds.delete(noteId);
            if (!prevInfo.noteMap.has(noteId) || prevInfo.noteMap.get(noteId) !== jsonStr) {
              dirtyIds.add(noteId);
            }
          });
          prevInfo.noteMap.forEach((_, noteId) => {
            if (!nextInfo.noteMap.has(noteId)) {
              deletedIds.add(noteId);
              dirtyIds.delete(noteId);
            }
          });

          localStorage.setItem('wor_dirty_note_ids', JSON.stringify(Array.from(dirtyIds)));
          localStorage.setItem('wor_deleted_notes', JSON.stringify(Array.from(deletedIds)));
          localStorage.setItem('wor_cleared_note_videos', JSON.stringify(Array.from(clearedVideos)));
          if (dirtyIds.size > 0 || deletedIds.size > 0 || clearedVideos.size > 0) {
            localStorage.setItem('wor_notes_dirty', 'true');
          }
        } catch (trackErr) { /* ignore */ }
      } else if (key === 'shortcuts') {
        this._shortcutsMutationEpoch = (this._shortcutsMutationEpoch || 0) + 1;
        localStorage.setItem('wor_shortcuts_dirty', 'true');
      } else if (key === 'analytics' && data && typeof data === 'object') {
        this._analyticsMutationEpoch = (this._analyticsMutationEpoch || 0) + 1;
        try {
          const prevAnalytics = this._safeParseJson(localStorage.getItem('wor_analytics'), {});
          const prevSegs = (prevAnalytics && prevAnalytics.segments && typeof prevAnalytics.segments === 'object') ? prevAnalytics.segments : {};
          const nextSegs = (data.segments && typeof data.segments === 'object') ? data.segments : {};
          const deletedSegs = new Set(this._safeParseJson(localStorage.getItem('wor_deleted_loop_segments'), []));
          const dirtySegs = new Set(this._safeParseJson(localStorage.getItem('wor_dirty_loop_segment_ids'), []));

          Object.keys(nextSegs).forEach(segKey => {
            deletedSegs.delete(segKey);
            const pSeg = prevSegs[segKey];
            const nSeg = nextSegs[segKey];
            if (!pSeg || JSON.stringify(pSeg) !== JSON.stringify(nSeg)) {
              dirtySegs.add(segKey);
            }
            if (!pSeg) {
              if (nSeg && (nSeg.name || nSeg.isCustom)) namedSegmentsChanged = true;
            } else if (
              pSeg.name !== nSeg.name ||
              Boolean(pSeg.isCustom) !== Boolean(nSeg.isCustom) ||
              pSeg.editedAt !== nSeg.editedAt
            ) {
              namedSegmentsChanged = true;
            }
          });
          Object.keys(prevSegs).forEach(segKey => {
            if (!nextSegs[segKey]) {
              deletedSegs.add(segKey);
              dirtySegs.delete(segKey);
              namedSegmentsChanged = true;
            }
          });
          localStorage.setItem('wor_dirty_loop_segment_ids', JSON.stringify(Array.from(dirtySegs)));
          localStorage.setItem('wor_deleted_loop_segments', JSON.stringify(Array.from(deletedSegs)));
          localStorage.setItem('wor_analytics_dirty', 'true');
        } catch (trackErr) { /* ignore */ }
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
      if ((options && options.immediate) || namedSegmentsChanged) {
        if (this._analyticsTimeout) {
          clearTimeout(this._analyticsTimeout);
          this._analyticsTimeout = null;
        }
        this.pushToSupabase('analytics', data);
      } else if (!this._analyticsTimeout) {
        this._analyticsTimeout = setTimeout(() => {
          this._analyticsTimeout = null;
          this.pushToSupabase('analytics', this.getDb('analytics'));
        }, 30000);
      }
    } else {
      this.pushToSupabase(key, data);
    }
  }

  async syncFromSupabase() {
    if (!this.state.user || !window.supabaseClient) return;
    
    const safeParse = (raw, fallback) => this._safeParseJson(raw, fallback);
    const uid = this.state.user.id;
    const lastUid = localStorage.getItem('wor_last_user_id');
    if (lastUid && lastUid !== uid) {
      this.clearUnscopedAccountCaches();
    }
    localStorage.setItem('wor_last_user_id', uid);

    try {
      let needsPlaylistPush = false;
      const { data: playlists, error: playlistsError } = await supabaseClient.from('playlists').select('*').eq('user_id', uid);
      if (playlistsError) {
        console.error("Playlists sync error:", playlistsError);
      } else if (playlists) {
        const cloudPlaylists = playlists.map(p => ({
          id: p.id, userId: p.user_id, name: p.name, videos: Array.isArray(p.videos) ? p.videos : [], isPublic: p.is_public,
          createdAt: p.created_at, updatedAt: p.updated_at
        }));
        const isDirty = localStorage.getItem('wor_playlists_dirty') === 'true';
        const needsReconcile = !this._isReconciled('wor_playlists_reconciled_v2');
        const existingAll = safeParse(localStorage.getItem('wor_playlists') || '[]', []);
        const otherUsersPlaylists = Array.isArray(existingAll) ? existingAll.filter(p => p.userId && p.userId !== uid) : [];

        if (isDirty || needsReconcile) {
          const deletedIds = new Set(safeParse(localStorage.getItem('wor_deleted_playlists') || '[]', []));
          const dirtyIds = new Set(safeParse(localStorage.getItem('wor_dirty_playlist_ids') || '[]', []));
          const localUserPlaylists = Array.isArray(existingAll) ? existingAll.filter(p => p.userId === uid) : [];
          const mergedMap = new Map();
          cloudPlaylists.forEach(cp => {
            if (!deletedIds.has(cp.id)) mergedMap.set(cp.id, cp);
          });
          localUserPlaylists.forEach(lp => {
            if (!lp || !lp.id || deletedIds.has(lp.id)) return;
            const cp = mergedMap.get(lp.id);
            if (!cp) {
              if (needsReconcile || dirtyIds.has(lp.id)) {
                mergedMap.set(lp.id, lp);
                dirtyIds.add(lp.id);
                needsPlaylistPush = true;
              }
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
            this._markReconciled('wor_playlists_reconciled_v2');
          }
          localStorage.setItem('wor_playlists', JSON.stringify([...otherUsersPlaylists, ...Array.from(mergedMap.values())]));
        } else {
          localStorage.setItem('wor_playlists', JSON.stringify([...otherUsersPlaylists, ...cloudPlaylists]));
        }
        this._playlistsHydrated = true;
        if (this.state.activeTab === 'playlists') this.renderPlaylistsTab();
        if (needsPlaylistPush || localStorage.getItem('wor_playlists_dirty') === 'true') {
          await this.pushToSupabase('playlists', this.getDb('playlists'));
          needsPlaylistPush = false;
        }
      }

      const validNotePlatforms = this._getCloudNotePlatforms();
      const deletedNoteIds = new Set(safeParse(localStorage.getItem('wor_deleted_notes') || '[]', []));
      const dirtyNoteIds = new Set(safeParse(localStorage.getItem('wor_dirty_note_ids') || '[]', []));
      const clearedNoteVideos = new Set(safeParse(localStorage.getItem('wor_cleared_note_videos') || '[]', []));
      let notesTableSynced = false;
      let totalCloudNotesCount = 0;

      const { data: notes, error: notesError } = await supabaseClient.from('notes').select('*').eq('user_id', uid);
      if (notesError) {
        console.error("Notes sync error:", notesError);
      } else if (notes) {
        notesTableSynced = true;
        totalCloudNotesCount = notes.length;
        const cloudNotes = {};
        notes.forEach(n => {
          if (!n || deletedNoteIds.has(String(n.id))) return;
          const vId = `${n.platform}_${n.video_id}`;
          if (clearedNoteVideos.has(vId)) return;
          if (!cloudNotes[vId]) cloudNotes[vId] = [];
          cloudNotes[vId].push({
            id: n.id, userId: n.user_id, text: n.text, transcript: n.transcript || null,
            time: n.timestamp, timestamp: n.timestamp, timestampFormatted: n.timestamp_formatted
          });
        });

        const existingNotes = safeParse(localStorage.getItem('wor_notes') || '{}', {});
        const needsNotesReconcile = !this._isReconciled('wor_notes_reconciled_v1');
        let needsNotesPush = deletedNoteIds.size > 0 || clearedNoteVideos.size > 0;
        if (existingNotes.__titles) cloudNotes.__titles = { ...existingNotes.__titles };
        if (existingNotes.__thumbnails) cloudNotes.__thumbnails = { ...existingNotes.__thumbnails };

        for (const key of Object.keys(existingNotes)) {
          if (key === '__titles' || key === '__thumbnails') continue;
          const plat = key.split('_')[0];
          if (!validNotePlatforms.includes(plat)) {
            // Preserve session UUID notes and local-file notes
            cloudNotes[key] = existingNotes[key];
          } else if ((dirtyNoteIds.size > 0 || needsNotesReconcile) && Array.isArray(existingNotes[key])) {
            existingNotes[key].forEach(ln => {
              if (!ln || !ln.id || deletedNoteIds.has(String(ln.id))) return;
              const lid = String(ln.id);
              const existingIdx = (cloudNotes[key] || []).findIndex(cn => String(cn.id) === lid);
              if (dirtyNoteIds.has(lid)) {
                if (!cloudNotes[key]) cloudNotes[key] = [];
                if (existingIdx !== -1) cloudNotes[key][existingIdx] = ln;
                else cloudNotes[key].push(ln);
                needsNotesPush = true;
              } else if (needsNotesReconcile && existingIdx === -1 && (!ln.userId || ln.userId === uid)) {
                if (!cloudNotes[key]) cloudNotes[key] = [];
                cloudNotes[key].push(ln);
                dirtyNoteIds.add(lid);
                needsNotesPush = true;
              }
            });
          }
        }

        if (needsNotesPush) {
          localStorage.setItem('wor_dirty_note_ids', JSON.stringify(Array.from(dirtyNoteIds)));
          localStorage.setItem('wor_notes_dirty', 'true');
        } else {
          this._markReconciled('wor_notes_reconciled_v1');
        }

        Object.keys(cloudNotes).forEach(k => {
          if (Array.isArray(cloudNotes[k])) {
            cloudNotes[k].sort((a, b) => (Number(a.time) || 0) - (Number(b.time) || 0));
          }
        });
        localStorage.setItem('wor_notes', JSON.stringify(cloudNotes));
      }

      const { data: settings, error: settingsErr } = await supabaseClient.from('user_settings').select('*').eq('user_id', uid).maybeSingle();
      if (!settingsErr) {
        if (localStorage.getItem('wor_shortcuts_dirty') === 'true') {
          const mergedShortcuts = { ...((settings && settings.shortcuts) || {}), ...(this.getDb('shortcuts') || {}) };
          localStorage.setItem('wor_shortcuts', JSON.stringify(mergedShortcuts));
        } else if (settings) {
          localStorage.setItem('wor_shortcuts', JSON.stringify(settings.shortcuts || {}));
        }

        const deletedLoopSegs = new Set(safeParse(localStorage.getItem('wor_deleted_loop_segments') || '[]', []));
        const dirtyLoopSegs = new Set(safeParse(localStorage.getItem('wor_dirty_loop_segment_ids') || '[]', []));
        const analyticsDirty = localStorage.getItem('wor_analytics_dirty') === 'true';
        const analyticsNeedsReconcile = !this._isReconciled('wor_analytics_reconciled_v1');
        if (analyticsDirty || analyticsNeedsReconcile) {
          const localAnalytics = this.getDb('analytics');
          const cloudAnalytics = (settings && settings.analytics) ? settings.analytics : {};
          const mergedAnalytics = this._mergeAnalyticsData(localAnalytics, cloudAnalytics, deletedLoopSegs, {
            allowUnpushedLocal: analyticsNeedsReconcile,
            dirtySegIds: dirtyLoopSegs
          });
          localStorage.setItem('wor_analytics', JSON.stringify(mergedAnalytics));
          const localHasData = (Number(localAnalytics.totalTime) || 0) > (Number(cloudAnalytics.totalTime) || 0) ||
            (analyticsNeedsReconcile && Object.keys((localAnalytics && localAnalytics.segments) || {}).length > 0) ||
            dirtyLoopSegs.size > 0 ||
            deletedLoopSegs.size > 0;
          if (localHasData) {
            localStorage.setItem('wor_analytics_dirty', 'true');
          } else {
            this._markReconciled('wor_analytics_reconciled_v1');
          }
        } else if (settings) {
          localStorage.setItem('wor_analytics', JSON.stringify(settings.analytics || { totalTime: 0, weeklyTime: {}, segments: {} }));
          this._markReconciled('wor_analytics_reconciled_v1');
        }
      }

      const { data: instances, error: instancesErr } = await supabaseClient.from('video_instances').select('*').eq('user_id', uid);
      if (!instancesErr && instances) {
        const existingInstances = safeParse(localStorage.getItem('wor_instances') || '{}', {});
        const localNotes = safeParse(localStorage.getItem('wor_notes') || '{}', {});
        const deletedInstIds = new Set(safeParse(localStorage.getItem('wor_deleted_instances') || '[]', []));
        const dirtyInstIds = new Set(safeParse(localStorage.getItem('wor_dirty_instance_ids') || '[]', []));
        const needsInstReconcile = !this._isReconciled('wor_instances_reconciled_v1');
        let notesUpdated = false;
        let needsInstPush = deletedInstIds.size > 0;

        const nextInstances = {};
        // 1. Preserve guest sessions and foreign shared sessions cached locally
        Object.keys(existingInstances).forEach(id => {
          const inst = existingInstances[id];
          if (inst && inst.userId && inst.userId !== uid) {
            nextInstances[id] = inst;
          }
        });

        // 2. Hydrate cloud sessions not tombstoned locally
        instances.forEach(inst => {
          if (!inst || deletedInstIds.has(inst.id)) return;
          nextInstances[inst.id] = {
            id: inst.id,
            videoId: inst.video_id,
            platform: inst.platform,
            title: inst.video_title,
            settings: inst.settings,
            userId: inst.user_id,
            createdAt: inst.created_at,
            updatedAt: inst.updated_at
          };
        });

        // 3. Merge dirty/unreconciled local user sessions, and prune sessions deleted on other devices
        Object.keys(existingInstances).forEach(id => {
          const lp = existingInstances[id];
          if (!lp || (lp.userId && lp.userId !== uid)) return;
          if (deletedInstIds.has(id)) {
            if (localNotes[id]) {
              delete localNotes[id];
              notesUpdated = true;
            }
            return;
          }
          const cp = nextInstances[id];
          if (!cp) {
            if (dirtyInstIds.has(id) || needsInstReconcile) {
              lp.userId = uid;
              nextInstances[id] = lp;
              dirtyInstIds.add(id);
              needsInstPush = true;
            } else if (localNotes[id]) {
              delete localNotes[id];
              notesUpdated = true;
            }
          } else if (dirtyInstIds.has(id)) {
            const localTime = new Date(lp.updatedAt || lp.createdAt || 0).getTime();
            const cloudTime = new Date(cp.updatedAt || cp.createdAt || 0).getTime();
            if (cloudTime >= localTime) {
              lp.updatedAt = new Date(Math.max(Date.now(), cloudTime + 1000)).toISOString();
            }
            nextInstances[id] = lp;
            needsInstPush = true;
          }
        });

        // 4. Sync session notes into wor_notes so Active Notes stays consistent
        Object.keys(nextInstances).forEach(id => {
          const inst = nextInstances[id];
          if (!inst || inst.userId !== uid) return;
          if (inst.settings && Array.isArray(inst.settings.notes)) {
            if (inst.settings.notes.length > 0) {
              localNotes[id] = inst.settings.notes;
              notesUpdated = true;
            } else if (localNotes[id]) {
              delete localNotes[id];
              notesUpdated = true;
            }
          }
        });

        if (needsInstPush) {
          localStorage.setItem('wor_dirty_instance_ids', JSON.stringify(Array.from(dirtyInstIds)));
          localStorage.setItem('wor_instances_dirty', 'true');
        } else {
          this._markReconciled('wor_instances_reconciled_v1');
        }
        localStorage.setItem('wor_instances', JSON.stringify(nextInstances));
        if (notesUpdated) {
          localStorage.setItem('wor_notes', JSON.stringify(localNotes));
        }
      }

      await this.flushPendingHistoryOps();
      const { data: fullHistory, error: historyErr } = await supabaseClient.from('user_history').select('*').eq('user_id', uid);
      if (!historyErr && fullHistory) {
        const localHistory = fullHistory.filter(h => Boolean(h.last_played)).map(h => ({
          videoId: h.video_id, platform: h.platform, title: h.title,
          userId: h.user_id, loopsCount: h.loops_count, lastPlayed: h.last_played,
          timestamp: h.last_played ? new Date(h.last_played).getTime() : 0
        }));
        
        const existingHistory = safeParse(localStorage.getItem('wor_history') || '[]', []);
        const otherUsersHistory = Array.isArray(existingHistory) ? existingHistory.filter(h => h && h.userId !== uid) : [];
        const savedLoops = safeParse(localStorage.getItem('wor_saved_loops') || '{}', {});
        const needsHistoryReconcile = !this._isReconciled('wor_history_reconciled_v1');
        if (needsHistoryReconcile && Array.isArray(existingHistory)) {
          const cloudHistMap = new Map(fullHistory.map(h => [`${h.platform}_${h.video_id}`, h]));
          const missingHistoryRows = [];
          existingHistory.forEach(lh => {
            if (!lh || lh.userId !== uid || !lh.videoId || !lh.platform || lh.platform === 'local' || !lh.lastPlayed) return;
            const hk = `${lh.platform}_${lh.videoId}`;
            const ch = cloudHistMap.get(hk);
            if (!ch || !ch.last_played) {
              if (!ch) localHistory.push(lh);
              const row = {
                user_id: uid,
                video_id: lh.videoId,
                platform: lh.platform,
                title: lh.title || 'Unknown Video',
                last_played: lh.lastPlayed
              };
              if (savedLoops[lh.videoId] && (!ch || !ch.saved_loop_data)) {
                row.saved_loop_data = savedLoops[lh.videoId];
              }
              missingHistoryRows.push(row);
            }
          });
          if (missingHistoryRows.length > 0) {
            const { error: upHistErr } = await supabaseClient.from('user_history')
              .upsert(missingHistoryRows, { onConflict: 'user_id, video_id, platform' });
            if (!upHistErr) {
              this._markReconciled('wor_history_reconciled_v1');
            }
          } else {
            this._markReconciled('wor_history_reconciled_v1');
          }
        }
        localStorage.setItem('wor_history', JSON.stringify([...otherUsersHistory, ...localHistory]));
        
        const progressDb = safeParse(localStorage.getItem('wor_playback_progress') || '{}', {});
        const localNotes = safeParse(localStorage.getItem('wor_notes') || '{}', {});
        const dirtySavedLoops = safeParse(localStorage.getItem('wor_dirty_saved_loops') || '{}', {});
        let progressUpdated = false;
        let notesUpdatedFromHistory = false;

        let loopsUpdated = false;
        fullHistory.forEach(h => {
          if (h.saved_loop_data && !dirtySavedLoops[h.video_id]) {
            const localLoop = savedLoops[h.video_id];
            const localLoopTs = Number(localLoop && localLoop.updatedAt) || 0;
            const cloudLoopTs = Number(h.saved_loop_data && h.saved_loop_data.updatedAt) || 0;
            if (!localLoop || cloudLoopTs >= localLoopTs) {
              savedLoops[h.video_id] = h.saved_loop_data;
              loopsUpdated = true;
            }
          }
          // Only fall back to legacy user_history.notes_data if notes table has 0 notes across the account and video was not cleared
          if (Array.isArray(h.notes_data) && h.notes_data.length > 0) {
            const vId = `${h.platform}_${h.video_id}`;
            if ((!notesTableSynced || totalCloudNotesCount === 0) && !localNotes[vId] && !clearedNoteVideos.has(vId)) {
              localNotes[vId] = h.notes_data;
              notesUpdatedFromHistory = true;
            }
          }
          if (h.last_timestamp > 0 && h.duration > 0) {
            const existing = progressDb[h.video_id];
            const cloudTime = new Date(h.last_played || 0).getTime();
            if (!existing || cloudTime > (existing.ts || 0) || (cloudTime === (existing.ts || 0) && h.last_timestamp !== existing.t)) {
              progressDb[h.video_id] = { t: h.last_timestamp, d: h.duration, ts: cloudTime };
              progressUpdated = true;
            }
          }
        });
        if (loopsUpdated) {
          localStorage.setItem('wor_saved_loops', JSON.stringify(savedLoops));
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

        // Merge cloud favorites with any local dirty favorite adds/removes and preserve other users' cached favorites
        const existingFavs = safeParse(localStorage.getItem('wor_favorites') || '[]', []);
        const otherUsersFavs = Array.isArray(existingFavs) ? existingFavs.filter(f => f && f.userId && f.userId !== uid) : [];
        const dirtyFavAdds = safeParse(localStorage.getItem('wor_dirty_fav_adds') || '{}', {});
        const dirtyFavRemoves = new Set(safeParse(localStorage.getItem('wor_dirty_fav_removes') || '[]', []));
        const favNeedsReconcile = !this._isReconciled('wor_favorites_reconciled_v1');

        const mergedFavMap = new Map();
        fullHistory.filter(h => h.is_favorite).forEach(h => {
          const fk = `${h.platform}_${h.video_id}`;
          if (dirtyFavRemoves.has(fk)) return;
          mergedFavMap.set(fk, {
            id: 'fav_' + h.video_id,
            userId: h.user_id,
            videoId: h.video_id,
            platform: h.platform,
            title: h.title,
            timestamp: h.last_played || new Date().toISOString()
          });
        });

        if (favNeedsReconcile && Array.isArray(existingFavs)) {
          existingFavs.forEach(f => {
            if (!f || (f.userId && f.userId !== uid) || !f.platform || f.platform === 'local') return;
            const vid = f.videoId || f.id;
            if (!vid || String(vid).startsWith('fav_')) return;
            const fk = `${f.platform}_${vid}`;
            if (!dirtyFavRemoves.has(fk) && !mergedFavMap.has(fk)) {
              dirtyFavAdds[fk] = {
                videoId: vid,
                platform: f.platform,
                title: f.title || 'Unknown Video',
                timestamp: f.timestamp || new Date().toISOString()
              };
            }
          });
        }

        Object.keys(dirtyFavAdds).forEach(fk => {
          if (dirtyFavRemoves.has(fk)) return;
          const a = dirtyFavAdds[fk];
          if (!a || !a.videoId || !a.platform) return;
          mergedFavMap.set(fk, {
            id: 'fav_' + a.videoId,
            userId: uid,
            videoId: a.videoId,
            platform: a.platform,
            title: a.title || 'Unknown Video',
            timestamp: a.timestamp || new Date().toISOString()
          });
        });

        if (Object.keys(dirtyFavAdds).length > 0 || dirtyFavRemoves.size > 0) {
          localStorage.setItem('wor_dirty_fav_adds', JSON.stringify(dirtyFavAdds));
          localStorage.setItem('wor_favorites_dirty', 'true');
        } else {
          this._markReconciled('wor_favorites_reconciled_v1');
        }
        localStorage.setItem('wor_favorites', JSON.stringify([...otherUsersFavs, ...Array.from(mergedFavMap.values())]));
      }
      
      this.state.isSyncedFromSupabase = true;

      if (typeof this.reloadShortcuts === 'function') this.reloadShortcuts();
      if (this.state.activeTab === 'playlists') this.renderPlaylistsTab();
      if (this.state.activeTab === 'favorites') this.renderFavoritesTab();
      if (this.state.activeTab === 'saved-sessions' && typeof this.renderSavedSessionsTab === 'function') this.renderSavedSessionsTab();
      if (this.state.activeTab === 'saved-loops' && typeof this.renderSavedLoopsTab === 'function') this.renderSavedLoopsTab();
      if (this.state.activeTab === 'analytics' && typeof this.renderAnalyticsTab === 'function') this.renderAnalyticsTab();
      if (this.state.activeTab === 'history' && typeof this.renderHistoryTab === 'function') this.renderHistoryTab();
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
      if (this.state.currentVideo && typeof this.renderNotes === 'function') this.renderNotes();
      if (this.state.activeTab === 'notes' && typeof this.renderSavedNotesTab === 'function') this.renderSavedNotesTab();
      this.updateFavoriteButtonUI();

      if (needsPlaylistPush || localStorage.getItem('wor_playlists_dirty') === 'true') {
        await this.pushToSupabase('playlists', this.getDb('playlists'));
      }
      if (localStorage.getItem('wor_favorites_dirty') === 'true') {
        await this.pushToSupabase('favorites', this.getDb('favorites'));
      }
      if (localStorage.getItem('wor_instances_dirty') === 'true') {
        await this.pushToSupabase('instances', this.getDb('instances'));
      }
      if (localStorage.getItem('wor_notes_dirty') === 'true') {
        await this.pushToSupabase('notes', this.getDb('notes'));
      }
      if (localStorage.getItem('wor_shortcuts_dirty') === 'true') {
        await this.pushToSupabase('shortcuts', this.getDb('shortcuts'));
      }
      if (localStorage.getItem('wor_analytics_dirty') === 'true') {
        await this.pushToSupabase('analytics', this.getDb('analytics'));
      }
      await this.flushPendingHistoryOps();
    await this.flushDirtySavedLoops();
    } catch (err) {
      console.error("Error syncing from Supabase:", err);
      this.state.isSyncedFromSupabase = true;
      if (localStorage.getItem('wor_playlists_dirty') === 'true') {
        await this.pushToSupabase('playlists', this.getDb('playlists'));
      }
    }
  }

  queuePendingHistoryOp(type, payload = {}) {
    if (!this.state || !this.state.user) return;
    const uid = this.state.user.id;
    const raw = this._safeParseJson(localStorage.getItem('wor_pending_history_ops') || '{}', {});
    const state = (raw && raw.userId === uid) ? raw : { userId: uid, clearAllAt: 0, deletes: {}, upserts: {} };
    if (type === 'clear') {
      state.clearAllAt = Date.now();
      state.deletes = {};
      state.upserts = {};
    } else if (type === 'delete' && payload.videoId) {
      const key = `${payload.platform || '*'}::${payload.videoId}`;
      state.deletes[key] = { videoId: payload.videoId, platform: payload.platform || null, ts: Date.now() };
      Object.keys(state.upserts).forEach(uk => {
        if ((!payload.platform && uk.endsWith(`::${payload.videoId}`)) || uk === key) delete state.upserts[uk];
      });
    } else if (type === 'upsert' && payload.videoId && payload.platform && payload.platform !== 'local') {
      const key = `${payload.platform}::${payload.videoId}`;
      delete state.deletes[key];
      delete state.deletes[`*::${payload.videoId}`];
      state.upserts[key] = {
        videoId: payload.videoId,
        platform: payload.platform,
        title: payload.title || '',
        lastPlayed: payload.lastPlayed || new Date().toISOString()
      };
    }
    localStorage.setItem('wor_pending_history_ops', JSON.stringify(state));
  }

  async flushPendingHistoryOps() {
    if (!this.state || !this.state.user || !window.supabaseClient) return;
    const uid = this.state.user.id;
    const raw = this._safeParseJson(localStorage.getItem('wor_pending_history_ops') || 'null', null);
    if (!raw || raw.userId !== uid) return;
    let hadError = false;
    if (raw.clearAllAt) {
      const { error } = await supabaseClient.from('user_history').update({ last_played: null, loops_count: 0 }).eq('user_id', uid);
      if (!error) raw.clearAllAt = 0;
      else hadError = true;
    }
    for (const [k, del] of Object.entries(raw.deletes || {})) {
      let q = supabaseClient.from('user_history').update({ last_played: null, loops_count: 0 }).eq('user_id', uid).eq('video_id', del.videoId);
      if (del.platform) q = q.eq('platform', del.platform);
      const { error } = await q;
      if (!error) delete raw.deletes[k];
      else hadError = true;
    }
    for (const [k, up] of Object.entries(raw.upserts || {})) {
      const row = { user_id: uid, video_id: up.videoId, platform: up.platform, last_played: up.lastPlayed };
      if (up.title && up.title !== 'Loading title...') row.title = up.title;
      const { error } = await supabaseClient.from('user_history').upsert(row, { onConflict: 'user_id, video_id, platform' });
      if (!error) delete raw.upserts[k];
      else hadError = true;
    }
    if (!hadError && !raw.clearAllAt && Object.keys(raw.deletes || {}).length === 0 && Object.keys(raw.upserts || {}).length === 0) {
      localStorage.removeItem('wor_pending_history_ops');
    } else {
      localStorage.setItem('wor_pending_history_ops', JSON.stringify(raw));
    }
  }

  async flushDirtySavedLoops() {
    if (!this.state.user || !window.supabaseClient) return;
    const dirtyMap = this._safeParseJson(localStorage.getItem('wor_dirty_saved_loops') || '{}', {});
    const videoIds = Object.keys(dirtyMap);
    if (videoIds.length === 0) return;

    const savedLoops = this._safeParseJson(localStorage.getItem('wor_saved_loops') || '{}', {});
    const historyDb = this.getDb('history');
    for (const vid of videoIds) {
      const meta = dirtyMap[vid];
      const loopObj = savedLoops[vid];
      if (!loopObj) {
        delete dirtyMap[vid];
        continue;
      }
      const platform = (meta && meta.platform) ||
        (this.state.currentVideo && this.state.currentVideo.id === vid ? (this.state.currentVideo.platform || this.state.currentPlatform) : null) ||
        ((historyDb.find(h => h && h.videoId === vid && h.userId === this.state.user.id) || {}).platform) ||
        'youtube';
      if (platform === 'local') {
        delete dirtyMap[vid];
        continue;
      }
      const title = (meta && meta.title && meta.title !== 'Loading title...' ? meta.title : null) ||
        ((historyDb.find(h => h && h.videoId === vid && h.platform === platform && h.userId === this.state.user.id) || {}).title) ||
        (this.state.currentVideo && this.state.currentVideo.id === vid ? this.state.currentVideo.title : '') ||
        '';
      const hasActiveHistory = historyDb.some(h => h && h.videoId === vid && h.platform === platform && h.userId === this.state.user.id && h.lastPlayed);
      const payload = {
        user_id: this.state.user.id,
        video_id: vid,
        platform: platform,
        saved_loop_data: loopObj
      };
      if (hasActiveHistory) payload.last_played = new Date().toISOString();
      if (title && title !== 'Loading title...') payload.title = title;
      const { error } = await supabaseClient.from('user_history').upsert(payload, { onConflict: 'user_id, video_id, platform' });
      if (!error) {
        delete dirtyMap[vid];
      }
    }
    if (Object.keys(dirtyMap).length === 0) {
      localStorage.removeItem('wor_dirty_saved_loops');
    } else {
      localStorage.setItem('wor_dirty_saved_loops', JSON.stringify(dirtyMap));
    }
  }

  flushPendingAnalyticsSync() {
    if (this._analyticsTimeout) {
      clearTimeout(this._analyticsTimeout);
      this._analyticsTimeout = null;
    }
    if (this.state && this.state.user && this.state.isSyncedFromSupabase && localStorage.getItem('wor_analytics_dirty') === 'true') {
      return this.pushToSupabase('analytics', this.getDb('analytics'));
    }
    return Promise.resolve();
  }

  async refreshFavoritesFromCloud(force = false) {
    if (!this.state.user || !window.supabaseClient) return;
    const now = Date.now();
    if (!force && this._lastFavoritesCloudRefresh && (now - this._lastFavoritesCloudRefresh) < 3000) return;
    this._lastFavoritesCloudRefresh = now;
    try {
      if (localStorage.getItem('wor_favorites_dirty') === 'true') {
        if (this.state.isSyncedFromSupabase) {
          await this.pushToSupabase('favorites', this.getDb('favorites'));
        }
        return;
      }
      const uid = this.state.user.id;
      const fetchEpoch = this._favoritesMutationEpoch || 0;
      const { data: favRows, error } = await supabaseClient.from('user_history')
        .select('video_id, platform, title, last_played, loops_count')
        .eq('user_id', uid)
        .eq('is_favorite', true);
      if (error || !favRows || localStorage.getItem('wor_favorites_dirty') === 'true' || (this._favoritesMutationEpoch || 0) !== fetchEpoch) return;
      const existingFavs = this.getDb('favorites');
      const otherUsersFavs = Array.isArray(existingFavs) ? existingFavs.filter(f => f && f.userId && f.userId !== uid) : [];
      const cloudFavs = favRows.map(h => ({
        id: 'fav_' + h.video_id,
        userId: uid,
        videoId: h.video_id,
        platform: h.platform,
        title: h.title,
        timestamp: h.last_played || new Date().toISOString()
      }));
      localStorage.setItem('wor_favorites', JSON.stringify([...otherUsersFavs, ...cloudFavs]));
      this.updateFavoriteButtonUI();
      if (this.state.activeTab === 'favorites') this.renderFavoritesTab();
    } catch (e) {
      console.warn("Failed to refresh favorites from cloud:", e);
    }
  }

  async refreshInstancesFromCloud(force = false) {
    if (!this.state.user || !window.supabaseClient) return;
    const now = Date.now();
    if (!force && this._lastInstancesCloudRefresh && (now - this._lastInstancesCloudRefresh) < 3000) return;
    this._lastInstancesCloudRefresh = now;
    try {
      if (localStorage.getItem('wor_instances_dirty') === 'true') {
        if (this.state.isSyncedFromSupabase) {
          await this.pushToSupabase('instances', this.getDb('instances'));
        }
        return;
      }
      const uid = this.state.user.id;
      const fetchEpoch = this._instancesMutationEpoch || 0;
      const { data: instances, error } = await supabaseClient.from('video_instances').select('*').eq('user_id', uid);
      if (error || !instances || localStorage.getItem('wor_instances_dirty') === 'true' || (this._instancesMutationEpoch || 0) !== fetchEpoch) return;
      const existingInstances = this.getDb('instances');
      const localNotes = this.getDb('notes');
      let notesUpdated = false;
      const nextInstances = {};

      Object.keys(existingInstances).forEach(id => {
        const inst = existingInstances[id];
        if (inst && inst.userId && inst.userId !== uid) {
          nextInstances[id] = inst;
        }
      });

      const cloudIdSet = new Set();
      instances.forEach(inst => {
        cloudIdSet.add(inst.id);
        nextInstances[inst.id] = {
          id: inst.id,
          videoId: inst.video_id,
          platform: inst.platform,
          title: inst.video_title,
          settings: inst.settings,
          userId: inst.user_id,
          createdAt: inst.created_at,
          updatedAt: inst.updated_at
        };
        if (inst.settings && Array.isArray(inst.settings.notes)) {
          if (inst.settings.notes.length > 0) {
            localNotes[inst.id] = inst.settings.notes;
            notesUpdated = true;
          } else if (localNotes[inst.id]) {
            delete localNotes[inst.id];
            notesUpdated = true;
          }
        }
      });

      Object.keys(existingInstances).forEach(id => {
        const inst = existingInstances[id];
        if (inst && (!inst.userId || inst.userId === uid) && !cloudIdSet.has(id) && localNotes[id]) {
          delete localNotes[id];
          notesUpdated = true;
        }
      });

      localStorage.setItem('wor_instances', JSON.stringify(nextInstances));
      if (this.state.currentInstanceId && !nextInstances[this.state.currentInstanceId]) {
        const prevInst = existingInstances[this.state.currentInstanceId];
        if (prevInst && (!prevInst.userId || prevInst.userId === uid)) {
          this.state.currentInstanceId = null;
          if (typeof this.updateSessionButtonsUI === 'function') this.updateSessionButtonsUI();
        }
      }
      if (notesUpdated) {
        localStorage.setItem('wor_notes', JSON.stringify(localNotes));
      }
      if (this.state.activeTab === 'saved-sessions' && typeof this.renderSavedSessionsTab === 'function') this.renderSavedSessionsTab();
      if (this.state.activeTab === 'notes' && typeof this.renderSavedNotesTab === 'function') this.renderSavedNotesTab();
    } catch (e) {
      console.warn("Failed to refresh sessions from cloud:", e);
    }
  }

  async refreshNotesFromCloud(force = false) {
    if (!this.state.user || !window.supabaseClient) return;
    const now = Date.now();
    if (!force && this._lastNotesCloudRefresh && (now - this._lastNotesCloudRefresh) < 3000) return;
    this._lastNotesCloudRefresh = now;
    try {
      if (localStorage.getItem('wor_notes_dirty') === 'true') {
        if (this.state.isSyncedFromSupabase) {
          await this.pushToSupabase('notes', this.getDb('notes'));
        }
        return;
      }
      const uid = this.state.user.id;
      const fetchEpoch = this._notesMutationEpoch || 0;
      const { data: notes, error } = await supabaseClient.from('notes').select('*').eq('user_id', uid);
      if (error || !notes || localStorage.getItem('wor_notes_dirty') === 'true' || (this._notesMutationEpoch || 0) !== fetchEpoch) return;
      const validNotePlatforms = this._getCloudNotePlatforms();
      const cloudNotes = {};
      notes.forEach(n => {
        const vId = `${n.platform}_${n.video_id}`;
        if (!cloudNotes[vId]) cloudNotes[vId] = [];
        cloudNotes[vId].push({
          id: n.id, userId: n.user_id, text: n.text, transcript: n.transcript || null,
          time: n.timestamp, timestamp: n.timestamp, timestampFormatted: n.timestamp_formatted
        });
      });
      Object.keys(cloudNotes).forEach(k => {
        cloudNotes[k].sort((a, b) => (Number(a.time) || 0) - (Number(b.time) || 0));
      });
      const existingNotes = this.getDb('notes');
      if (existingNotes.__titles) cloudNotes.__titles = existingNotes.__titles;
      if (existingNotes.__thumbnails) cloudNotes.__thumbnails = existingNotes.__thumbnails;
      Object.keys(existingNotes).forEach(k => {
        if (k === '__titles' || k === '__thumbnails') return;
        if (!validNotePlatforms.includes(k.split('_')[0])) {
          cloudNotes[k] = existingNotes[k];
        }
      });
      localStorage.setItem('wor_notes', JSON.stringify(cloudNotes));
      if (this.state.currentVideo && typeof this.renderNotes === 'function') this.renderNotes();
      if (this.state.activeTab === 'notes' && typeof this.renderSavedNotesTab === 'function') this.renderSavedNotesTab();
    } catch (e) {
      console.warn("Failed to refresh notes from cloud:", e);
    }
  }

  async refreshSettingsFromCloud(force = false) {
    if (!this.state.user || !window.supabaseClient) return;
    const now = Date.now();
    if (!force && this._lastSettingsCloudRefresh && (now - this._lastSettingsCloudRefresh) < 3000) return;
    this._lastSettingsCloudRefresh = now;
    try {
      if (localStorage.getItem('wor_shortcuts_dirty') === 'true' && this.state.isSyncedFromSupabase) {
        await this.pushToSupabase('shortcuts', this.getDb('shortcuts'));
      }
      if (localStorage.getItem('wor_analytics_dirty') === 'true' && this.state.isSyncedFromSupabase) {
        await this.pushToSupabase('analytics', this.getDb('analytics'));
      }
      const uid = this.state.user.id;
      const fetchAnalyticsEpoch = this._analyticsMutationEpoch || 0;
      const fetchShortcutsEpoch = this._shortcutsMutationEpoch || 0;
      const { data: settings, error } = await supabaseClient.from('user_settings').select('*').eq('user_id', uid).maybeSingle();
      if (error || !settings) return;
      if (localStorage.getItem('wor_shortcuts_dirty') !== 'true' && (this._shortcutsMutationEpoch || 0) === fetchShortcutsEpoch && settings.shortcuts) {
        localStorage.setItem('wor_shortcuts', JSON.stringify(settings.shortcuts));
        if (typeof this.reloadShortcuts === 'function') this.reloadShortcuts();
      }
      if (localStorage.getItem('wor_analytics_dirty') !== 'true' && (this._analyticsMutationEpoch || 0) === fetchAnalyticsEpoch && settings.analytics) {
        const deletedSegs = new Set(this._safeParseJson(localStorage.getItem('wor_deleted_loop_segments') || '[]', []));
        const dirtySegs = new Set(this._safeParseJson(localStorage.getItem('wor_dirty_loop_segment_ids') || '[]', []));
        const needsReconcile = !this._isReconciled('wor_analytics_reconciled_v1');
        const merged = this._mergeAnalyticsData(this.getDb('analytics'), settings.analytics, deletedSegs, {
          allowUnpushedLocal: needsReconcile,
          dirtySegIds: dirtySegs
        });
        localStorage.setItem('wor_analytics', JSON.stringify(merged));
        if (this.state.activeTab === 'saved-loops' && typeof this.renderSavedLoopsTab === 'function') this.renderSavedLoopsTab();
        if (this.state.activeTab === 'analytics' && typeof this.renderAnalyticsTab === 'function') this.renderAnalyticsTab();
      }
    } catch (e) {
      console.warn("Failed to refresh settings from cloud:", e);
    }
  }

  async refreshActiveDataFromCloud() {
    if (!this.state.user || !window.supabaseClient) return;
    await this.refreshPlaylistsFromCloud();
    if (localStorage.getItem('wor_favorites_dirty') === 'true' || this.state.activeTab === 'favorites' || this.state.currentVideo) {
      await this.refreshFavoritesFromCloud();
    }
    if (localStorage.getItem('wor_instances_dirty') === 'true' || this.state.activeTab === 'saved-sessions' || this.state.activeTab === 'notes' || Boolean(this.state.currentInstanceId)) {
      await this.refreshInstancesFromCloud();
    }
    if (localStorage.getItem('wor_notes_dirty') === 'true' || this.state.activeTab === 'notes' || this.state.currentVideo) {
      await this.refreshNotesFromCloud();
    }
    await this.refreshSettingsFromCloud();
    await this.flushPendingHistoryOps();
    await this.flushDirtySavedLoops();
    if (this.state.activeTab === 'history' && typeof this.renderHistoryTab === 'function') {
      this.renderHistoryTab();
    }
  }

  async refreshPlaylistsFromCloud() {
    if (!this.state.user || !window.supabaseClient) return;
    const now = Date.now();
    if (this._lastPlaylistCloudRefresh && (now - this._lastPlaylistCloudRefresh) < 3000) return;
    this._lastPlaylistCloudRefresh = now;
    try {
      const needsReconcile = !this._isReconciled('wor_playlists_reconciled_v2');
      if (needsReconcile) {
        const existingLocal = this.getDb('playlists');
        const userLocal = Array.isArray(existingLocal) ? existingLocal.filter(p => p && p.id && p.userId === this.state.user.id) : [];
        if (userLocal.length > 0) {
          localStorage.setItem('wor_playlists_dirty', 'true');
        } else {
          this._markReconciled('wor_playlists_reconciled_v2');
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
              const isReconciled = this._isReconciled('wor_playlists_reconciled_v2');
              if (isReconciled) {
                for (let idx = userPlaylists.length - 1; idx >= 0; idx--) {
                  const lp = userPlaylists[idx];
                  if (lp && !serverMap.has(lp.id) && !dirtyIds.has(lp.id)) {
                    userPlaylists.splice(idx, 1);
                  }
                }
              }
              const localMap = new Map(userPlaylists.map(p => [p.id, p]));
              let pulledRemoteChanges = isReconciled && (localMap.size !== latestPlaylists.filter(p => p.userId === this.state.user.id).length);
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
              const isReconciled = this._isReconciled('wor_playlists_reconciled_v2');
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
              const toInsert = rows.filter(r => !serverMap.has(r.id) && !explicitDeletedIds.has(r.id) && (!isReconciled || dirtyIds.has(r.id)));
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
            this._markReconciled('wor_playlists_reconciled_v2');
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
        this._notesPushChain = (this._notesPushChain || Promise.resolve()).then(async () => {
          if (!this.state.user || !window.supabaseClient) return;
          const uid = this.state.user.id;
          const pushEpoch = this._notesMutationEpoch || 0;
          const latestNotesDb = this.getDb('notes');
          const validPlatforms = this._getCloudNotePlatforms();

          const runNotesSync = async () => {
            const deletedIds = new Set(this._safeParseJson(localStorage.getItem('wor_deleted_notes') || '[]', []).map(String));
            const dirtyIds = new Set(this._safeParseJson(localStorage.getItem('wor_dirty_note_ids') || '[]', []).map(String));
            const clearedVideos = new Set(this._safeParseJson(localStorage.getItem('wor_cleared_note_videos') || '[]', []));
            const isReconciled = this._isReconciled('wor_notes_reconciled_v1');

            const userNotes = [];
            for (const vId in latestNotesDb) {
              if (vId === '__titles' || vId === '__thumbnails') continue;
              const parts = vId.split('_');
              if (!validPlatforms.includes(parts[0])) continue;
              const arr = latestNotesDb[vId];
              if (!Array.isArray(arr)) continue;
              arr.forEach(n => {
                if (!n || !n.id || deletedIds.has(String(n.id))) return;
                if (!n.userId || n.userId === uid) {
                  const tsVal = n.time !== undefined ? n.time : (n.timestamp || 0);
                  const m = Math.floor(tsVal / 60).toString().padStart(2, '0');
                  const s = Math.floor(tsVal % 60).toString().padStart(2, '0');
                  userNotes.push({
                    id: String(n.id),
                    user_id: uid,
                    video_id: parts.slice(1).join('_'),
                    platform: parts[0],
                    text: n.text,
                    transcript: n.transcript || null,
                    timestamp: tsVal,
                    timestamp_formatted: n.timestampFormatted || n.timestamp_formatted || `${m}:${s}`
                  });
                }
              });
            }

            // 1. Delete ONLY explicitly tombstoned notes — never wipe notes created on another device!
            if (deletedIds.size > 0) {
              const { error: delErr } = await supabaseClient.from('notes').delete().eq('user_id', uid).in('id', Array.from(deletedIds));
              if (delErr) return delErr;
            }

            // 2. Clear legacy user_history.notes_data for videos whose notes were cleared so reload never resurrects them
            for (const clearedVid of clearedVideos) {
              const parts = clearedVid.split('_');
              const plat = parts[0];
              const vid = parts.slice(1).join('_');
              if (validPlatforms.includes(plat) && vid) {
                await supabaseClient.from('user_history')
                  .update({ notes_data: [] })
                  .eq('user_id', uid)
                  .eq('platform', plat)
                  .eq('video_id', vid);
              }
            }

            // 3. Fetch server notes to pull-merge remote additions and insert/update only dirty local notes
            const { data: serverNotes, error: selErr } = await supabaseClient.from('notes').select('*').eq('user_id', uid);
            if (selErr) return selErr;
            const serverMap = new Map((serverNotes || []).map(sn => [String(sn.id), sn]));

            const toInsert = userNotes.filter(n => !serverMap.has(n.id) && (!isReconciled || dirtyIds.has(n.id)));
            const toUpdate = userNotes.filter(n => serverMap.has(n.id) && dirtyIds.has(n.id));

            for (const note of toInsert) {
              const { error: insErr } = await supabaseClient.from('notes').insert([note]);
              if (insErr) return insErr;
            }
            for (const note of toUpdate) {
              const { error: updErr } = await supabaseClient.from('notes')
                .update({
                  text: note.text,
                  transcript: note.transcript,
                  timestamp: note.timestamp,
                  timestamp_formatted: note.timestamp_formatted
                })
                .eq('id', note.id)
                .eq('user_id', uid);
              if (updErr) return updErr;
            }

            // Pull-merge remote notes added on another device if no new local edits happened mid-flight
            if (serverNotes && (this._notesMutationEpoch || 0) === pushEpoch) {
              const mergedDb = {};
              if (latestNotesDb.__titles) mergedDb.__titles = latestNotesDb.__titles;
              if (latestNotesDb.__thumbnails) mergedDb.__thumbnails = latestNotesDb.__thumbnails;
              Object.keys(latestNotesDb).forEach(k => {
                if (k === '__titles' || k === '__thumbnails') return;
                if (!validPlatforms.includes(k.split('_')[0])) {
                  mergedDb[k] = latestNotesDb[k];
                }
              });
              const updatedMap = new Map(toUpdate.map(n => [n.id, n]));
              serverNotes.forEach(sn => {
                const sid = String(sn.id);
                if (deletedIds.has(sid)) return;
                const src = updatedMap.get(sid) || sn;
                const vId = `${sn.platform}_${sn.video_id}`;
                if (!mergedDb[vId]) mergedDb[vId] = [];
                mergedDb[vId].push({
                  id: sid,
                  userId: uid,
                  text: src.text,
                  transcript: src.transcript || null,
                  time: src.timestamp,
                  timestamp: src.timestamp,
                  timestampFormatted: src.timestamp_formatted
                });
              });
              toInsert.forEach(n => {
                const vId = `${n.platform}_${n.video_id}`;
                if (!mergedDb[vId]) mergedDb[vId] = [];
                if (!mergedDb[vId].some(existing => String(existing.id) === n.id)) {
                  mergedDb[vId].push({
                    id: n.id,
                    userId: uid,
                    text: n.text,
                    transcript: n.transcript || null,
                    time: n.timestamp,
                    timestamp: n.timestamp,
                    timestampFormatted: n.timestamp_formatted
                  });
                }
              });
              Object.keys(mergedDb).forEach(k => {
                if (Array.isArray(mergedDb[k])) {
                  mergedDb[k].sort((a, b) => (Number(a.time) || 0) - (Number(b.time) || 0));
                }
              });
              localStorage.setItem('wor_notes', JSON.stringify(mergedDb));
              if (this.state.currentVideo && typeof this.renderNotes === 'function') this.renderNotes();
              if (this.state.activeTab === 'notes' && typeof this.renderSavedNotesTab === 'function') this.renderSavedNotesTab();
            }
            return null;
          };

          let syncErr = await runNotesSync();
          if (syncErr && (syncErr.code === 'PGRST301' || (syncErr.message || '').toLowerCase().includes('jwt'))) {
            try {
              const { data: refData, error: refErr } = await supabaseClient.auth.refreshSession();
              if (!refErr && refData && refData.session) syncErr = await runNotesSync();
            } catch (e) { /* ignore */ }
          }

          if (!syncErr) {
            this._markReconciled('wor_notes_reconciled_v1');
            if ((this._notesMutationEpoch || 0) === pushEpoch) {
              localStorage.removeItem('wor_notes_dirty');
              localStorage.removeItem('wor_dirty_note_ids');
              localStorage.removeItem('wor_deleted_notes');
              localStorage.removeItem('wor_cleared_note_videos');
            }
          } else if (syncErr.code === '42501' || (syncErr.message || '').toLowerCase().includes('row-level security') || (syncErr.message || '').toLowerCase().includes('limit')) {
            localStorage.removeItem('wor_notes_dirty');
            localStorage.removeItem('wor_dirty_note_ids');
            this.openUpgradeModal("Free tier limit: Notes can only be added to 5 videos. Please upgrade to Pro.");
            await this.syncFromSupabase();
          } else {
            console.warn("Notes cloud sync deferred (saved locally):", syncErr);
          }
        }).catch(err => console.error("Notes push queue error:", err));
        await this._notesPushChain;
      } else if (key === 'shortcuts') {
        this._settingsPushChain = (this._settingsPushChain || Promise.resolve()).then(async () => {
          if (!this.state.user || !window.supabaseClient) return;
          const uid = this.state.user.id;
          const pushEpoch = this._shortcutsMutationEpoch || 0;
          const latestShortcuts = this.getDb('shortcuts');
          const { data: existingRow } = await supabaseClient.from('user_settings').select('shortcuts').eq('user_id', uid).maybeSingle();
          const mergedShortcuts = { ...((existingRow && existingRow.shortcuts) || {}), ...(latestShortcuts || {}) };
          const { error } = await supabaseClient.from('user_settings').upsert({ user_id: uid, shortcuts: mergedShortcuts });
          if (!error) {
            if ((this._shortcutsMutationEpoch || 0) === pushEpoch) {
              localStorage.setItem('wor_shortcuts', JSON.stringify(mergedShortcuts));
              localStorage.removeItem('wor_shortcuts_dirty');
            }
          } else {
            console.warn("Shortcuts cloud sync deferred:", error);
          }
        }).catch(err => console.error("Shortcuts push queue error:", err));
        await this._settingsPushChain;
      } else if (key === 'analytics') {
        this._settingsPushChain = (this._settingsPushChain || Promise.resolve()).then(async () => {
          if (!this.state.user || !window.supabaseClient) return;
          const uid = this.state.user.id;
          const pushEpoch = this._analyticsMutationEpoch || 0;
          const deletedSegs = new Set(this._safeParseJson(localStorage.getItem('wor_deleted_loop_segments') || '[]', []));
          const dirtySegs = new Set(this._safeParseJson(localStorage.getItem('wor_dirty_loop_segment_ids') || '[]', []));
          const needsReconcile = !this._isReconciled('wor_analytics_reconciled_v1');
          const latestLocal = this.getDb('analytics');
          const pushedSegSnapshots = new Map();
          dirtySegs.forEach(segKey => {
            const segVal = latestLocal && latestLocal.segments ? latestLocal.segments[segKey] : undefined;
            pushedSegSnapshots.set(segKey, segVal ? JSON.stringify(segVal) : null);
          });

          const runAnalyticsSync = async () => {
            const { data: existingRow, error: selErr } = await supabaseClient.from('user_settings').select('analytics').eq('user_id', uid).maybeSingle();
            if (selErr) return selErr;
            const mergedAnalytics = this._mergeAnalyticsData(latestLocal, (existingRow && existingRow.analytics) || {}, deletedSegs, {
              allowUnpushedLocal: needsReconcile,
              dirtySegIds: dirtySegs
            });
            const { error: upErr } = await supabaseClient.from('user_settings').upsert({ user_id: uid, analytics: mergedAnalytics });
            if (upErr) return upErr;
            if ((this._analyticsMutationEpoch || 0) === pushEpoch) {
              localStorage.setItem('wor_analytics', JSON.stringify(mergedAnalytics));
              if (this.state.activeTab === 'saved-loops' && typeof this.renderSavedLoopsTab === 'function') this.renderSavedLoopsTab();
              if (this.state.activeTab === 'analytics' && typeof this.renderAnalyticsTab === 'function') this.renderAnalyticsTab();
            }
            return null;
          };

          let syncErr = await runAnalyticsSync();
          if (syncErr && (syncErr.code === 'PGRST301' || (syncErr.message || '').toLowerCase().includes('jwt'))) {
            try {
              const { data: refData, error: refErr } = await supabaseClient.auth.refreshSession();
              if (!refErr && refData && refData.session) syncErr = await runAnalyticsSync();
            } catch (e) { /* ignore */ }
          }

          if (!syncErr) {
            this._markReconciled('wor_analytics_reconciled_v1');
            try {
              const currentAnalytics = this.getDb('analytics');
              const remainingDirty = new Set(this._safeParseJson(localStorage.getItem('wor_dirty_loop_segment_ids') || '[]', []));
              pushedSegSnapshots.forEach((snap, segKey) => {
                const curVal = currentAnalytics && currentAnalytics.segments ? currentAnalytics.segments[segKey] : undefined;
                const curSnap = curVal ? JSON.stringify(curVal) : null;
                if (curSnap === snap || curSnap === null) {
                  remainingDirty.delete(segKey);
                }
              });
              if (remainingDirty.size === 0) localStorage.removeItem('wor_dirty_loop_segment_ids');
              else localStorage.setItem('wor_dirty_loop_segment_ids', JSON.stringify(Array.from(remainingDirty)));
            } catch (e) { /* ignore */ }
            if ((this._analyticsMutationEpoch || 0) === pushEpoch) {
              localStorage.removeItem('wor_analytics_dirty');
              localStorage.removeItem('wor_deleted_loop_segments');
            }
          } else {
            console.warn("Analytics cloud sync deferred:", syncErr);
          }
        }).catch(err => console.error("Analytics push queue error:", err));
        await this._settingsPushChain;
      } else if (key === 'instances') {
        this._instancesPushChain = (this._instancesPushChain || Promise.resolve()).then(async () => {
          if (!this.state.user || !window.supabaseClient) return;
          const uid = this.state.user.id;
          const pushEpoch = this._instancesMutationEpoch || 0;
          const latestInstances = this.getDb('instances');

          const runInstancesSync = async () => {
            const deletedIds = new Set(this._safeParseJson(localStorage.getItem('wor_deleted_instances') || '[]', []));
            const dirtyIds = new Set(this._safeParseJson(localStorage.getItem('wor_dirty_instance_ids') || '[]', []));
            const isReconciled = this._isReconciled('wor_instances_reconciled_v1');

            if (deletedIds.size > 0) {
              const { error: delErr } = await supabaseClient.from('video_instances').delete().eq('user_id', uid).in('id', Array.from(deletedIds));
              if (delErr) return delErr;
            }

            const { data: serverInstances, error: selErr } = await supabaseClient.from('video_instances').select('*').eq('user_id', uid);
            if (selErr) return selErr;
            const serverMap = new Map((serverInstances || []).map(si => [si.id, si]));

            const userInstList = [];
            Object.keys(latestInstances).forEach(uuid => {
              const inst = latestInstances[uuid];
              if (!inst || deletedIds.has(uuid)) return;
              if (!inst.userId || inst.userId === uid) {
                userInstList.push({
                  id: inst.id || uuid,
                  user_id: uid,
                  video_id: inst.videoId,
                  platform: inst.platform,
                  video_title: inst.title,
                  settings: inst.settings || {},
                  updated_at: inst.updatedAt || new Date().toISOString()
                });
              }
            });

            const toInsert = userInstList.filter(i => !serverMap.has(i.id) && (!isReconciled || dirtyIds.has(i.id)));
            const toUpdate = userInstList.filter(i => serverMap.has(i.id) && dirtyIds.has(i.id));

            if (toInsert.length > 0) {
              const { error: insErr } = await supabaseClient.from('video_instances').insert(toInsert);
              if (insErr) return insErr;
            }
            for (const inst of toUpdate) {
              const { error: updErr } = await supabaseClient.from('video_instances')
                .update({
                  video_id: inst.video_id,
                  platform: inst.platform,
                  video_title: inst.video_title,
                  settings: inst.settings,
                  updated_at: inst.updated_at
                })
                .eq('id', inst.id)
                .eq('user_id', uid);
              if (updErr) return updErr;
            }

            // Pull-merge remote sessions and prune sessions deleted on another device
            if (serverInstances && (this._instancesMutationEpoch || 0) === pushEpoch) {
              const nextInstances = {};
              const localNotes = this.getDb('notes');
              let notesUpdated = false;
              Object.keys(latestInstances).forEach(id => {
                const inst = latestInstances[id];
                if (inst && inst.userId && inst.userId !== uid) {
                  nextInstances[id] = inst;
                }
              });
              const updatedMap = new Map(toUpdate.map(i => [i.id, i]));
              serverInstances.forEach(si => {
                if (deletedIds.has(si.id)) return;
                const upd = updatedMap.get(si.id);
                const mergedInst = {
                  id: si.id,
                  videoId: upd ? upd.video_id : si.video_id,
                  platform: upd ? upd.platform : si.platform,
                  title: upd ? upd.video_title : si.video_title,
                  settings: upd ? upd.settings : si.settings,
                  userId: uid,
                  createdAt: si.created_at,
                  updatedAt: upd ? upd.updated_at : si.updated_at
                };
                nextInstances[si.id] = mergedInst;
                if (mergedInst.settings && Array.isArray(mergedInst.settings.notes)) {
                  if (mergedInst.settings.notes.length > 0) {
                    localNotes[si.id] = mergedInst.settings.notes;
                    notesUpdated = true;
                  } else if (localNotes[si.id]) {
                    delete localNotes[si.id];
                    notesUpdated = true;
                  }
                }
              });
              toInsert.forEach(ins => {
                nextInstances[ins.id] = {
                  id: ins.id,
                  videoId: ins.video_id,
                  platform: ins.platform,
                  title: ins.video_title,
                  settings: ins.settings,
                  userId: uid,
                  createdAt: ins.updated_at,
                  updatedAt: ins.updated_at
                };
              });
              Object.keys(latestInstances).forEach(id => {
                const inst = latestInstances[id];
                if (inst && (!inst.userId || inst.userId === uid) && !nextInstances[id] && localNotes[id]) {
                  delete localNotes[id];
                  notesUpdated = true;
                }
              });
              localStorage.setItem('wor_instances', JSON.stringify(nextInstances));
              if (notesUpdated) localStorage.setItem('wor_notes', JSON.stringify(localNotes));
              if (this.state.activeTab === 'saved-sessions' && typeof this.renderSavedSessionsTab === 'function') this.renderSavedSessionsTab();
            }
            return null;
          };

          let syncErr = await runInstancesSync();
          if (syncErr && (syncErr.code === 'PGRST301' || (syncErr.message || '').toLowerCase().includes('jwt'))) {
            try {
              const { data: refData, error: refErr } = await supabaseClient.auth.refreshSession();
              if (!refErr && refData && refData.session) syncErr = await runInstancesSync();
            } catch (e) { /* ignore */ }
          }

          if (!syncErr) {
            this._markReconciled('wor_instances_reconciled_v1');
            if ((this._instancesMutationEpoch || 0) === pushEpoch) {
              localStorage.removeItem('wor_instances_dirty');
              localStorage.removeItem('wor_dirty_instance_ids');
              localStorage.removeItem('wor_deleted_instances');
            }
          } else {
            console.warn("Sessions cloud sync deferred (saved locally):", syncErr);
          }
        }).catch(err => console.error("Instances push queue error:", err));
        await this._instancesPushChain;
      } else if (key === 'favorites') {
        this._favoritesPushChain = (this._favoritesPushChain || Promise.resolve()).then(async () => {
          if (!this.state.user || !window.supabaseClient) return;
          const uid = this.state.user.id;
          const pushEpoch = this._favoritesMutationEpoch || 0;
          const latestFavs = this.getDb('favorites');

          const runFavSync = async () => {
            const dirtyAdds = this._safeParseJson(localStorage.getItem('wor_dirty_fav_adds') || '{}', {});
            const dirtyRemoves = new Set(this._safeParseJson(localStorage.getItem('wor_dirty_fav_removes') || '[]', []));
            const isReconciled = this._isReconciled('wor_favorites_reconciled_v1');

            // 1. Set is_favorite = false ONLY for explicitly removed favorites — never wipe favorites added on another device!
            for (const remKey of dirtyRemoves) {
              const idx = remKey.indexOf('_');
              if (idx === -1) continue;
              const plat = remKey.slice(0, idx);
              const vid = remKey.slice(idx + 1);
              const { error: remErr } = await supabaseClient.from('user_history')
                .update({ is_favorite: false })
                .eq('user_id', uid)
                .eq('platform', plat)
                .eq('video_id', vid);
              if (remErr) return remErr;
            }

            // 2. Build upsert list for dirty adds (plus unreconciled local favorites on initial migration)
            const addsMap = new Map();
            Object.keys(dirtyAdds).forEach(fk => {
              if (!dirtyRemoves.has(fk) && dirtyAdds[fk]) addsMap.set(fk, dirtyAdds[fk]);
            });
            if (!isReconciled && Array.isArray(latestFavs)) {
              latestFavs.forEach(f => {
                if (!f || (f.userId && f.userId !== uid) || !f.platform || f.platform === 'local') return;
                const vid = f.videoId || f.id;
                if (!vid || String(vid).startsWith('fav_')) return;
                const fk = `${f.platform}_${vid}`;
                if (!dirtyRemoves.has(fk) && !addsMap.has(fk)) {
                  addsMap.set(fk, { videoId: vid, platform: f.platform, title: f.title || 'Unknown Video' });
                }
              });
            }

            const upsertRows = Array.from(addsMap.values())
              .filter(a => a && a.videoId && !String(a.videoId).startsWith('fav_') && a.platform && a.platform !== 'local')
              .map(a => ({
                user_id: uid,
                video_id: a.videoId,
                platform: a.platform,
                title: a.title || 'Unknown Video',
                is_favorite: true
              }));

            if (upsertRows.length > 0) {
              const { error: upErr } = await supabaseClient.from('user_history')
                .upsert(upsertRows, { onConflict: 'user_id, video_id, platform' });
              if (upErr) return upErr;
            }

            // 3. Pull-merge latest server favorites so open tabs pick up favorites from other devices
            const { data: serverFavs, error: selErr } = await supabaseClient.from('user_history')
              .select('video_id, platform, title, last_played')
              .eq('user_id', uid)
              .eq('is_favorite', true);
            if (!selErr && serverFavs && (this._favoritesMutationEpoch || 0) === pushEpoch) {
              const otherUsersFavs = Array.isArray(latestFavs) ? latestFavs.filter(f => f && f.userId && f.userId !== uid) : [];
              const localTimestampMap = new Map(
                (Array.isArray(latestFavs) ? latestFavs : [])
                  .filter(f => f && (!f.userId || f.userId === uid))
                  .map(f => [`${f.platform}_${f.videoId || f.id}`, f.timestamp])
              );
              const cloudFavs = serverFavs.map(sf => ({
                id: 'fav_' + sf.video_id,
                userId: uid,
                videoId: sf.video_id,
                platform: sf.platform,
                title: sf.title,
                timestamp: localTimestampMap.get(`${sf.platform}_${sf.video_id}`) || sf.last_played || new Date().toISOString()
              }));
              localStorage.setItem('wor_favorites', JSON.stringify([...otherUsersFavs, ...cloudFavs]));
              this.updateFavoriteButtonUI();
              if (this.state.activeTab === 'favorites') this.renderFavoritesTab();
            }
            return null;
          };

          let syncErr = await runFavSync();
          if (syncErr && (syncErr.code === 'PGRST301' || (syncErr.message || '').toLowerCase().includes('jwt'))) {
            try {
              const { data: refData, error: refErr } = await supabaseClient.auth.refreshSession();
              if (!refErr && refData && refData.session) syncErr = await runFavSync();
            } catch (e) { /* ignore */ }
          }

          if (!syncErr) {
            this._markReconciled('wor_favorites_reconciled_v1');
            if ((this._favoritesMutationEpoch || 0) === pushEpoch) {
              localStorage.removeItem('wor_favorites_dirty');
              localStorage.removeItem('wor_dirty_fav_adds');
              localStorage.removeItem('wor_dirty_fav_removes');
            }
          } else {
            console.warn("Favorites cloud sync deferred (saved locally):", syncErr);
          }
        }).catch(err => console.error("Favorites push queue error:", err));
        await this._favoritesPushChain;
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
