document.addEventListener('DOMContentLoaded', () => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const header = document.getElementById('header');
  const scrollProgress = document.getElementById('scroll-progress');
  const navMenu = document.getElementById('nav-menu');
  const navToggle = document.getElementById('nav-toggle');
  const navBackdrop = document.getElementById('nav-backdrop');
  const navLinks = document.querySelectorAll('.nav-link');
  const sections = document.querySelectorAll('section[id]');

  const heroFrame = document.getElementById('hero-frame');
  const filterBtns = document.querySelectorAll('.filter-btn');
  const filterIndicator = document.querySelector('.filter-indicator');
  const portfolioItems = document.querySelectorAll('.portfolio-item');

  const reviewsCarousel = document.querySelector('.reviews-carousel');
  const reviewsTrack = document.getElementById('reviews-track');
  const reviewCards = document.querySelectorAll('.review-card');
  const prevReviewBtn = document.getElementById('prev-review');
  const nextReviewBtn = document.getElementById('next-review');
  const carouselDotsWrap = document.getElementById('carousel-dots');
  const carouselCounter = document.getElementById('carousel-counter');

  const shopStatusEl = document.getElementById('shop-status');
  const imageModal = document.getElementById('image-modal');
  const modalImg = document.getElementById('modal-img');
  const modalClose = document.getElementById('modal-close');
  const modalPrev = document.getElementById('modal-prev');
  const modalNext = document.getElementById('modal-next');
  const modalCounter = document.getElementById('modal-counter');

  let currentReviewIndex = 0;
  let reviewAutoTimer = null;
  let currentGalleryIndex = 0;
  let activeGalleryItems = [];
  let isModalSwitching = false;

  /* =========================================================
     1. Scroll Choreography (RAF-throttled, Zero Layout Thrash)
     ========================================================= */
  let scrollTicking = false;
  let cachedDocHeight = 1;
  let cachedSections = [];
  let isDesktopPointer = window.innerWidth > 992 && window.matchMedia('(pointer: fine)').matches;

  function cacheScrollMetrics() {
    cachedDocHeight = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    cachedSections = Array.from(sections).map(section => ({
      id: section.getAttribute('id') || 'hero',
      top: section.offsetTop
    }));
    isDesktopPointer = window.innerWidth > 992 && window.matchMedia('(pointer: fine)').matches;
  }

  let lastProgress = -1;
  let lastActiveId = '';
  let lastScrolled = false;

  function onScrollUpdate() {
    const scrollY = window.scrollY;

    // Header pill shrink state (only touch DOM on state flip)
    const isScrolled = scrollY > 40;
    if (isScrolled !== lastScrolled) {
      header.classList.toggle('scrolled', isScrolled);
      lastScrolled = isScrolled;
    }

    // Hairline scroll progress bar (GPU-only scaleX)
    if (scrollProgress) {
      const progress = Math.min(1, Math.max(0, scrollY / cachedDocHeight));
      if (Math.abs(progress - lastProgress) > 0.001) {
        scrollProgress.style.transform = `scaleX(${progress})`;
        lastProgress = progress;
      }
    }

    // Active section nav spy (reads cached offsets, only updates DOM on change)
    let currentId = 'hero';
    const triggerY = scrollY + 180;
    for (let i = 0; i < cachedSections.length; i++) {
      if (triggerY >= cachedSections[i].top) {
        currentId = cachedSections[i].id;
      }
    }

    if (currentId !== lastActiveId) {
      lastActiveId = currentId;
      navLinks.forEach(link => {
        const href = link.getAttribute('href').replace('#', '');
        link.classList.toggle('active', href === currentId);
      });
    }

    // Subtle parallax on hero glass frame (desktop fine pointer only)
    if (heroFrame && !prefersReducedMotion && isDesktopPointer && scrollY < window.innerHeight) {
      const offset = scrollY * 0.08;
      heroFrame.style.transform = `translate3d(0, ${offset}px, 0)`;
    }

    scrollTicking = false;
  }

  window.addEventListener('resize', () => {
    cacheScrollMetrics();
    onScrollUpdate();
  }, { passive: true });
  window.addEventListener('load', () => {
    cacheScrollMetrics();
    onScrollUpdate();
  });
  window.addEventListener('scroll', () => {
    if (!scrollTicking) {
      requestAnimationFrame(onScrollUpdate);
      scrollTicking = true;
    }
  }, { passive: true });
  cacheScrollMetrics();
  onScrollUpdate();

  /* =========================================================
     2. Subtle 3D Pointer Tilt on Hero Glass Frame (Desktop)
     ========================================================= */
  if (heroFrame && !prefersReducedMotion && window.matchMedia('(pointer: fine)').matches) {
    let tiltRaf = null;
    heroFrame.addEventListener('mousemove', (e) => {
      if (window.scrollY > window.innerHeight * 0.7) return;
      const rect = heroFrame.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      const rotateY = x * 7;
      const rotateX = -y * 7;
      const scrollOffset = window.scrollY * 0.08;

      if (tiltRaf) cancelAnimationFrame(tiltRaf);
      tiltRaf = requestAnimationFrame(() => {
        heroFrame.style.transition = 'transform 0.12s ease-out';
        heroFrame.style.transform = `translate3d(0, ${scrollOffset}px, 0) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
      });
    });

    heroFrame.addEventListener('mouseleave', () => {
      const scrollOffset = window.scrollY * 0.08;
      heroFrame.style.transition = 'transform 0.7s cubic-bezier(0.22, 1, 0.36, 1)';
      heroFrame.style.transform = `translate3d(0, ${scrollOffset}px, 0) rotateX(0deg) rotateY(0deg)`;
    });
  }

  /* =========================================================
     3. Mobile Glass Navigation Drawer
     ========================================================= */
  function setMobileMenu(open) {
    navToggle.classList.toggle('active', open);
    navMenu.classList.toggle('active', open);
    if (navBackdrop) navBackdrop.classList.toggle('active', open);
    navToggle.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  }

  navToggle.addEventListener('click', () => {
    const isOpen = navMenu.classList.contains('active');
    setMobileMenu(!isOpen);
  });

  if (navBackdrop) {
    navBackdrop.addEventListener('click', () => setMobileMenu(false));
  }

  navLinks.forEach(link => {
    link.addEventListener('click', () => {
      if (navMenu.classList.contains('active')) {
        setMobileMenu(false);
      }
    });
  });

  /* =========================================================
     4. IntersectionObserver Scroll Reveals & Stagger
     ========================================================= */
  const revealElements = document.querySelectorAll('.reveal');
  revealElements.forEach(section => {
    const children = section.querySelectorAll(
      '.section-header, .about-img, .about-info, .stat-item, .portfolio-filters-wrap, .portfolio-item, .info-card, .contact-form, .map-container'
    );
    children.forEach((el, idx) => {
      el.classList.add('reveal-child');
      el.style.transitionDelay = `${Math.min(idx * 55, 330)}ms`;
    });
  });

  if ('IntersectionObserver' in window && !prefersReducedMotion) {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    revealElements.forEach(el => revealObserver.observe(el));
  } else {
    revealElements.forEach(el => el.classList.add('is-visible'));
  }

  /* =========================================================
     5. Animated Stat Counters (59+, 1.2K+, 100%)
     ========================================================= */
  const statCounters = document.querySelectorAll('[data-count]');

  function animateCounter(el) {
    const target = parseFloat(el.getAttribute('data-count'));
    const suffix = el.getAttribute('data-suffix') || '';
    const decimals = parseInt(el.getAttribute('data-decimals') || '0', 10);

    if (prefersReducedMotion) {
      el.textContent = `${target.toFixed(decimals)}${suffix}`;
      return;
    }

    const duration = 1400;
    const startTime = performance.now();

    function step(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease out expo
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      const current = target * eased;
      el.textContent = `${current.toFixed(decimals)}${suffix}`;
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        el.textContent = `${target.toFixed(decimals)}${suffix}`;
      }
    }

    requestAnimationFrame(step);
  }

  if (statCounters.length && 'IntersectionObserver' in window) {
    const counterObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          animateCounter(entry.target);
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.5 });

    statCounters.forEach(el => counterObserver.observe(el));
  }

  /* =========================================================
     6. Portfolio Segmented Glass Filter Control
     ========================================================= */
  function moveFilterIndicator(activeBtn) {
    if (!filterIndicator || !activeBtn) return;
    if (window.innerWidth <= 768) {
      filterIndicator.style.opacity = '0';
      return;
    }
    filterIndicator.style.opacity = '1';
    const parentRect = activeBtn.parentElement.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    const offsetX = btnRect.left - parentRect.left - 6;
    filterIndicator.style.width = `${btnRect.width}px`;
    filterIndicator.style.transform = `translateX(${offsetX}px)`;
  }

  const initialActiveFilter = document.querySelector('.filter-btn.active');
  // Position indicator after fonts settle
  setTimeout(() => moveFilterIndicator(initialActiveFilter), 80);
  window.addEventListener('resize', () => {
    moveFilterIndicator(document.querySelector('.filter-btn.active'));
  });

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.classList.contains('active')) return;

      filterBtns.forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      moveFilterIndicator(btn);

      const filterValue = btn.getAttribute('data-filter');

      portfolioItems.forEach(item => {
        const matches = filterValue === 'all' || item.getAttribute('data-category') === filterValue;
        item.style.transitionDelay = '0ms';

        if (matches) {
          item.style.display = 'block';
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              item.classList.remove('is-hidden');
            });
          });
        } else {
          item.classList.add('is-hidden');
          setTimeout(() => {
            if (item.classList.contains('is-hidden')) {
              item.style.display = 'none';
            }
          }, 340);
        }
      });
    });
  });

  /* =========================================================
     7. Reviews Carousel (Dots + Swipe + Auto-Advance)
     ========================================================= */
  if (carouselDotsWrap) {
    reviewCards.forEach((_, idx) => {
      const dot = document.createElement('button');
      dot.className = `carousel-dot${idx === 0 ? ' active' : ''}`;
      dot.setAttribute('aria-label', `Go to review ${idx + 1}`);
      dot.addEventListener('click', () => {
        currentReviewIndex = idx;
        updateReviewSlider();
        restartReviewAutoplay();
      });
      carouselDotsWrap.appendChild(dot);
    });
  }

  function updateReviewSlider() {
    reviewsTrack.style.transform = `translate3d(-${currentReviewIndex * 100}%, 0, 0)`;
    reviewCards.forEach((card, idx) => {
      card.classList.toggle('is-active', idx === currentReviewIndex);
    });
    if (carouselCounter) {
      carouselCounter.textContent = `0${currentReviewIndex + 1} / 0${reviewCards.length}`;
    }
    if (carouselDotsWrap) {
      const dots = carouselDotsWrap.querySelectorAll('.carousel-dot');
      dots.forEach((dot, idx) => {
        dot.classList.toggle('active', idx === currentReviewIndex);
      });
    }
  }

  function nextReview() {
    currentReviewIndex = (currentReviewIndex + 1) % reviewCards.length;
    updateReviewSlider();
  }

  function prevReview() {
    currentReviewIndex = (currentReviewIndex - 1 + reviewCards.length) % reviewCards.length;
    updateReviewSlider();
  }

  function startReviewAutoplay() {
    if (prefersReducedMotion || reviewAutoTimer) return;
    reviewAutoTimer = setInterval(nextReview, 6500);
  }

  function stopReviewAutoplay() {
    if (reviewAutoTimer) {
      clearInterval(reviewAutoTimer);
      reviewAutoTimer = null;
    }
  }

  function restartReviewAutoplay() {
    stopReviewAutoplay();
    startReviewAutoplay();
  }

  prevReviewBtn.addEventListener('click', () => {
    prevReview();
    restartReviewAutoplay();
  });

  nextReviewBtn.addEventListener('click', () => {
    nextReview();
    restartReviewAutoplay();
  });

  if (reviewsCarousel) {
    reviewsCarousel.addEventListener('mouseenter', stopReviewAutoplay);
    reviewsCarousel.addEventListener('mouseleave', startReviewAutoplay);

    let touchStartX = 0;
    reviewsCarousel.addEventListener('touchstart', (e) => {
      touchStartX = e.changedTouches[0].screenX;
      stopReviewAutoplay();
    }, { passive: true });

    reviewsCarousel.addEventListener('touchend', (e) => {
      const deltaX = e.changedTouches[0].screenX - touchStartX;
      if (Math.abs(deltaX) > 45) {
        if (deltaX < 0) nextReview();
        else prevReview();
      }
      startReviewAutoplay();
    }, { passive: true });
  }

  updateReviewSlider();
  startReviewAutoplay();

  /* =========================================================
     8. Frosted Glass Lightbox Modal (with Cross-fade & Swipe)
     ========================================================= */
  function getActivePortfolioItems() {
    const activeFilter = document.querySelector('.filter-btn.active').getAttribute('data-filter');
    return Array.from(portfolioItems).filter(item => {
      return activeFilter === 'all' || item.getAttribute('data-category') === activeFilter;
    });
  }

  function padZero(num) {
    return num < 10 ? `0${num}` : `${num}`;
  }

  function closeLightbox() {
    imageModal.classList.remove('active');
    document.body.style.overflow = '';
  }

  function openLightbox(index, animateSwap = false) {
    activeGalleryItems = getActivePortfolioItems();
    if (!activeGalleryItems.length) return;
    if (index < 0) index = activeGalleryItems.length - 1;
    if (index >= activeGalleryItems.length) index = 0;

    currentGalleryIndex = index;
    const item = activeGalleryItems[currentGalleryIndex];
    const img = item.querySelector('img');
    const title = item.querySelector('.portfolio-title').textContent;
    const category = item.querySelector('.portfolio-cat').textContent;

    if (!img) return;

    const getImgUrl = (el) => {
      const i = el?.querySelector('img');
      return i ? (i.currentSrc || i.src) : '';
    };

    const preloadNeighbors = (idx) => {
      const len = activeGalleryItems.length;
      if (len <= 1) return;
      [ (idx + 1) % len, (idx - 1 + len) % len ].forEach(nIdx => {
        const url = getImgUrl(activeGalleryItems[nIdx]);
        if (url) {
          const pre = new Image();
          pre.src = url;
        }
      });
    };

    const applyImage = () => {
      modalImg.src = img.currentSrc || img.src;
      modalImg.alt = title;
      document.getElementById('modal-caption-title').textContent = title;
      document.getElementById('modal-caption-category').textContent = category;
      if (modalCounter) {
        modalCounter.textContent = `${padZero(currentGalleryIndex + 1)} / ${padZero(activeGalleryItems.length)}`;
      }
      preloadNeighbors(currentGalleryIndex);
    };

    if (animateSwap && !prefersReducedMotion && !isModalSwitching) {
      isModalSwitching = true;
      modalImg.classList.add('is-switching');
      setTimeout(() => {
        applyImage();
        modalImg.classList.remove('is-switching');
        isModalSwitching = false;
      }, 180);
    } else {
      applyImage();
    }

    imageModal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  portfolioItems.forEach(item => {
    item.addEventListener('click', () => {
      activeGalleryItems = getActivePortfolioItems();
      const activeIndex = activeGalleryItems.indexOf(item);
      if (activeIndex !== -1) {
        openLightbox(activeIndex, false);
      }
    });
  });

  modalPrev.addEventListener('click', (e) => {
    e.stopPropagation();
    openLightbox(currentGalleryIndex - 1, true);
  });

  modalNext.addEventListener('click', (e) => {
    e.stopPropagation();
    openLightbox(currentGalleryIndex + 1, true);
  });

  modalClose.addEventListener('click', closeLightbox);

  imageModal.addEventListener('click', (e) => {
    if (e.target === imageModal) {
      closeLightbox();
    }
  });

  let modalTouchStartX = 0;
  imageModal.addEventListener('touchstart', (e) => {
    modalTouchStartX = e.changedTouches[0].screenX;
  }, { passive: true });

  imageModal.addEventListener('touchend', (e) => {
    if (!imageModal.classList.contains('active')) return;
    const deltaX = e.changedTouches[0].screenX - modalTouchStartX;
    if (Math.abs(deltaX) > 50) {
      openLightbox(deltaX < 0 ? currentGalleryIndex + 1 : currentGalleryIndex - 1, true);
    }
  }, { passive: true });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (imageModal.classList.contains('active')) closeLightbox();
      if (navMenu.classList.contains('active')) setMobileMenu(false);
    }
    if (!imageModal.classList.contains('active')) return;
    if (e.key === 'ArrowLeft') openLightbox(currentGalleryIndex - 1, true);
    if (e.key === 'ArrowRight') openLightbox(currentGalleryIndex + 1, true);
  });

  /* =========================================================
     9. Live Shop Status (IST)
     ========================================================= */
  function checkShopStatus() {
    if (!shopStatusEl) return;
    const now = new Date();
    const utcTime = now.getTime() + now.getTimezoneOffset() * 60000;
    const istTime = new Date(utcTime + 3600000 * 5.5);

    const currentDay = istTime.getDay();
    const currentTime = istTime.getHours() * 60 + istTime.getMinutes();

    let isOpen = false;
    let statusText = '';

    if (currentDay >= 1 && currentDay <= 6) {
      if (currentTime >= 9 * 60 && currentTime < 20 * 60) {
        isOpen = true;
        statusText = 'Open Now (Closes at 8:00 PM)';
      } else {
        statusText = 'Closed Now (Opens at 9:00 AM)';
      }
    } else if (currentDay === 0) {
      if (currentTime >= 12 * 60 && currentTime < 18 * 60) {
        isOpen = true;
        statusText = 'Open Now (Closes at 6:00 PM)';
      } else {
        statusText = 'Closed Now (Opens Monday at 9:00 AM)';
      }
    }

    shopStatusEl.className = `status-badge ${isOpen ? 'open' : 'closed'}`;
    shopStatusEl.innerHTML = `<span class="status-dot"></span>${statusText}`;
  }

  checkShopStatus();
  setInterval(checkShopStatus, 60000);

  /* =========================================================
     10. Contact Form Submission
     ========================================================= */
  const contactForm = document.getElementById('contact-form');
  if (contactForm) {
    const formResult = document.getElementById('form-result');
    const submitBtn = document.getElementById('form-submit-btn');
    const btnSpinner = submitBtn.querySelector('.btn-spinner');

    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      formResult.classList.remove('active', 'success', 'error');
      submitBtn.disabled = true;
      btnSpinner.classList.remove('is-hidden');

      const formData = new FormData(contactForm);

      try {
        const response = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { 'Accept': 'application/json' },
          body: formData
        });
        const data = await response.json();

        if (response.ok && data.success) {
          formResult.className = 'form-result active success';
          formResult.textContent = data.message || 'Your message has been sent successfully!';
          contactForm.reset();
        } else {
          formResult.className = 'form-result active error';
          formResult.textContent = data.message || 'Something went wrong. Please check your details and try again.';
        }
      } catch (error) {
        console.error('Submission error:', error);
        formResult.className = 'form-result active error';
        formResult.textContent = 'A connection error occurred. Please verify your internet and try again.';
      } finally {
        submitBtn.disabled = false;
        btnSpinner.classList.add('is-hidden');
      }
    });
  }

  /* =========================================================
     11. Smooth Theme Toggle
     ========================================================= */
  const themeToggle = document.getElementById('theme-toggle');
  const themeIcon = document.getElementById('theme-icon');
  const metaThemeColor = document.getElementById('meta-theme-color');

  if (themeToggle && themeIcon) {
    const getThemeChoice = () => localStorage.getItem('theme') || 'light';

    const applyTheme = (choice, animate = false) => {
      localStorage.setItem('theme', choice);
      document.documentElement.setAttribute('data-theme', choice);
      if (metaThemeColor) {
        metaThemeColor.setAttribute('content', choice === 'dark' ? '#07090e' : '#f5f5f7');
      }

      if (animate) {
        themeToggle.classList.add('spinning');
        setTimeout(() => {
          themeIcon.className = choice === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
          themeToggle.classList.remove('spinning');
        }, 160);
      } else {
        themeIcon.className = choice === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
      }
    };

    themeToggle.addEventListener('click', () => {
      const nextTheme = getThemeChoice() === 'dark' ? 'light' : 'dark';
      applyTheme(nextTheme, true);
    });

    applyTheme(getThemeChoice(), false);
  }
});
