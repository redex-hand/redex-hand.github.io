document.addEventListener('DOMContentLoaded', function() {
  document.querySelectorAll('video').forEach(function(video) {
    video.defaultPlaybackRate = 1.0;
    video.playbackRate = 1.0;

  });

  var projectNavLinks = Array.from(document.querySelectorAll('.project-nav a[href^="#"]'));
  var projectNav = document.querySelector('.project-nav');
  var projectNavToggle = document.querySelector('.project-nav-toggle');
  var projectNavToggleLabel = document.querySelector('.project-nav-toggle-label');
  var projectSections = projectNavLinks.reduce(function(sections, link) {
    var targetIds = [link.getAttribute('href').slice(1)].concat(
      (link.dataset.relatedTargets || '').split(/\s+/).filter(Boolean)
    );

    targetIds.forEach(function(targetId) {
      var section = document.getElementById(targetId);

      if (section && sections.indexOf(section) === -1) {
        sections.push(section);
      }
    });

    return sections;
  }, []);
  var navUpdateFrame = null;

  function setProjectNavOpen(isOpen) {
    if (!projectNav || !projectNavToggle) {
      return;
    }

    projectNav.classList.toggle('is-open', isOpen);
    projectNavToggle.setAttribute('aria-expanded', String(isOpen));
  }

  function updateProjectNav() {
    var checkpoint = window.scrollY + 120;
    var activeSection = projectSections.find(function(section) {
      return section.offsetParent !== null;
    }) || null;

    projectSections.forEach(function(section) {
      if (section.offsetParent !== null && section.getBoundingClientRect().top + window.scrollY <= checkpoint) {
        activeSection = section;
      }
    });

    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
      activeSection = projectSections.filter(function(section) {
        return section.offsetParent !== null;
      }).pop() || activeSection;
    }

    projectNavLinks.forEach(function(link) {
      var relatedTargets = (link.dataset.relatedTargets || '').split(/\s+/).filter(Boolean);
      var isActive = activeSection && (
        link.getAttribute('href') === '#' + activeSection.id ||
        relatedTargets.indexOf(activeSection.id) !== -1
      );
      link.classList.toggle('is-active', Boolean(isActive));

      if (isActive) {
        link.setAttribute('aria-current', 'location');
        if (projectNavToggleLabel) {
          projectNavToggleLabel.textContent = link.textContent.trim();
        }
      } else {
        link.removeAttribute('aria-current');
      }
    });

    navUpdateFrame = null;
  }

  if (projectNavLinks.length && projectSections.length) {
    window.addEventListener('scroll', function() {
      if (navUpdateFrame === null) {
        navUpdateFrame = requestAnimationFrame(updateProjectNav);
      }
    }, { passive: true });

    updateProjectNav();
  }

  if (projectNavToggle) {
    projectNavToggle.addEventListener('click', function() {
      var isOpen = projectNavToggle.getAttribute('aria-expanded') === 'true';
      setProjectNavOpen(!isOpen);
    });

    projectNavLinks.forEach(function(link) {
      link.addEventListener('click', function() {
        var targetId = link.getAttribute('href').slice(1);
        var adaptationTab = document.querySelector('#adaptation-object-switcher > .task-tabs [data-task-target="' + targetId + '"]');

        if (adaptationTab) {
          adaptationTab.click();
        }

        setProjectNavOpen(false);
      });
    });

    document.addEventListener('keydown', function(event) {
      if (event.key === 'Escape') {
        setProjectNavOpen(false);
      }
    });
  }

  document.querySelectorAll('[data-intervention-highlight], [data-failure-highlight], [data-success-highlight]').forEach(function(highlight) {
    var video = highlight.querySelector('video');
    var isFailure = highlight.hasAttribute('data-failure-highlight');
    var isSuccess = highlight.hasAttribute('data-success-highlight');
    var successFromEnd = isSuccess && !highlight.hasAttribute('data-success-start');
    var successWindow = Number(highlight.dataset.successWindow);
    var highlightStart = isSuccess
      ? (successFromEnd ? 0 : Number(highlight.dataset.successStart))
      : Number(isFailure ? highlight.dataset.failureStart : highlight.dataset.interventionStart);
    var highlightEnd = isFailure || isSuccess ? Infinity : Number(highlight.dataset.interventionEnd);
    var stateClass = isSuccess ? 'is-successful' : (isFailure ? 'is-failed' : 'is-intervening');
    var animationFrame = null;

    if (!video || !Number.isFinite(highlightStart) ||
        (!isFailure && !isSuccess && !Number.isFinite(highlightEnd)) ||
        (successFromEnd && (!Number.isFinite(successWindow) || successWindow <= 0))) {
      return;
    }

    function updateHighlightState() {
      var start = successFromEnd ? Math.max(0, video.duration - successWindow) : highlightStart;
      var isActive = Number.isFinite(start) && (!isSuccess || video.duration > 0) &&
        video.currentTime >= start && video.currentTime <= highlightEnd;
      highlight.classList.toggle(stateClass, isActive);
    }

    function stopTracking() {
      if (animationFrame !== null) {
        cancelAnimationFrame(animationFrame);
        animationFrame = null;
      }
    }

    function trackHighlight() {
      updateHighlightState();

      if (!video.paused && !video.ended) {
        animationFrame = requestAnimationFrame(trackHighlight);
      } else {
        animationFrame = null;
      }
    }

    function startTracking() {
      stopTracking();
      trackHighlight();
    }

    video.addEventListener('play', startTracking);
    video.addEventListener('pause', function() {
      stopTracking();
      updateHighlightState();
    });
    video.addEventListener('timeupdate', updateHighlightState);
    video.addEventListener('seeked', updateHighlightState);
    video.addEventListener('loadedmetadata', updateHighlightState);
    video.addEventListener('durationchange', updateHighlightState);
    video.addEventListener('ended', function() {
      stopTracking();
      updateHighlightState();
    });

    updateHighlightState();
  });

  document.querySelectorAll('.rotation-target-overlay').forEach(function(overlay) {
    var videoContainer = overlay.closest('.result-video');
    var video = videoContainer ? videoContainer.querySelector(':scope > video') : null;
    var coordinateFrame = overlay.querySelector('.rotation-coordinate-moving');
    var previousTime = 0;

    if (!video || !coordinateFrame) {
      return;
    }

    function setPausedState() {
      coordinateFrame.classList.toggle('is-video-sync-paused', video.paused);
    }

    function restartCoordinateAnimation() {
      coordinateFrame.classList.remove('is-video-sync-active');
      void coordinateFrame.offsetWidth;
      coordinateFrame.classList.add('is-video-sync-active');
      setPausedState();
    }

    video.addEventListener('play', function() {
      if (video.currentTime < 0.25) {
        restartCoordinateAnimation();
      }
      coordinateFrame.classList.remove('is-video-sync-paused');
      previousTime = video.currentTime;
    });

    video.addEventListener('pause', setPausedState);

    video.addEventListener('timeupdate', function() {
      if (video.currentTime + 0.25 < previousTime) {
        restartCoordinateAnimation();
      }
      previousTime = video.currentTime;
    });

    video.addEventListener('seeked', function() {
      if (video.currentTime < 0.25 || video.currentTime + 0.25 < previousTime) {
        restartCoordinateAnimation();
      }
      previousTime = video.currentTime;
    });

    previousTime = video.currentTime;
    restartCoordinateAnimation();
  });

  document.querySelectorAll('[data-video-highlight]').forEach(function(highlight) {
    var mainVideo = highlight.querySelector(':scope > video');
    var detailVideo = highlight.querySelector('.contact-detail-inset video');
    var detailInset = detailVideo ? detailVideo.closest('.contact-detail-inset') : null;
    var pipToggle = highlight.querySelector('[data-pip-toggle]');

    if (!mainVideo || !detailVideo) {
      return;
    }

    function syncDetailTime() {
      if (!isDetailVisible()) return;
      if (Math.abs(detailVideo.currentTime - mainVideo.currentTime) > 0.12) {
        detailVideo.currentTime = mainVideo.currentTime;
      }
    }

    function isDetailVisible() {
      return !detailInset || (!detailInset.hidden && detailInset.getClientRects().length > 0);
    }

    mainVideo.addEventListener('play', function() {
      syncDetailTime();
      detailVideo.playbackRate = mainVideo.playbackRate;

      if (isDetailVisible()) {
        detailVideo.play().catch(function() {});
      } else {
        detailVideo.pause();
      }
    });

    mainVideo.addEventListener('pause', function() {
      detailVideo.pause();
    });

    mainVideo.addEventListener('seeking', syncDetailTime);
    mainVideo.addEventListener('timeupdate', syncDetailTime);
    mainVideo.addEventListener('ratechange', function() {
      detailVideo.playbackRate = mainVideo.playbackRate;
    });

    if (pipToggle && detailInset) {
      pipToggle.addEventListener('click', function() {
        var isOpen = detailInset.hidden;
        detailInset.hidden = !isOpen;
        pipToggle.classList.toggle('is-active', isOpen);
        pipToggle.setAttribute('aria-expanded', String(isOpen));
        pipToggle.textContent = isOpen ? 'Hide Close-up' : 'Close-up';

        if (isOpen) {
          syncDetailTime();
          detailVideo.playbackRate = mainVideo.playbackRate;

          if (!mainVideo.paused) {
            detailVideo.play().catch(function() {});
          }
        } else {
          detailVideo.pause();
        }
      });
    }

    if (mainVideo.paused) {
      detailVideo.pause();
    } else {
      syncDetailTime();
    }
  });

  document.querySelectorAll('[data-video-carousel]').forEach(function(carousel) {
    var slides = Array.from(carousel.querySelectorAll('[data-carousel-slide]'));
    var pageButtons = Array.from(carousel.querySelectorAll('[data-carousel-page]'));
    var stepButtons = Array.from(carousel.querySelectorAll('[data-carousel-step]'));
    var counter = carousel.querySelector('[data-carousel-counter]');
    var activeIndex = 0;
    var touchStartX = 0;
    var touchStartY = 0;

    function showSlide(nextIndex, restartVideo) {
      activeIndex = (nextIndex + slides.length) % slides.length;

      slides.forEach(function(slide, index) {
        var isActive = index === activeIndex;
        slide.hidden = !isActive;

        slide.querySelectorAll('video').forEach(function(video) {
          if (!isActive) {
            video.pause();
            return;
          }

          if (restartVideo) {
            try {
              video.currentTime = 0;
            } catch (error) {}
          }

          if (!carousel.closest('[hidden]')) {
            video.play().catch(function() {});
          }
        });
      });

      pageButtons.forEach(function(button, index) {
        var isActive = index === activeIndex;
        button.classList.toggle('is-active', isActive);
        button.setAttribute('aria-pressed', String(isActive));
      });

      if (counter) {
        counter.textContent = (activeIndex + 1) + ' / ' + slides.length;
        counter.setAttribute('aria-label', 'Rollout ' + (activeIndex + 1) + ' of ' + slides.length);
      }
    }

    pageButtons.forEach(function(button) {
      button.addEventListener('click', function() {
        showSlide(Number(button.dataset.carouselPage), true);
      });
    });

    stepButtons.forEach(function(button) {
      button.addEventListener('click', function() {
        showSlide(activeIndex + Number(button.dataset.carouselStep), true);
      });
    });

    carousel.addEventListener('touchstart', function(event) {
      var touch = event.changedTouches[0];
      touchStartX = touch.clientX;
      touchStartY = touch.clientY;
    }, { passive: true });

    carousel.addEventListener('touchend', function(event) {
      var touch = event.changedTouches[0];
      var deltaX = touch.clientX - touchStartX;
      var deltaY = touch.clientY - touchStartY;

      if (Math.abs(deltaX) < 50 || Math.abs(deltaX) <= Math.abs(deltaY)) {
        return;
      }

      showSlide(activeIndex + (deltaX < 0 ? 1 : -1), true);
    }, { passive: true });

    showSlide(0, false);
  });

  document.querySelectorAll('[data-task-switcher]').forEach(function(switcher) {
    var tabs = Array.from(switcher.querySelectorAll('.task-tab')).filter(function(tab) {
      return tab.closest('[data-task-switcher]') === switcher;
    });
    var panels = Array.from(switcher.querySelectorAll('.task-panel')).filter(function(panel) {
      return panel.closest('[data-task-switcher]') === switcher;
    });

    tabs.forEach(function(tab) {
      tab.addEventListener('click', function() {
        var targetId = tab.dataset.taskTarget;

        tabs.forEach(function(candidate) {
          var isActive = candidate === tab;
          candidate.classList.toggle('is-dark', isActive);
          candidate.setAttribute('aria-selected', String(isActive));

          if (switcher.id === 'adaptation-object-switcher') {
            candidate.tabIndex = isActive ? 0 : -1;
          }
        });

        panels.forEach(function(panel) {
          var isActive = panel.id === targetId;
          panel.hidden = !isActive;

          panel.querySelectorAll('video').forEach(function(video) {
            if (!isActive) {
              video.pause();
            }
          });
        });

        updateProjectNav();
      });
    });

    if (switcher.id === 'adaptation-object-switcher') {
      tabs.forEach(function(tab, index) {
        tab.addEventListener('keydown', function(event) {
          var nextIndex;

          switch (event.key) {
            case 'ArrowRight':
              nextIndex = (index + 1) % tabs.length;
              break;
            case 'ArrowLeft':
              nextIndex = (index - 1 + tabs.length) % tabs.length;
              break;
            case 'Home':
              nextIndex = 0;
              break;
            case 'End':
              nextIndex = tabs.length - 1;
              break;
            default:
              return;
          }

          event.preventDefault();
          tabs[nextIndex].click();
          tabs[nextIndex].focus();
        });
      });

      function showLinkedAdaptation() {
        var linkedTab = tabs.find(function(tab) {
          return '#' + tab.dataset.taskTarget === window.location.hash;
        });

        if (linkedTab) {
          linkedTab.click();
          requestAnimationFrame(function() {
            switcher.scrollIntoView({ block: 'start', behavior: 'instant' });
          });
        }
      }

      window.addEventListener('hashchange', showLinkedAdaptation);
      showLinkedAdaptation();
    }
  });

  var animatedFlow = document.querySelector('.redex-flow');
  if (animatedFlow) {
    var flowVisible = false;
    function updateFlowPlayback() {
      animatedFlow.classList.toggle('is-running', flowVisible && !document.hidden);
    }
    var flowObserver = new IntersectionObserver(function(entries) {
      flowVisible = entries[0].isIntersecting;
      updateFlowPlayback();
    }, { threshold: 0 });
    flowObserver.observe(animatedFlow);
    document.addEventListener('visibilitychange', updateFlowPlayback);
  }

  // Play experiments in place as they enter the viewport.
  var inlineVideos = Array.from(document.querySelectorAll('.page-content video')).filter(function(video) {
    return !video.closest('.contact-detail-inset') && !video.hasAttribute('data-manual-playback');
  });
  var visibleVideos = new Set();

  function playInline(video) {
    if (!document.hidden && visibleVideos.has(video) && !video.dataset.userPaused && !(video.ended && !video.loop)) {
      video.play().catch(function() {});
    }
  }

  inlineVideos.forEach(function(video) {
    video.muted = true;
    // data-play-once clips build up to a final frame and hold it.
    video.loop = !video.hasAttribute('data-play-once');
    video.playsInline = true;
    video.controls = video.hasAttribute('data-video-controls');
  });

  var playbackObserver = new IntersectionObserver(function(entries) {
    entries.forEach(function(entry) {
      var video = entry.target;
      if (entry.isIntersecting && entry.intersectionRatio >= 0.15) {
        visibleVideos.add(video);
        playInline(video);
      } else {
        visibleVideos.delete(video);
        video.pause();
        // A play-once clip rewinds off screen, so it plays again the next time it scrolls into view.
        if (video.ended && !video.loop) video.currentTime = 0;
      }
    });
  }, { threshold: [0, 0.15] });

  inlineVideos.forEach(function(video) { playbackObserver.observe(video); });

  document.addEventListener('visibilitychange', function() {
    inlineVideos.forEach(function(video) {
      if (document.hidden) video.pause();
      else playInline(video);
    });
  });
});

