(function () {
  // TAB SWITCHING
  var bars = document.querySelectorAll('.tab-bar');

  bars.forEach(function (bar) {
    var tabs = bar.querySelectorAll('.tab');

    tabs.forEach(function (tab) {
      var pick = function () {
        tabs.forEach(function (t) {
          t.setAttribute(
            'aria-pressed',
            t === tab ? 'true' : 'false'
          );
        });

        document.querySelectorAll('.panel').forEach(function (p) {
          p.classList.toggle(
            'active',
            p.id === tab.getAttribute('data-target')
          );
        });
      };

      tab.addEventListener('click', pick);
      tab.addEventListener('mouseenter', pick);
    });
  });
})();

(function () {
  // SCROLL EFFECT
  var f = function () {
    document.body.classList.toggle('scrolled', window.scrollY > 300);
  };

  window.addEventListener('scroll', f, { passive: true });
  f();
})();

(function () {
  // UNIFIED AUTOMATIC FADE CAROUSELS (5-6s)
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function initCarousel(wrap) {
    if (wrap._blBound) return;
    wrap._blBound = true;

    var slides = wrap.querySelectorAll('img');
    var dots = wrap.querySelectorAll('.bl-carousel-dots button');
    slides.forEach(function (s) {
      if (s.loading === 'lazy') s.loading = 'eager';
      if (!s.complete) { var p = new Image(); p.src = s.currentSrc || s.src; }
    });
    if (slides.length <= 1) {
      if (slides.length === 1) slides[0].classList.add('active');
      return;
    }

    var interval = parseInt(wrap.getAttribute('data-interval'), 10) || 5500;
    var current = 0;
    var timer;

    function show(idx) {
      current = ((idx % slides.length) + slides.length) % slides.length;
      slides.forEach(function (s, i) { s.classList.toggle('active', i === current); });
      dots.forEach(function (d, i) {
        d.classList.toggle('active', i === current);
        d.setAttribute('aria-pressed', i === current ? 'true' : 'false');
      });
    }

    function start() {
      if (reduced) return;
      clearInterval(timer);
      timer = setInterval(function () { show(current + 1); }, interval);
    }

    dots.forEach(function (d, i) {
      d.addEventListener('click', function () {
        show(i);
        start();
      });
    });

    show(0);
    start();
  }

  function initAll() {
    document.querySelectorAll('.bl-carousel').forEach(initCarousel);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }
})();
