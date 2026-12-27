class LoopsMixin {
  // ADVANCED PRO LOOP CONTROLS
  // ==========================================
  enforcePremiumFeature(message) {
    if (this.getUserTier() === 'free') {
      this.openUpgradeModal(message || "This advanced feature is only available for Premium and Pro users!");
      return false;
    }
    return true;
  }

  fineTuneLoop(point, amount, segIndex = null) {
    if (!this.state.currentVideo) return;
    const MIN_GAP = 0.2;
    let target = this.state.abLoop;
    if (segIndex !== null && this.state.abLoop.multiSegments && this.state.abLoop.multiSegments[segIndex]) {
      const startEl = document.getElementById(`multi-start-${segIndex}`);
      const endEl = document.getElementById(`multi-end-${segIndex}`);
      if (startEl && startEl._cascadingTime && endEl && endEl._cascadingTime) {
         let currentStart = startEl._cascadingTime.getValue();
         let currentEnd = endEl._cascadingTime.getValue();
         if (isNaN(currentStart)) currentStart = 0;
         if (isNaN(currentEnd) || currentEnd === 0) currentEnd = this.state.currentVideoDuration || 3600;
         
         let newStart = currentStart;
         let newEnd = currentEnd;
         
         if (point === 'start') {
           newStart = Math.max(0, Math.min(newStart + amount, Math.max(0, newEnd - MIN_GAP)));
           startEl._cascadingTime.setValue(newStart);
           if (startEl._cascadingTime.onChange) startEl._cascadingTime.onChange(newStart, startEl);
         } else {
           newEnd = Math.max(newStart + MIN_GAP, Math.min(this.state.currentVideoDuration || 3600, newEnd + amount));
           endEl._cascadingTime.setValue(newEnd);
           if (endEl._cascadingTime.onChange) endEl._cascadingTime.onChange(newEnd, endEl);
         }
      }
      return;
    } else {
      if (!this.state.abLoop.active) {
        this.state.abLoop.active = true;
        this.state.abLoop.start = 0;
        this.state.abLoop.end = this.state.currentVideoDuration || 0;
      }
    }
    
    let newStart = target.start || 0;
    let newEnd = target.end || 0;
    if (newEnd <= 0) {
      newEnd = this.state.currentVideoDuration || 0;
      if (newEnd <= 0) return;
      target.end = newEnd;
    }
    
    if (point === 'start') {
      newStart = Math.max(0, Math.min(newStart + amount, Math.max(0, newEnd - MIN_GAP)));
      target.start = newStart;
      this.elements.abStart.value = this.formatTime(newStart);
      this.seekToTime(newStart);
    } else {
      let maxTime = this.state.currentVideoDuration || Math.max(newEnd, newStart + MIN_GAP);
      newEnd = Math.max(newStart + MIN_GAP, Math.min(maxTime, newEnd + amount));
      target.end = newEnd;
      this.elements.abEnd.value = this.formatTime(newEnd);
      this.seekToTime(Math.max(0, newEnd - 0.5));
    }
    
    if (this.updateTimelineUI) this.updateTimelineUI();
    if (typeof this.saveLoopData === 'function') this.saveLoopData();
  }

  shiftLoop(direction, segIndex = null) {
    
    let target = this.state.abLoop;
    if (segIndex !== null && this.state.abLoop.multiSegments && this.state.abLoop.multiSegments[segIndex]) {
      const startEl = document.getElementById(`multi-start-${segIndex}`);
      const endEl = document.getElementById(`multi-end-${segIndex}`);
      if (startEl && startEl._cascadingTime && endEl && endEl._cascadingTime) {
         let currentStart = startEl._cascadingTime.getValue();
         let currentEnd = endEl._cascadingTime.getValue();
         if (isNaN(currentStart)) currentStart = 0;
         if (isNaN(currentEnd) || currentEnd === 0) currentEnd = this.state.currentVideoDuration || 3600;
         
         const duration = currentEnd - currentStart;
         let newStart = currentStart + (duration * direction);
         let newEnd = currentEnd + (duration * direction);
         
         const maxTime = this.state.currentVideoDuration || newEnd;
         if (newStart < 0) {
           newStart = 0;
           newEnd = duration;
         } else if (newEnd > maxTime) {
           newEnd = maxTime;
           newStart = maxTime - duration;
           if (newStart < 0) newStart = 0;
         }
         
         startEl._cascadingTime.setValue(newStart);
         endEl._cascadingTime.setValue(newEnd);
         if (startEl._cascadingTime.onChange) startEl._cascadingTime.onChange(newStart, startEl);
         if (endEl._cascadingTime.onChange) endEl._cascadingTime.onChange(newEnd, endEl);
      }
      return;
    } else {
      if (!this.state.abLoop.active) {
        this.state.abLoop.active = true;
        this.state.abLoop.start = 0;
        this.state.abLoop.end = this.state.currentVideoDuration || 0;
      }
    }
    
    const duration = target.end - target.start;
    let newStart = target.start + (duration * direction);
    let newEnd = target.end + (duration * direction);
    
    const maxTime = this.state.currentVideoDuration || newEnd;
    
    if (newStart < 0) {
      newStart = 0;
      newEnd = duration;
    } else if (newEnd > maxTime) {
      newEnd = maxTime;
      newStart = maxTime - duration;
    }
    
    target.start = newStart;
    target.end = newEnd;
    
    this.elements.abStart.value = this.formatTime(newStart);
    this.elements.abEnd.value = this.formatTime(newEnd);
    this.seekToTime(newStart);
    
    if (this.updateTimelineUI) this.updateTimelineUI();
    if (typeof this.saveLoopData === 'function') this.saveLoopData();
  }

  scaleLoop(multiplier, segIndex = null) {
    
    let target = this.state.abLoop;
    if (segIndex !== null && this.state.abLoop.multiSegments && this.state.abLoop.multiSegments[segIndex]) {
      const startEl = document.getElementById(`multi-start-${segIndex}`);
      const endEl = document.getElementById(`multi-end-${segIndex}`);
      if (startEl && startEl._cascadingTime && endEl && endEl._cascadingTime) {
         let currentStart = startEl._cascadingTime.getValue();
         let currentEnd = endEl._cascadingTime.getValue();
         if (isNaN(currentStart)) currentStart = 0;
         if (isNaN(currentEnd) || currentEnd === 0) currentEnd = this.state.currentVideoDuration || 3600;
         
         const duration = currentEnd - currentStart;
         const newDuration = duration * multiplier;
         
         let newEnd = currentStart + newDuration;
         const maxTime = this.state.currentVideoDuration || newEnd;
         
         if (newEnd > maxTime) newEnd = maxTime;
         if (newEnd < currentStart + 0.1) newEnd = currentStart + 0.1;
         
         endEl._cascadingTime.setValue(newEnd);
         if (endEl._cascadingTime.onChange) endEl._cascadingTime.onChange(newEnd, endEl);
      }
      return;
    } else {
      if (!this.state.abLoop.active) {
        this.state.abLoop.active = true;
        this.state.abLoop.start = 0;
        this.state.abLoop.end = this.state.currentVideoDuration || 0;
      }
    }
    
    const duration = target.end - target.start;
    const newDuration = duration * multiplier;
    
    let newEnd = target.start + newDuration;
    const maxTime = this.state.currentVideoDuration || newEnd;
    
    if (newEnd > maxTime) newEnd = maxTime;
    if (newEnd <= target.start) newEnd = target.start + 0.1;
    
    target.end = newEnd;
    
    this.elements.abEnd.value = this.formatTime(newEnd);
    
    if (this.updateTimelineUI) this.updateTimelineUI();
    if (typeof this.saveLoopData === 'function') this.saveLoopData();
  }

  toggleAutoTempo(e) {
    this.state.isAutoTempoEnabled = e.target.checked;
    
    const speedSelect = document.getElementById('playback-speed');
    if (speedSelect) {
      if (this.state.isAutoTempoEnabled) {
        if (this.state.playbackRate !== 1) {
          this.setPlaybackSpeed(1);
        }
      } else {
        // Remove all temporary Auto options when disabling
        Array.from(speedSelect.options).forEach(opt => {
          if (opt.text.includes('(Auto)')) speedSelect.removeChild(opt);
        });
        if (this.state.playbackRate !== 1) {
          this.setPlaybackSpeed(1);
        }
      }
    }
    
    if (this.state.isAutoTempoEnabled) {
      this.showToast("Gradual Tempo enabled! Speed increases slightly each loop.", "trending-up");
    }
  }

  // Removed toggleABLoop function

  async checkABLoop() {
    if (!this.state.abLoop.active) return;
    if (this.state.abLoop.isChecking) return;
    
    this.state.abLoop.isChecking = true;
    
    try {
      await Promise.race([
        this._doCheckABLoop(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 1000))
      ]);
    } catch (e) {
      if (typeof DEBUG_MODE !== 'undefined' && DEBUG_MODE) console.warn("checkABLoop timeout/error:", e);
    } finally {
      this.state.abLoop.isChecking = false;
      if (this.state.abLoop.active) {
        this.state.abLoop.timer = setTimeout(() => this.checkABLoop(), 50);
      }
    }
  }

  async _doCheckABLoop() {
    const t = await this.getCurrentTime();
    const prevT = this.state.abLoop.lastTime || 0;
    this.state.abLoop.lastTime = t;
    
    if (!this.state.abLoop.multiSegments || this.state.abLoop.multiSegments.length === 0) {
      this.state.abLoop.multiSegments = [{ start: null, end: null }];
    }
    const segments = this.state.isMultiSegment ? this.state.abLoop.multiSegments : [{ start: this.state.abLoop.start !== null ? this.state.abLoop.start : 0, end: this.state.abLoop.end !== null ? this.state.abLoop.end : (this.state.currentVideoDuration || 0), speed: this.state.playbackRate || 1.0 }];
    const validSegmentsCount = segments.filter(seg => seg.start !== null && seg.end !== null).length;
    
    if (validSegmentsCount === 0) {
      const start = this.state.abLoop.start || 0;
      const end = this.state.abLoop.end || this.state.currentVideoDuration || 0;
      if (end <= start + 0.05) return;
      if (end > 0 && t >= end - 0.05) {
        if (!this.state.abLoop.isLoopSeeking) {
          this.state.abLoop.isLoopSeeking = true;
          if (this.incrementLoops()) return;
          this.seekToTime(start);
          setTimeout(() => { this.state.abLoop.isLoopSeeking = false; }, 1500);
        }
      } else if (t < start - 0.5) {
        this.seekToTime(start);
      } else if (t < end - Math.min(0.5, (end - start) * 0.5)) {
        this.state.abLoop.isLoopSeeking = false;
      }
      return;
    }
    
    let currentSegIndex = this.state.abLoop.currentSegmentIndex || 0;
    
    if (!segments[currentSegIndex] || segments[currentSegIndex].start === null || segments[currentSegIndex].end === null) {
      // The user is currently focused on an uninitialized segment (e.g. they just clicked Add Segment).
      // Let the video play normally so they can find their timestamps. Do not force a seek.
      return;
    }
    
    const seg = segments[currentSegIndex];
    if (seg.end <= (seg.start || 0) + 0.05) return;
    
    const now = Date.now();
    if (this.state.abLoop.lastLoopAdvance && now - this.state.abLoop.lastLoopAdvance < 350) {
      return;
    }
    
    // NEW LOGIC
    // 1. Is 't' inside ANY valid segment?
    const activeSegIndex = segments.findIndex(s => {
      if (s.start === null || s.end === null || s.end <= s.start + 0.05) return false;
      const endCheck = (s.end - s.start > 0.15) ? (s.end - 0.05) : s.end;
      return t >= s.start && t < endCheck;
    });
    
    if (activeSegIndex !== -1) {
      if (activeSegIndex !== currentSegIndex) {
        // User manually seeked into a different segment
        this.state.abLoop.currentSegmentIndex = activeSegIndex;
        
        // Update speed for new segment
        const newSegSpeed = segments[activeSegIndex].speed || 1.0;
        if (this.state.playbackRate !== newSegSpeed) {
          this.setPlaybackSpeed(newSegSpeed, true);
        }
        if (this.updateTimelineUI) this.updateTimelineUI();
      }
      return; // All good, playing inside a valid segment
    }
    
    // 2. Not in any segment. Did we just naturally finish the current segment?
    // Trigger slightly early (0.05s) to prevent audio stutter/blip past the end point
    if (seg.end > 0 && t >= seg.end - 0.05 && t < seg.end + 1.5) {
      this.state.abLoop.lastLoopAdvance = now;
      this.advanceLoopSegment();
      return;
    }
    
    // 2.5. Natural loop jump (YouTube's native loop=1 skipped the t >= seg.end check)
    if (seg.end > 0 && prevT > seg.end - 2.0 && t < (seg.start !== null ? seg.start : 0) + 2.0) {
      this.state.abLoop.lastLoopAdvance = now;
      if (this.advanceLoopSegment()) return;
      return;
    }
    
    // 3. User manually seeked outside of any valid segment (into a gap, or out of bounds)
    this.state.abLoop.lastLoopAdvance = now;
    let nextIdx = segments.findIndex(s => s.start !== null && s.start >= t);
    if (nextIdx !== -1) {
      this.state.abLoop.currentSegmentIndex = nextIdx;
      const newSegSpeed = segments[nextIdx].speed || 1.0;
      if (this.state.playbackRate !== newSegSpeed) {
        this.setPlaybackSpeed(newSegSpeed, true);
      }
      this.seekToTime(segments[nextIdx].start);
      if (this.updateTimelineUI) this.updateTimelineUI();
    } else {
      // Seeked past the last segment. Wrap around to the first valid segment.
      let firstIdx = segments.findIndex(s => s.start !== null && s.end !== null);
      if (firstIdx === -1) firstIdx = 0;
      this.state.abLoop.currentSegmentIndex = firstIdx;
      const newSegSpeed = segments[firstIdx].speed || 1.0;
      if (this.state.playbackRate !== newSegSpeed) {
        this.setPlaybackSpeed(newSegSpeed, true);
      }
      this.seekToTime(segments[firstIdx].start);
      if (this.updateTimelineUI) this.updateTimelineUI();
    }
  }

  advanceLoopSegment() {
    if (!this.state.isMultiSegment || !this.state.abLoop.multiSegments || this.state.abLoop.multiSegments.length === 0) {
      if (this.incrementLoops()) return true;
      this.seekToTime(this.state.abLoop.start || 0);
      return false;
    }
    
    const segments = this.state.abLoop.multiSegments;
    let currentSegIndex = this.state.abLoop.currentSegmentIndex || 0;
    let nextIndex = currentSegIndex + 1;
    
    while (nextIndex < segments.length && (segments[nextIndex].start === null || segments[nextIndex].end === null)) {
      nextIndex++;
    }
    
    if (nextIndex >= segments.length) {
      nextIndex = segments.findIndex(s => s.start !== null && s.end !== null);
      
      if (this.incrementLoops()) return true;
    }
    if (nextIndex === -1 || !segments[nextIndex]) {
      this.seekToTime(this.state.abLoop.start || 0);
      return false;
    }
    
    this.state.abLoop.currentSegmentIndex = nextIndex;
    
    const newSegSpeed = segments[nextIndex].speed || 1.0;
      if (this.state.playbackRate !== newSegSpeed) {
        this.setPlaybackSpeed(newSegSpeed, true);
      }
      this.seekToTime(segments[nextIndex].start);
    
    if (this.updateTimelineUI) this.updateTimelineUI();
    return false;
  }

  jumpToLoopSegment(direction) {
    if (!this.state.isMultiSegment || !this.state.abLoop.multiSegments || this.state.abLoop.multiSegments.length === 0) return;
    
    const segments = this.state.abLoop.multiSegments;
    let currentSegIndex = this.state.abLoop.currentSegmentIndex || 0;
    
    let nextIndex = currentSegIndex + direction;
    while (nextIndex >= 0 && nextIndex < segments.length && (segments[nextIndex].start === null || segments[nextIndex].end === null)) {
      nextIndex += direction;
    }
    
    if (nextIndex >= segments.length) {
      nextIndex = segments.findIndex(s => s.start !== null && s.end !== null);
    } else if (nextIndex < 0) {
      for (let i = segments.length - 1; i >= 0; i--) {
        if (segments[i].start !== null && segments[i].end !== null) {
          nextIndex = i;
          break;
        }
      }
    }
    
    if (nextIndex === -1 || nextIndex === currentSegIndex) return;
    
    this.state.abLoop.currentSegmentIndex = nextIndex;
    
    const newSegSpeed = segments[nextIndex].speed || 1.0;
      if (this.state.playbackRate !== newSegSpeed) {
        this.setPlaybackSpeed(newSegSpeed, true);
      }
      this.seekToTime(segments[nextIndex].start);
    
    if (this.updateTimelineUI) this.updateTimelineUI();
  }

  toggleMultiSegment(e) {
    const list = document.getElementById('multi-segment-list');
    const addBtn = document.getElementById('add-segment-btn');
    
    if (e.target.checked) {
      if (!this.enforcePremiumFeature("Advanced loop segments are a Premium feature.")) {
        e.target.checked = false;
        return;
      }
      
      this.state.isMultiSegment = true;

      // Force disable Gradual Tempo to prevent conflicts
      if (this.state.isAutoTempoEnabled) {
        this.state.isAutoTempoEnabled = false;
        const tempoCb = document.getElementById('auto-tempo-checkbox');
        if (tempoCb) tempoCb.checked = false;
      }
      const delBtn = document.getElementById('delete-all-segments-btn');
      const proControls = document.getElementById('main-pro-controls');
      
      list.classList.remove('hidden');
      addBtn.classList.remove('hidden');
      if (delBtn) delBtn.classList.remove('hidden');
      
      if (proControls) {
        proControls.style.opacity = '0.4';
        proControls.style.pointerEvents = 'none';
      }
      if (this.elements && this.elements.abStart) {
        this.elements.abStart.disabled = true;
        this.elements.abStart.style.opacity = '0.4';
        this.elements.abStart.style.pointerEvents = 'none';
      }
      if (this.elements && this.elements.abEnd) {
        this.elements.abEnd.disabled = true;
        this.elements.abEnd.style.opacity = '0.4';
        this.elements.abEnd.style.pointerEvents = 'none';
      }
      
      if (!this.state.abLoop.multiSegments) this.state.abLoop.multiSegments = [];
      
      // Sanitize corrupted empty segments (0 to 0) from previous bug
      this.state.abLoop.multiSegments.forEach(seg => {
        if (seg.start === 0 && seg.end === 0) {
          seg.start = null;
          seg.end = null;
        }
      });
      
      if (this.state.abLoop.multiSegments.length === 0) {
        this.addLoopSegment();
      }
    } else {
      this.state.isMultiSegment = false;
      list.classList.add('hidden');
      addBtn.classList.add('hidden');
      const delBtn = document.getElementById('delete-all-segments-btn');
      if (delBtn) delBtn.classList.add('hidden');
      
      const proControls = document.getElementById('main-pro-controls');
      if (proControls) {
        proControls.style.opacity = '1';
        proControls.style.pointerEvents = 'auto';
      }
      if (this.elements && this.elements.abStart) {
        this.elements.abStart.disabled = false;
        this.elements.abStart.style.opacity = '1';
        this.elements.abStart.style.pointerEvents = 'auto';
      }
      if (this.elements && this.elements.abEnd) {
        this.elements.abEnd.disabled = false;
        this.elements.abEnd.style.opacity = '1';
        this.elements.abEnd.style.pointerEvents = 'auto';
      }
    }
    
    this.saveLoopData(); // Save the toggle state immediately
    if (this.updateTimelineUI) this.updateTimelineUI();
    if (this.renderMultiSegments) this.renderMultiSegments();
  }

  addLoopSegment() {
    if (!this.state.abLoop.multiSegments) this.state.abLoop.multiSegments = [];
    
    const tier = this.getUserTier();
    const limit = tier === 'pro' ? 10 : (tier === 'premium' ? 7 : 1);
    
    if (this.state.abLoop.multiSegments.length >= limit) {
      if (tier === 'premium' && limit === 7) {
        this.openUpgradeModal("Maximum 7 segments reached. Upgrade to Pro for 10 segments per video!");
      } else if (tier === 'free') {
        this.openUpgradeModal("Advanced loop segments are a Premium feature!");
      } else {
        this.showToast(`Maximum of ${limit} segments reached.`, "alert-circle");
      }
      return;
    }
    
    this.state.abLoop.multiSegments.push({ start: null, end: null, speed: this.state.playbackRate || 1.0 });
    this.state.abLoop.currentSegmentIndex = this.state.abLoop.multiSegments.length - 1;
    this.saveLoopData();
    if (this.updateTimelineUI) this.updateTimelineUI();
    if (this.renderMultiSegments) this.renderMultiSegments();
  }

  removeLoopSegment(index) {
    this.state.abLoop.multiSegments.splice(index, 1);
    if (this.state.abLoop.multiSegments.length === 0) {
      this.state.abLoop.multiSegments.push({ start: null, end: null, speed: this.state.playbackRate || 1.0 });
    }
    if (this.state.abLoop.currentSegmentIndex >= this.state.abLoop.multiSegments.length) {
      this.state.abLoop.currentSegmentIndex = 0;
    }
    this.saveLoopData();
    if (this.updateTimelineUI) this.updateTimelineUI();
    if (this.renderMultiSegments) this.renderMultiSegments();
  }

  async deleteAllSegments() {
    const confirmed = await window.app.showCustomConfirm({
      title: 'Delete Advanced Segments',
      message: 'Are you sure you want to delete all advanced segments and revert to basic controls?',
      isDestructive: true,
      okText: 'Delete All'
    });
    if (!confirmed) return;
    
    // Reset multi-segments to a single empty segment (leaves advanced toggle ON)
    this.state.abLoop.multiSegments = [];
    this.state.abLoop.multiSegments.push({ start: null, end: null, speed: this.state.playbackRate || 1.0 });
    this.state.abLoop.currentSegmentIndex = 0;
    
    // Restore global playback speed if it was overridden by a segment
    if (typeof this.setPlaybackSpeed === 'function') {
      this.setPlaybackSpeed(this.state.playbackRate || 1, true);
    }
    
    this.saveLoopData();
    if (this.updateTimelineUI) this.updateTimelineUI();
    if (this.renderMultiSegments) this.renderMultiSegments();
    if (this.showToast) this.showToast("Advanced segments deleted.", "trash-2");
  }

  setSegmentSpeed(speed, index) {
    if (!this.state.abLoop.multiSegments[index]) return;
    const rate = parseFloat(speed) || 1.0;
    this.state.abLoop.multiSegments[index].speed = rate;
    
    // If this is the active segment, apply immediately
    if (this.state.abLoop.currentSegmentIndex === index) {
       this.setPlaybackSpeed(rate, true); 
    }
    this.saveLoopData();
  }

  saveMultiSegment(index) {
    if (!this.state.abLoop.multiSegments[index]) return;
    
    const startEl = document.getElementById(`multi-start-${index}`);
    const endEl = document.getElementById(`multi-end-${index}`);
    const speedEl = document.getElementById(`multi-speed-${index}`);
    
    let s = this.state.abLoop.multiSegments[index].start;
    let e = this.state.abLoop.multiSegments[index].end;
    let speed = this.state.abLoop.multiSegments[index].speed;
    
    if (startEl && startEl._cascadingTime) s = startEl._cascadingTime.getValue();
    if (endEl && endEl._cascadingTime) e = endEl._cascadingTime.getValue();
    if (speedEl) speed = parseFloat(speedEl.value) || 1.0;
    
    const duration = this.state.currentVideoDuration || 3600;
    
    s = Math.max(0, Math.min(s, duration));
    e = Math.max(0, Math.min(e, duration));
    if (s > e) s = e;
    if (isNaN(s)) s = 0;
    if (isNaN(e) || e === 0) e = duration;
    
    this.state.abLoop.multiSegments[index].start = s;
    this.state.abLoop.multiSegments[index].end = e;
    this.state.abLoop.multiSegments[index].speed = speed;
    
    this.state.abLoop.currentSegmentIndex = index;
    this.saveLoopData();
    if (this.updateTimelineUI) this.updateTimelineUI();
    this.renderMultiSegments();
    
    if (this.showToast) this.showToast("Segment saved!", "check-circle");
  }

  renderMultiSegments() {
    const list = document.getElementById('multi-segment-list');
    if (!list) return;
    
    const checkbox = document.getElementById('multi-segment-checkbox');
    const addBtn = document.getElementById('add-segment-btn');
    const isPremium = this.getUserTier() !== 'free';

    const isMultiActive = this.state.isMultiSegment;
    if (checkbox) checkbox.checked = !!isMultiActive;

    if (isMultiActive && this.state.abLoop.multiSegments && this.state.abLoop.multiSegments.length > 0) {
      // Sanitize corrupted empty segments (0 to 0) from previous bug
      this.state.abLoop.multiSegments.forEach(seg => {
        if (seg.start === 0 && seg.end === 0) {
          seg.start = null;
          seg.end = null;
        }
      });
      
      list.classList.remove('hidden');
      
      if (this.elements && this.elements.abStart) {
        this.elements.abStart.disabled = true;
        this.elements.abStart.style.opacity = '0.4';
        this.elements.abStart.style.cursor = 'not-allowed';
        this.elements.abStart.style.pointerEvents = 'none';
      }
      if (this.elements && this.elements.abEnd) {
        this.elements.abEnd.disabled = true;
        this.elements.abEnd.style.opacity = '0.4';
        this.elements.abEnd.style.cursor = 'not-allowed';
        this.elements.abEnd.style.pointerEvents = 'none';
      }
      if (this.elements && this.elements.timelineContainer) {
        this.elements.timelineContainer.style.pointerEvents = 'none';
        this.elements.timelineContainer.style.opacity = '0.4';
      }
      const proControls = document.getElementById('main-pro-controls');
      if (proControls) {
        proControls.style.opacity = '0.4';
        proControls.style.pointerEvents = 'none';
      }

      const isReadOnly = this.state.isReadOnlyShared;
      const delBtn = document.getElementById('delete-all-segments-btn');
      
      if (isReadOnly && addBtn) {
        addBtn.classList.add('hidden');
        if (delBtn) delBtn.classList.add('hidden');
      } else if (isPremium && addBtn) {
        addBtn.classList.remove('hidden');
        if (delBtn) delBtn.classList.remove('hidden');
        
        const tier = this.getUserTier();
        const limit = tier === 'pro' ? 10 : (tier === 'premium' ? 7 : 1);
        
        if (this.state.abLoop.multiSegments.length >= limit) {
          addBtn.disabled = true;
          addBtn.innerHTML = `<i data-lucide="alert-circle"></i> Max ${limit} Segments`;
          addBtn.style.opacity = '0.5';
          addBtn.style.cursor = 'not-allowed';
        } else {
          addBtn.disabled = false;
          addBtn.innerHTML = '<i data-lucide="plus"></i> Add Segment';
          addBtn.style.opacity = '1';
          addBtn.style.cursor = 'pointer';
        }
      } else if (addBtn) {
        addBtn.classList.add('hidden');
        if (delBtn) delBtn.classList.add('hidden');
      }
    } else {
      if (checkbox && !checkbox.checked) {
        list.classList.add('hidden');
        if (addBtn) addBtn.classList.add('hidden');
        const delBtn = document.getElementById('delete-all-segments-btn');
        if (delBtn) delBtn.classList.add('hidden');
        
        const isReadOnly = this.state.isReadOnlyShared;
        
        if (this.elements && this.elements.abStart) {
          this.elements.abStart.disabled = false;
          this.elements.abStart.readOnly = isReadOnly;
          this.elements.abStart.style.opacity = isReadOnly ? '0.5' : '1';
          this.elements.abStart.style.cursor = isReadOnly ? 'not-allowed' : 'text';
          this.elements.abStart.onclick = isReadOnly ? () => app.openUpgradeModal('Upgrade to edit timestamps on shared links!') : null;
        }
        if (this.elements && this.elements.abEnd) {
          this.elements.abEnd.disabled = false;
          this.elements.abEnd.readOnly = isReadOnly;
          this.elements.abEnd.style.opacity = isReadOnly ? '0.5' : '1';
          this.elements.abEnd.style.cursor = isReadOnly ? 'not-allowed' : 'text';
          this.elements.abEnd.onclick = isReadOnly ? () => app.openUpgradeModal('Upgrade to edit timestamps on shared links!') : null;
        }
        if (this.elements && this.elements.timelineContainer) {
          this.elements.timelineContainer.style.pointerEvents = isReadOnly ? 'none' : 'auto';
          this.elements.timelineContainer.style.opacity = isReadOnly ? '0.5' : '1';
        }
      }
    }

    const mainControls = document.getElementById('main-pro-controls');
    if (mainControls) {
      if (isMultiActive && this.state.abLoop.multiSegments && this.state.abLoop.multiSegments.length > 0) {
        mainControls.style.opacity = '0.3';
        mainControls.style.pointerEvents = 'none';
      } else {
        mainControls.style.opacity = '1';
        mainControls.style.pointerEvents = 'auto';
      }
    }

    list.innerHTML = `
      <div class="text-xs text-yellow-500 mb-2" style="opacity: 0.8;">
        <i data-lucide="alert-triangle" style="width: 12px; height: 12px; display: inline;"></i> 
        Overlapping segments may cause playback issues.
      </div>
    `;
    
    this.state.abLoop.multiSegments.forEach((seg, index) => {
      const row = document.createElement('div');
      row.style.display = 'flex';
      row.style.gap = '8px';
      row.style.alignItems = 'center';
      
      const isActive = index === (this.state.abLoop.currentSegmentIndex || 0);
      const activeStyle = isActive ? 'border-color: var(--color-purple); box-shadow: 0 0 8px var(--color-purple-glow);' : 'border-color: #333;';
      
      const isReadOnly = this.state.isReadOnlyShared;
      const inputAttr = isReadOnly ? 'readonly style="opacity: 0.6; cursor: not-allowed;" onclick="app.openUpgradeModal(\'Upgrade to edit Advanced Loop Segments on shared links!\')"' : '';
      
      row.innerHTML = `
        <span class="text-xs text-gray-500 w-4" style="${isActive ? 'color: var(--color-purple); font-weight: bold;' : ''}">${index + 1}</span>
        <div style="flex: 1;">
          <input type="text" id="multi-start-${index}" data-index="${index}" data-type="start" class="time-input multi-seg-input" value="HH:MM:SS.sss" style="width: 100%; text-align: center; color: white; background-color: rgba(255,255,255,0.1); border: 1px solid #333; border-radius: 4px; font-family: monospace; font-size: 13px; cursor: text; ${activeStyle}" ${inputAttr}>
        </div>
        <span class="text-gray-500" style="margin: 0 4px;">to</span>
        <div style="flex: 1;">
          <input type="text" id="multi-end-${index}" data-index="${index}" data-type="end" class="time-input multi-seg-input" value="HH:MM:SS.sss" style="width: 100%; text-align: center; color: white; background-color: rgba(255,255,255,0.1); border: 1px solid #333; border-radius: 4px; font-family: monospace; font-size: 13px; cursor: text; ${activeStyle}" ${inputAttr}>
        </div>
        ${isReadOnly ? '' : `
          <button class="btn btn-secondary btn-sm delete-segment-btn tooltip" data-tip="Delete Segment" style="padding: 0 8px; height: 28px; min-height: 28px;"><i data-lucide="trash-2" style="width: 14px; height: 14px; color: #EF4444;"></i></button>
        `}
      `;
      const deleteBtn = row.querySelector('.delete-segment-btn');
      if (deleteBtn) {
        deleteBtn.addEventListener('click', (e) => {
          e.preventDefault();
          this.removeLoopSegment(index);
        });
      }
      
      const speedValue = seg.speed || 1.0;
      
      const p = this.state.currentPlatform;
      const speedDisabled = (p === 'twitch' || p === 'soundcloud' || p === 'facebook' || p === 'mixcloud' || p === 'loom');
      
      let platName = p;
      if (p === 'twitch') platName = 'Twitch';
      if (p === 'soundcloud') platName = 'SoundCloud';
      if (p === 'facebook') platName = 'Facebook';
      if (p === 'mixcloud') platName = 'Mixcloud';
      if (p === 'loom') platName = 'Loom';
      
      const speedTooltip = speedDisabled ? `${platName} does not support external speed controls` : "Segment Speed";
      const speedDisabledAttr = speedDisabled ? 'disabled style="opacity: 0.5; cursor: not-allowed;"' : '';
      
      const controlsRow = document.createElement('div');
      controlsRow.style.display = 'flex';
      controlsRow.style.gap = '4px';
      controlsRow.style.paddingLeft = '24px';
      controlsRow.style.marginTop = '4px';
      controlsRow.innerHTML = `
        <div style="display:flex; gap:2px;" class="tooltip" data-tip="Fine-tune Start">
          <button class="btn btn-secondary btn-sm" style="padding: 0 6px; height:24px; min-height:24px;" onclick="app.fineTuneLoop('start', -0.05, ${index})"><i data-lucide="minus" style="width:12px;height:12px;"></i></button>
          <button class="btn btn-secondary btn-sm" style="padding: 0 6px; height:24px; min-height:24px;" onclick="app.fineTuneLoop('start', 0.05, ${index})"><i data-lucide="plus" style="width:12px;height:12px;"></i></button>
        </div>
        <div style="display:flex; gap:2px;">
          <button class="btn btn-secondary btn-sm tooltip" data-tip="Shift Left" style="padding: 0 6px; height:24px; min-height:24px;" onclick="app.shiftLoop(-1, ${index})"><i data-lucide="arrow-left" style="width:12px;height:12px;"></i></button>
          <button class="btn btn-secondary btn-sm tooltip" data-tip="Shift Right" style="padding: 0 6px; height:24px; min-height:24px;" onclick="app.shiftLoop(1, ${index})"><i data-lucide="arrow-right" style="width:12px;height:12px;"></i></button>
        </div>
        <div style="display:flex; gap:2px;">
          <button class="btn btn-secondary btn-sm tooltip" data-tip="Halve Duration" style="padding: 0 6px; height:24px; min-height:24px; font-size:11px;" onclick="app.scaleLoop(0.5, ${index})">½x</button>
          <button class="btn btn-secondary btn-sm tooltip" data-tip="Double Duration" style="padding: 0 6px; height:24px; min-height:24px; font-size:11px;" onclick="app.scaleLoop(2, ${index})">2x</button>
        </div>
        <div style="display:flex; gap:2px;" class="tooltip" data-tip="Fine-tune End">
          <button class="btn btn-secondary btn-sm" style="padding: 0 6px; height:24px; min-height:24px;" onclick="app.fineTuneLoop('end', -0.05, ${index})"><i data-lucide="minus" style="width:12px;height:12px;"></i></button>
          <button class="btn btn-secondary btn-sm" style="padding: 0 6px; height:24px; min-height:24px;" onclick="app.fineTuneLoop('end', 0.05, ${index})"><i data-lucide="plus" style="width:12px;height:12px;"></i></button>
        </div>
        <div style="display:flex; gap:2px; margin-left: 4px;" class="tooltip" data-tip="${speedTooltip}">
          <select id="multi-speed-${index}" class="select-input" style="height:24px; min-height:24px; font-size:11px; padding: 0 4px; border-radius: 4px; border: 1px solid var(--border-color); background: rgba(255,255,255,0.05); color: #fff;" onchange="app.setSegmentSpeed(this.value, ${index})" ${speedDisabledAttr}>
            <option style="color: #000; background: #fff;" value="0.25" ${speedValue == 0.25 ? 'selected' : ''}>0.25x</option>
            <option style="color: #000; background: #fff;" value="0.5" ${speedValue == 0.5 ? 'selected' : ''}>0.5x</option>
            <option style="color: #000; background: #fff;" value="0.75" ${speedValue == 0.75 ? 'selected' : ''}>0.75x</option>
            <option style="color: #000; background: #fff;" value="1" ${speedValue == 1 ? 'selected' : ''}>1x Normal</option>
            <option style="color: #000; background: #fff;" value="1.25" ${speedValue == 1.25 ? 'selected' : ''}>1.25x</option>
            <option style="color: #000; background: #fff;" value="1.5" ${speedValue == 1.5 ? 'selected' : ''}>1.5x</option>
            <option style="color: #000; background: #fff;" value="1.75" ${speedValue == 1.75 ? 'selected' : ''}>1.75x</option>
            <option style="color: #000; background: #fff;" value="2" ${speedValue == 2 ? 'selected' : ''}>2x</option>
            ${![0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].some(v => Math.abs(v - Number(speedValue)) < 0.001) ? `<option style="color: #000; background: #fff;" value="${Number(speedValue)}" selected>${Number(speedValue).toFixed(2)}x</option>` : ''}
          </select>
        </div>
      `;
      if (isReadOnly) {
        controlsRow.style.opacity = '0.4';
        controlsRow.style.pointerEvents = 'none';
      }
      
      const container = document.createElement('div');
      container.style.display = 'flex';
      container.style.flexDirection = 'column';
      container.style.background = isActive ? 'rgba(139, 92, 246, 0.1)' : 'rgba(255,255,255,0.02)';
      container.style.borderRadius = '6px';
      container.style.padding = '8px';
      container.style.border = isActive ? '1px solid var(--color-purple)' : '1px solid var(--border-color)';
      container.style.transition = 'all 0.3s ease';
      
      container.appendChild(row);
      container.appendChild(controlsRow);
      
      list.appendChild(container);
    });
    
    let errorContainer = document.getElementById('multi-segment-error');
    if (!errorContainer) {
      errorContainer = document.createElement('div');
      errorContainer.id = 'multi-segment-error';
      errorContainer.className = 'text-xs text-red-500 mt-1 hidden';
      list.appendChild(errorContainer);
    }
    
    if (window.CascadingTimeInput) {
      this.state.abLoop.multiSegments.forEach((seg, idx) => {
        const startEl = document.getElementById(`multi-start-${idx}`);
        const endEl = document.getElementById(`multi-end-${idx}`);
        
        const handleChange = (val, type, groupEl) => {
          const duration = this.state.currentVideoDuration || 3600;
          const segs = this.state.abLoop.multiSegments;
          
          if (val === null || isNaN(val)) {
            if (type === 'start') segs[idx].start = null;
            else segs[idx].end = null;
            
            this.state.abLoop.currentSegmentIndex = idx;
            this.saveLoopData();
            if (this.updateTimelineUI) this.updateTimelineUI();
            this.renderMultiSegments();
            return;
          }

          let boundedVal = Math.max(0, Math.min(val, duration));

          let maxPriorEnd = 0;
          for (let i = 0; i < idx; i++) {
            if (segs[i].start !== null && segs[i].end !== null) {
              maxPriorEnd = Math.max(maxPriorEnd, segs[i].end);
            }
          }

          let minNextStart = duration;
          for (let i = idx + 1; i < segs.length; i++) {
            if (segs[i].start !== null && segs[i].end !== null) {
              minNextStart = Math.min(minNextStart, segs[i].start);
            }
          }

          if (type === 'start') {
            boundedVal = Math.max(maxPriorEnd, boundedVal);
            if (segs[idx].end !== null) boundedVal = Math.min(boundedVal, segs[idx].end);
            segs[idx].start = boundedVal;
          } else {
            boundedVal = Math.min(minNextStart, boundedVal);
            if (segs[idx].start !== null) boundedVal = Math.max(boundedVal, segs[idx].start);
            segs[idx].end = boundedVal;
          }

          if (boundedVal !== val) {
             groupEl._cascadingTime.setValue(boundedVal);
          }

          if (errorContainer) {
            errorContainer.textContent = '';
            errorContainer.classList.add('hidden');
          }
          
          this.state.abLoop.currentSegmentIndex = idx;
          this.saveLoopData();
          if (this.updateTimelineUI) this.updateTimelineUI(true);
        };

        if (startEl) {
          const ciStart = new CascadingTimeInput(startEl, true, (val, el) => handleChange(val, 'start', el));
          ciStart.setValue(seg.start);
        }
        if (endEl) {
          const ciEnd = new CascadingTimeInput(endEl, true, (val, el) => handleChange(val, 'end', el));
          ciEnd.setValue(seg.end);
        }
      });
    }
    
    if (window.lucide) window.lucide.createIcons();
  }

  // ==========================================
}
window.LoopsMixin = LoopsMixin;
