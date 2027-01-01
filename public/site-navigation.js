// Shared by the React homepage and the standalone learning pages.
const navigation = [
  { label: "Learn Hebrew", links: [
    ["Choose a track", "/#tracks"],
    ["Find your starting point", "/#find-your-doorway"],
    ["Letters & vowel foundations", "/letter-vowel-foundations.html"],
    ["Aleph · First letters", "/aleph-track.html"],
    ["Bet · Build words", "/bet-track.html"],
    ["Gimel · Read with meaning", "/gimel-track.html"],
  ]},
  { label: "Study", links: [
    ["This week’s Torah", "/noahide-parcha.html"],
    ["Explore study paths", "/study.html"],
    ["Guided Jewish study", "/jewish-study.html"],
    ["Source Library", "/sources.html"],
  ]},
  { label: "Discover", links: [
    ["All discovery tools", "/discover.html"],
    ["Letter & Vowel Laboratory", "/letter-lab.html"],
    ["Hebrew Root Explorer", "/root-explorer.html"],
    ["Historical Script Museum", "/script-museum.html"],
    ["The 231 Gates", "/231-gates.html"],
    ["Torah Engine", "/torah-engine.html"],
    ["Hidden Threads of Torah", "/hidden-threads.html"],
    ["Gematria calculator", "/gematria.html"],
  ]},
  { label: "Play", links: [
    ["Hebrew Challenge Lab", "/hebrew-challenges.html"],
    ["Blaze · Three adventures", "/bridge-campaign.html"],
    ["Lantern Bridge", "/bridge-of-letters.html"],
    ["Word Garden", "/word-garden.html"],
  ]},
  { label: "For Teachers", links: [
    ["Teaching Center", "/teacher-resources.html"],
    ["Teacher Guide", "/teacher-guide.html"],
    ["Placement Quick-Check", "/placement-quick-check.html"],
    ["Week 1 Packet", "/week-1-teaching-packet.html"],
    ["For schools", "/about.html#schools"],
  ]},
  { label: "About", links: [
    ["The Foundation", "/about.html"],
    ["Install the app", "/install-app.html"],
    ["Support the work", "/about.html#support"],
  ]},
];

class LuminaNexusNavigation extends HTMLElement {
  connectedCallback() {
    if (this.controller) return;
    this.classList.add("ln-navigation");
    this.innerHTML = `
      <a class="ln-skip" href="#main-content">Skip to content</a>
      <nav class="ln-nav" aria-label="Main navigation">
        <a class="ln-brand" href="/"><span class="ln-mark" lang="he" aria-hidden="true">א</span> <span>LuminaNexus</span></a>
        <div class="ln-actions"><a class="ln-app" href="/install-app.html">Install App</a><a class="ln-chavruta" href="/#chavruta">Chavruta</a><button class="ln-toggle" type="button" aria-expanded="false" aria-controls="ln-links">Menu <span aria-hidden="true">☰</span></button></div>
        <div class="ln-links" id="ln-links">${navigation.map(item => item.href
          ? `<a class="ln-direct ${item.className || ""}" href="${item.href}">${item.label}</a>`
          : `<details class="ln-group"><summary>${item.label}<span class="ln-chevron" aria-hidden="true"></span></summary>
            <div class="ln-dropdown">${item.links.map(([text, href]) => `<a href="${href}">${text}</a>`).join("")}</div>
          </details>`).join("")}</div>
      </nav>`;
    this.controller = new AbortController();
    const { signal } = this.controller;
    import('/page-reader.js').then(({mountPageReader})=>{
      if(!signal.aborted)this.removePageReader=mountPageReader(this);
    }).catch(()=>{/* Navigation and lessons stay usable without speech support. */});
    const toggle = this.querySelector(".ln-toggle");
    const groups = [...this.querySelectorAll("details")];
    const syncMenuHeight = () => this.style.setProperty("--ln-header-height", `${Math.ceil(this.getBoundingClientRect().height)}px`);
    syncMenuHeight();
    if (typeof ResizeObserver === "function") {
      const sizes = new ResizeObserver(syncMenuHeight);
      sizes.observe(this);
      signal.addEventListener("abort", () => sizes.disconnect(), { once: true });
    }
    const closeGroups = () => groups.forEach(group => { group.open = false; });
    const closeMenu = () => {
      this.classList.remove("ln-open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.firstChild.textContent = "Menu ";
      closeGroups();
    };
    toggle.addEventListener("click", () => {
      const open = this.classList.toggle("ln-open");
      toggle.setAttribute("aria-expanded", String(open));
      toggle.firstChild.textContent = open ? "Close " : "Menu ";
      if (!open) closeGroups();
      else {
        // The floating reader occupies the same lower viewport as the mobile
        // menu. Close its disclosure without stopping any active narration.
        const reader = this.querySelector(".ln-reader");
        if (reader) reader.open = false;
      }
    }, { signal });
    groups.forEach(group => group.querySelector("summary").addEventListener("click", () => {
      groups.forEach(other => { if (other !== group) other.open = false; });
    }, { signal }));
    this.addEventListener("keydown", event => {
      if (event.key !== "Escape") return;
      const group = event.target.closest("details[open]");
      if (group) {
        group.open = false;
        group.querySelector("summary").focus();
      } else if (this.classList.contains("ln-open")) {
        closeMenu();
        toggle.focus();
      } else return;
      event.preventDefault();
    }, { signal });
    document.addEventListener("click", event => {
      if (!this.contains(event.target)) closeMenu();
    }, { signal });
    this.addEventListener("focusout", event => {
      if (!this.contains(event.relatedTarget)) closeMenu();
    }, { signal });
    this.addEventListener("click", event => {
      const link = event.target.closest("a");
      if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const url = new URL(link.href);
      closeMenu();
      if (url.pathname === location.pathname && url.hash && url.hash !== "#chavruta") {
        requestAnimationFrame(() => {
          const target = document.getElementById(url.hash.slice(1));
          if (!target) return;
          if (target.tagName === "DETAILS") target.open = true;
          if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
          target.focus({ preventScroll: true });
        });
      }
    }, { signal });
    const trackRoute = path => /^\/(aleph|bet|gimel)-track(?:\.html)?$/.test(path) ? path.replace(/\.html$/, "") : path;
    const markCurrent = () => {
      this.querySelectorAll(".ln-dropdown a, .ln-direct, .ln-app").forEach(link => {
        const url = new URL(link.href);
        const current = url.origin === location.origin && trackRoute(url.pathname) === trackRoute(location.pathname) && (url.hash ? url.hash === location.hash : true);
        if (current) link.setAttribute("aria-current", url.hash ? "location" : "page");
        else link.removeAttribute("aria-current");
      });
      groups.forEach(group => group.classList.toggle("ln-current", Boolean(group.querySelector("[aria-current]"))));
    };
    window.addEventListener("hashchange", markCurrent, { signal });
    matchMedia("(min-width: 1081px)").addEventListener("change", closeMenu, { signal });
    markCurrent();
  }

  disconnectedCallback() {
    this.removePageReader?.();
    this.controller?.abort();
    this.controller = null;
  }
}

customElements.define("luminanexus-navigation", LuminaNexusNavigation);