// Preserve the still cover until an explicit play action.
(function () {
  var film = document.getElementById('project-video');
  var playButton = document.querySelector('.project-film-play');
  if (!film || !playButton) return;
  film.controls = false;
  playButton.hidden = false;
  playButton.addEventListener('click', function () {
    film.controls = true;
    playButton.hidden = true;
    film.play().then(function () { film.focus(); }).catch(function () {
      playButton.hidden = false;
    });
  });
  film.addEventListener('play', function () { playButton.hidden = true; film.controls = true; });
  film.addEventListener('ended', function () { film.controls = false; playButton.hidden = false; });
})();

// Flip-through galleries. The track scrolls natively (swipe, trackpad, keyboard);
// tabs, dots and arrows only move it, and all state is read back from the scroll position.
document.addEventListener('DOMContentLoaded', function () {
  var ARROW = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg>';

  document.querySelectorAll('[data-flip]').forEach(function (flip) {
    var track = flip.querySelector('[data-flip-track]');
    if (!track) return;
    var items = Array.from(track.children);
    var tabs = Array.from(flip.querySelectorAll('[data-flip-to]'));
    var dotsHost = flip.querySelector('[data-flip-dots]');
    var navHost = flip.querySelector('[data-flip-nav]');
    var label = flip.dataset.flipLabel || 'Page';
    var dots = [];
    var perView = 1;
    var pages = items.length;
    var page = -1;
    var frame = null;
    var prev, next, counter;
    var nextLink = flip.querySelector('[data-flip-next]');
    var nextLabel = nextLink && nextLink.querySelector('[data-flip-next-label]');

    function firstIndex(target) {
      return Math.max(0, Math.min(target * perView, items.length - perView));
    }
    function go(target) {
      target = Math.max(0, Math.min(target, pages - 1));
      track.scrollLeft = items[firstIndex(target)].offsetLeft;
    }
    function render() {
      frame = null;
      var nearest = 0;
      for (var i = 1; i < pages; i++) {
        if (Math.abs(items[firstIndex(i)].offsetLeft - track.scrollLeft) <
            Math.abs(items[firstIndex(nearest)].offsetLeft - track.scrollLeft)) nearest = i;
      }
      if (nearest === page) return;
      page = nearest;
      tabs.concat(dots).forEach(function (button) {
        button.setAttribute('aria-pressed', String(Number(button.dataset.flipTo) === page));
      });
      if (counter) counter.textContent = (page + 1) + ' / ' + pages;
      if (prev) prev.disabled = page === 0;
      if (next) next.disabled = page === pages - 1;
      tabs.forEach(function (tab) { tab.style.setProperty('--flip-progress', 0); });
      if (nextLink && tabs.length) {
        nextLabel.textContent = tabs[(page + 1) % pages].dataset.flipName || tabs[(page + 1) % pages].textContent.trim();
      }
    }
    function measure() {
      var step = items.length > 1 ? items[1].offsetLeft - items[0].offsetLeft : track.clientWidth;
      perView = Math.max(1, Math.round(track.clientWidth / step));
      var count = Math.ceil(items.length / perView);
      if (dotsHost && count !== dots.length) {
        dotsHost.textContent = '';
        dots = [];
        for (var i = 0; i < count; i++) {
          var dot = document.createElement('button');
          dot.type = 'button';
          dot.dataset.flipTo = i;
          dot.setAttribute('aria-label', label + ' ' + (i + 1) + ' of ' + count);
          dot.addEventListener('click', function () { go(Number(this.dataset.flipTo)); });
          dotsHost.appendChild(dot);
          dots.push(dot);
        }
      }
      pages = count;
      page = -1;
      render();
    }

    if (navHost) {
      prev = document.createElement('button');
      next = document.createElement('button');
      counter = document.createElement('span');
      prev.type = next.type = 'button';
      prev.innerHTML = next.innerHTML = ARROW;
      prev.firstChild.style.transform = 'scaleX(-1)';
      prev.setAttribute('aria-label', 'Previous');
      next.setAttribute('aria-label', 'Next');
      counter.setAttribute('aria-live', 'polite');
      prev.addEventListener('click', function () { go(page - 1); });
      next.addEventListener('click', function () { go(page + 1); });
      navHost.append(prev, counter, next);
    }
    // Auto-advance: each clip plays once, then the next page slides in. Choosing a tab by hand stops it.
    var auto = flip.hasAttribute('data-flip-auto') && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var autoVideos = auto ? Array.from(track.querySelectorAll('video')) : [];
    function stopAuto() {
      auto = false;
      autoVideos.forEach(function (video) { video.loop = true; });
    }
    Array.from(track.querySelectorAll('video')).forEach(function (video) {
      // The active tab fills as its clip plays, so the upcoming switch is visible.
      video.addEventListener('timeupdate', function () {
        var owner = items.findIndex(function (item) { return item.contains(video); });
        var tab = tabs[Math.floor(owner / perView)];
        if (tab && Math.floor(owner / perView) === page && video.duration) {
          tab.style.setProperty('--flip-progress', (video.currentTime / video.duration).toFixed(3));
        }
      });
    });
    if (nextLink) {
      nextLink.hidden = false;
      nextLink.addEventListener('click', function () { stopAuto(); go((page + 1) % pages); });
    }
    autoVideos.forEach(function (video) {
      video.loop = false;
      video.addEventListener('ended', function () {
        if (!auto) { video.play().catch(function () {}); return; }
        var owner = items.findIndex(function (item) { return item.contains(video); });
        if (Math.floor(owner / perView) !== page) return;
        if (pages < 2) { video.play().catch(function () {}); return; }
        go((page + 1) % pages);
      });
    });
    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () { stopAuto(); go(Number(tab.dataset.flipTo)); });
    });
    track.addEventListener('pointerdown', stopAuto);
    track.addEventListener('wheel', function (event) { if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) stopAuto(); }, { passive: true });
    track.addEventListener('scroll', function () {
      if (frame === null) frame = requestAnimationFrame(render);
    }, { passive: true });
    track.addEventListener('keydown', function (event) {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      stopAuto();
      go(page + (event.key === 'ArrowRight' ? 1 : -1));
    });
    window.addEventListener('resize', measure);
    measure();
  });
});

