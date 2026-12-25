(() => {
  // 1. Keep theme button label synced with data-theme
  function syncThemeBtn() {
    const btn = document.getElementById("themeToggleBtn");
    if (!btn) return;
    const isLight = document.documentElement.getAttribute("data-theme") === "light";
    btn.textContent = isLight ? "Mode Gelap" : "Mode Terang";
    btn.setAttribute("aria-label", isLight ? "Aktifkan Mode Gelap" : "Aktifkan Mode Terang");
  }
  const themeObserver = new MutationObserver(syncThemeBtn);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  syncThemeBtn();

  // 2. Vertical-line Table of Contents ("Daftar Isi") with active scroll dot & Buka/Tutup
  let activeTocId = "";
  let scrollTicking = false;

  function setActiveToc(id) {
    if (!id || id === activeTocId) return;
    activeTocId = id;
    document.querySelectorAll("#scoreJump .jump-link").forEach(a => {
      a.classList.toggle("active", a.dataset.target === id);
    });
  }

  function refreshTocStates() {
    document.querySelectorAll("#scoreJump .jump-link").forEach(a => {
      const target = document.getElementById(a.dataset.target);
      const st = a.querySelector(".jump-state");
      if (!target || !st) return;
      const isOpen = target.classList.contains("open") || target.hasAttribute("open");
      st.textContent = isOpen ? "" : "Tertutup";
    });
  }

  function openSectionCard(card) {
    if (!card) return;
    if (card.tagName === "DETAILS") {
      card.open = true;
    } else if (!card.classList.contains("open")) {
      const hdr = card.querySelector(".section-header");
      if (hdr) hdr.click();
      card.classList.add("open");
      if (hdr) hdr.setAttribute("aria-expanded", "true");
    }
  }

  function closeSectionCard(card) {
    if (!card) return;
    if (card.tagName === "DETAILS") {
      card.open = false;
    } else if (card.classList.contains("open")) {
      const hdr = card.querySelector(".section-header");
      if (hdr) hdr.click();
      card.classList.remove("open");
      if (hdr) hdr.setAttribute("aria-expanded", "false");
    }
  }

  function updateScrollSpy() {
    const cards = Array.from(document.querySelectorAll("#topicContent .section-card[id]"));
    if (!cards.length) return;
    const anchor = 140;
    let current = cards[0].id;
    for (const c of cards) {
      const rect = c.getBoundingClientRect();
      if (rect.top <= anchor) {
        current = c.id;
      }
    }
    setActiveToc(current);
  }

  window.addEventListener("scroll", () => {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(() => {
      updateScrollSpy();
      scrollTicking = false;
    });
  }, { passive: true });

  function buildScoreMeta() {
    const metaEl = document.getElementById("scoreMeta");
    if (!metaEl) return;
    const items = document.querySelectorAll("#topicContent .checklist-item, #topicContent [data-item-id]");
    const scoredBtns = document.querySelectorAll("#topicContent .score-btn.active-0, #topicContent .score-btn.active-1, #topicContent .score-btn.active-2, #topicContent .score-pill.active-0, #topicContent .score-pill.active-1, #topicContent .score-pill.active-2, #topicContent .score-btn[aria-pressed='true']");
    let totalItems = items.length;
    let scoredCount = 0;
    let rawPoints = 0;
    const seen = new Set();
    scoredBtns.forEach(btn => {
      const key = btn.dataset.key || btn.dataset.id || btn.dataset.item || btn.closest(".checklist-item")?.dataset.id || "";
      const val = Number(btn.dataset.scoreVal ?? btn.dataset.score ?? btn.dataset.val ?? (btn.textContent || "0").trim());
      if (key && !seen.has(key)) {
        seen.add(key);
        scoredCount++;
        if (!Number.isNaN(val)) rawPoints += val;
      } else if (!key) {
        scoredCount++;
        if (!Number.isNaN(val)) rawPoints += val;
      }
    });
    if (totalItems === 0) {
      const groups = document.querySelectorAll("#topicContent .score-btns, #topicContent .score-buttons");
      totalItems = groups.length;
    }
    const maxPoints = totalItems * 2;
    metaEl.innerHTML = `<span>${scoredCount} / ${totalItems} item dinilai</span><span>${rawPoints} / ${maxPoints} poin</span>`;

    // Harmonize NBL badge wording
    const badge = document.getElementById("nblBadge");
    if (badge) {
      const txt = badge.textContent || "";
      const isPass = /lulus/i.test(txt) && !/belum/i.test(txt);
      badge.classList.toggle("pass", isPass);
      badge.textContent = isPass ? "Lulus · NBL 70%" : "Belum Capai NBL 70%";
    }
  }

  function buildToc() {
    const jumpEl = document.getElementById("scoreJump");
    const mainEl = document.getElementById("topicContent");
    if (!jumpEl || !mainEl) return;

    const cards = Array.from(mainEl.querySelectorAll(".section-card"));
    if (!cards.length) {
      jumpEl.innerHTML = "";
      return;
    }

    const items = cards.map((card, idx) => {
      if (!card.id) card.id = `sec-${idx + 1}`;
      const titleEl = card.querySelector(".section-title");
      let label = titleEl ? titleEl.textContent.trim() : `Bagian ${idx + 1}`;
      label = label.replace(/\s+/g, " ");
      const isOpen = card.classList.contains("open") || card.hasAttribute("open");
      return { id: card.id, label, isOpen };
    });

    jumpEl.innerHTML = `
      <div class="score-jump-head">
        <span class="score-jump-title">Daftar Isi</span>
        <div class="toc-toggle-pair">
          <button type="button" class="toc-mini-btn" id="btnExpandAll">Buka</button>
          <button type="button" class="toc-mini-btn" id="btnCollapseAll">Tutup</button>
        </div>
      </div>
      <div class="toc-rail">
        ${items.map(j => `
          <a class="jump-link" href="#${j.id}" data-target="${j.id}">
            <span>${j.label.replace(/</g, "&lt;")}</span>
            <span class="jump-state">${j.isOpen ? "" : "Tertutup"}</span>
          </a>
        `).join("")}
      </div>
    `;

    jumpEl.querySelectorAll(".jump-link").forEach(a => {
      a.addEventListener("click", e => {
        e.preventDefault();
        const targetId = a.dataset.target;
        const card = document.getElementById(targetId);
        if (card) {
          openSectionCard(card);
          refreshTocStates();
          setActiveToc(targetId);
          card.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });

    const expBtn = document.getElementById("btnExpandAll");
    const colBtn = document.getElementById("btnCollapseAll");
    if (expBtn) expBtn.addEventListener("click", () => {
      cards.forEach(openSectionCard);
      refreshTocStates();
    });
    if (colBtn) colBtn.addEventListener("click", () => {
      cards.forEach(closeSectionCard);
      refreshTocStates();
    });

    activeTocId = "";
    updateScrollSpy();
    buildScoreMeta();
  }

  const mainEl = document.getElementById("topicContent");
  if (mainEl) {
    // Watch topic re-renders
    const mo = new MutationObserver(() => {
      requestAnimationFrame(() => {
        buildToc();
      });
    });
    mo.observe(mainEl, { childList: true });

    // Watch open/close changes and score button clicks
    mainEl.addEventListener("click", () => {
      setTimeout(() => {
        refreshTocStates();
        buildScoreMeta();
      }, 30);
    });
  }

  // Watch score panel bulk actions
  ["btnAllTwo", "btnReset"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener("click", () => setTimeout(buildScoreMeta, 40));
  });

  // Ensure Escape closes lightbox cleanly
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      const modal = document.getElementById("lightboxModal");
      if (modal && modal.classList.contains("open")) {
        const closeBtn = document.getElementById("lightboxClose");
        if (closeBtn) closeBtn.click();
      }
    }
  });

  // Initial run
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(buildToc, 60));
  } else {
    setTimeout(buildToc, 60);
  }
})();
