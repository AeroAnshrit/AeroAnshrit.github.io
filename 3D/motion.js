const motionRoot = new URL('motion/', document.currentScript.src);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

class CadSequence extends HTMLElement {
  connectedCallback() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 800;
    this.replaceChildren(canvas);
    const ctx = canvas.getContext('2d');
    const hero = this.closest('.hero-banner');
    const modal = this.closest('.modal-window');
    const parent = modal || window;
    const cache = new Map();
    let active = false, current = 0, goal = 0, raf, last = -1;

    // Each sheet contains eight views. Keep only nearby sheets decoded.
    const sheet = index => {
      if (!cache.has(index)) {
        const img = new Image();
        img.onload = () => {
          if (active && index === Math.floor(current / 8) && !raf) tick();
        };
        img.src = new URL(this.dataset.model + '-' + index + '.webp', motionRoot);
        cache.set(index, img);
      }
      return cache.get(index);
    };
    function paint() {
      const frame = Math.floor(current);
      const index = Math.floor(frame / 8);
      const img = sheet(index);
      if (!img.naturalWidth || last === frame) return;
      ctx.clearRect(0, 0, 800, 800);
      ctx.drawImage(img, frame % 4 * 800, Math.floor(frame % 8 / 4) * 800, 800, 800, 0, 0, 800, 800);
      last = frame;
      if (!reduced.matches) {
        for (const key of cache.keys()) if (Math.abs(key - index) > 1) cache.delete(key);
        if (index < 7 && goal > current) sheet(index + 1);
        if (index > 0 && goal < current) sheet(index - 1);
      }
    }
    function tick() {
      raf = null;
      if (!active) return;
      // Wait for the initial view so slow connections still see the entrance.
      if (last === -1 && !sheet(Math.floor(current / 8)).naturalWidth) return;
      current += (goal - current) * .065;
      if (Math.abs(goal - current) < .08) current = goal;
      paint();
      if (goal !== current) raf = requestAnimationFrame(tick);
    }
    const update = () => {
      if (!active) return;
      const rect = this.getBoundingClientRect();
      const progress = hero ? -hero.getBoundingClientRect().top / (hero.offsetHeight * .58)
        : modal ? modal.scrollTop / Math.max(1, Math.min(rect.height * .7, modal.scrollHeight - modal.clientHeight))
        : (innerHeight - rect.top) / (innerHeight + rect.height * .35);
      goal = reduced.matches ? 25 : 19 + 44 * Math.min(1, Math.max(0, progress));
      if (reduced.matches) current = goal;
      if (!raf) tick();
    };
    const observer = new IntersectionObserver(([entry]) => {
      active = entry.isIntersecting;
      if (active) update();
      else { cancelAnimationFrame(raf); raf = null; cache.clear(); }
    });
    observer.observe(this);
    parent.addEventListener('scroll', update, {passive:true});
    window.addEventListener('resize', update);
    reduced.addEventListener('change', update);
    this.dispose = () => {
      active = false;
      observer.disconnect();
      cancelAnimationFrame(raf);
      parent.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      reduced.removeEventListener('change', update);
      cache.clear();
    };
  }
  disconnectedCallback() { this.dispose?.(); }
}
customElements.define('cad-sequence', CadSequence);