// One clip style everywhere: a thin progress line, and click to pause or resume.
// Clips that keep native controls are left to the browser.
document.addEventListener('DOMContentLoaded', function () {
  document.querySelectorAll('.page-content .rollout-video').forEach(function (frame) {
    var video = frame.querySelector(':scope > video');
    if (!video || video.hasAttribute('data-video-controls') || video.hasAttribute('data-manual-playback')) return;
    var bar = document.createElement('span');
    var tick = null;
    bar.className = 'clip-progress';
    bar.setAttribute('aria-hidden', 'true');
    frame.appendChild(bar);
    frame.classList.add('is-clip');

    function draw() {
      var ratio = video.duration ? video.currentTime / video.duration : 0;
      bar.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
      tick = video.paused ? null : requestAnimationFrame(draw);
    }
    video.addEventListener('play', function () { if (tick === null) tick = requestAnimationFrame(draw); });
    video.addEventListener('seeked', draw);
    frame.addEventListener('click', function () {
      if (video.paused) {
        delete video.dataset.userPaused;
        video.play().catch(function () {});
      } else {
        video.dataset.userPaused = 'true';
        video.pause();
      }
      frame.classList.toggle('is-user-paused', Boolean(video.dataset.userPaused));
    });
  });
});

// Project film: plays muted by default. A Sound on / Sound off button stays on the film so the
// visitor can turn the sound on; the player's own mute control keeps the button in step.
(function () {
  var film = document.getElementById('project-video');
  if (!film) return;
  var player = film.closest('.project-film-player');
  var toggle = document.createElement('button');
  var ICON_ON = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 8v4h3l4 3V5L6 8zM13 7.5a3.5 3.5 0 010 5M15 5a7 7 0 010 10"/></svg>';
  var ICON_OFF = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 8v4h3l4 3V5L6 8zM13.500 8l4 4M17.500 8l-4 4"/></svg>';
  toggle.type = 'button';
  toggle.className = 'film-sound-toggle';
  if (player) player.appendChild(toggle);

  function render() {
    var on = !film.muted && film.volume > 0;
    toggle.innerHTML = (on ? ICON_ON : ICON_OFF) + (on ? 'Sound on' : 'Sound off');
    toggle.classList.toggle('is-on', on);
    toggle.setAttribute('aria-pressed', String(on));
    toggle.setAttribute('aria-label', on ? 'Sound is on. Turn sound off' : 'Sound is off. Turn sound on');
  }
  toggle.addEventListener('click', function () {
    if (film.muted || film.volume === 0) {
      film.muted = false;
      if (film.volume === 0) film.volume = 1;
      film.play().catch(function () {});
    } else {
      film.muted = true;
    }
  });
  film.addEventListener('volumechange', render);
  film.muted = true;
  render();
})();
