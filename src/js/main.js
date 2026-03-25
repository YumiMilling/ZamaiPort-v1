/* ─── MAIN.JS — CATSP Portal ─── */

(function() {
  'use strict';

  /* ── Mobile Nav Toggle ── */
  const navToggle = document.getElementById('navToggle');
  const nav = document.getElementById('nav');

  if (navToggle && nav) {
    navToggle.addEventListener('click', function() {
      nav.classList.toggle('open');
      navToggle.classList.toggle('active');
    });

    // Close nav when a link is clicked
    nav.querySelectorAll('a').forEach(function(link) {
      link.addEventListener('click', function() {
        nav.classList.remove('open');
        navToggle.classList.remove('active');
      });
    });
  }

  /* ── Scroll Reveal ── */
  const revealElements = document.querySelectorAll('.reveal');

  if ('IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.1,
      rootMargin: '0px 0px -40px 0px'
    });

    revealElements.forEach(function(el, i) {
      el.style.transitionDelay = (i % 5) * 0.08 + 's';
      revealObserver.observe(el);
    });
  } else {
    // Fallback: show all elements
    revealElements.forEach(function(el) {
      el.classList.add('visible');
    });
  }

  /* ── Budget Bar Animation ── */
  const budgetBars = document.querySelectorAll('.budget-fill');

  if (budgetBars.length && 'IntersectionObserver' in window) {
    const barObserver = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          const width = entry.target.getAttribute('data-width');
          entry.target.style.width = width + '%';
          barObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.3 });

    budgetBars.forEach(function(bar) {
      barObserver.observe(bar);
    });
  }

  /* ── Chatbot Pill → Circle Morph ── */
  var trigger = document.getElementById('chatbotTrigger');
  if (trigger) {
    // After 4 seconds, morph pill to compact circle
    setTimeout(function() {
      trigger.classList.add('compact');
    }, 4000);

    // On hover, show tooltip with encouraging message
    var tooltip = document.createElement('div');
    tooltip.className = 'chat-tooltip';
    var tips = [
      'Got a question about CATSP?',
      'I can help you navigate this program',
      'Ask me anything — budgets, programs, your role',
      'Need help understanding CATSP?',
      'Try me — I know every page of this program'
    ];
    tooltip.textContent = tips[Math.floor(Math.random() * tips.length)];
    trigger.parentElement.appendChild(tooltip);

    trigger.addEventListener('mouseenter', function() {
      tooltip.textContent = tips[Math.floor(Math.random() * tips.length)];
      tooltip.classList.add('visible');
    });
    trigger.addEventListener('mouseleave', function() {
      tooltip.classList.remove('visible');
    });
  }

  /* ── Header Hide on Scroll Down, Show on Scroll Up ── */
  const header = document.querySelector('.header');
  let lastScroll = 0;

  if (header) {
    window.addEventListener('scroll', function() {
      const currentScroll = window.pageYOffset;
      if (currentScroll > lastScroll && currentScroll > 100) {
        header.style.transform = 'translateY(-100%)';
      } else {
        header.style.transform = 'translateY(0)';
      }
      lastScroll = currentScroll;
    }, { passive: true });
  }

})();

/* ── Money Scale Visualization ── */
var currentStage = 1;
var stageAmounts = ['K100', 'K10,000', 'K100,000', 'K1,000,000,000', 'K10,000,000,000', 'K113,800,000,000'];

function goToStage(n) {
  currentStage = n;
  // Update stages
  document.querySelectorAll('.scale-stage').forEach(function(s) {
    s.classList.remove('active');
    if (parseInt(s.getAttribute('data-stage')) === n) s.classList.add('active');
  });
  // Update dots
  document.querySelectorAll('.scale-dot').forEach(function(d, i) {
    d.classList.toggle('active', i === n - 1);
  });
  // Update counter with animation
  var el = document.getElementById('scaleAmount');
  if (el) {
    el.style.transform = 'scale(1.1)';
    el.textContent = stageAmounts[n - 1];
    setTimeout(function() { el.style.transform = 'scale(1)'; }, 200);
  }
}

// Auto-play on scroll into view
(function() {
  var viz = document.getElementById('scaleViz');
  if (!viz || !('IntersectionObserver' in window)) return;

  var played = false;
  var observer = new IntersectionObserver(function(entries) {
    if (entries[0].isIntersecting && !played) {
      played = true;
      var stage = 1;
      var interval = setInterval(function() {
        stage++;
        if (stage > 6) { clearInterval(interval); return; }
        goToStage(stage);
      }, 1800);
    }
  }, { threshold: 0.3 });

  observer.observe(viz);
})();

/* ── Accordion ── */
function toggleAccordion(button) {
  const item = button.parentElement;
  const body = item.querySelector('.accordion-body');
  const isOpen = item.classList.contains('open');

  // Close all
  document.querySelectorAll('.accordion-item.open').forEach(function(openItem) {
    openItem.classList.remove('open');
    openItem.querySelector('.accordion-body').style.maxHeight = null;
  });

  // Open clicked (if it was closed)
  if (!isOpen) {
    item.classList.add('open');
    body.style.maxHeight = body.scrollHeight + 'px';
  }
}
