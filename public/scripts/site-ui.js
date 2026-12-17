(() => {
  const toggleBtn = document.querySelector('[data-menu-toggle]');
  const drawer = document.getElementById('tdq27-mobile-drawer');
  if (toggleBtn instanceof HTMLButtonElement && drawer instanceof HTMLElement) {
    toggleBtn.addEventListener('click', () => {
      const expanded = toggleBtn.getAttribute('aria-expanded') === 'true';
      toggleBtn.setAttribute('aria-expanded', String(!expanded));
      drawer.hidden = expanded;
      drawer.classList.toggle('is-open', !expanded);
    });
  }

  document.addEventListener('click', async (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const btn = target.closest('[data-copy-coupon]');
    if (!(btn instanceof HTMLButtonElement)) return;
    const code = btn.getAttribute('data-copy-coupon') || '';
    const original = btn.getAttribute('data-original-label') || btn.textContent || '';
    if (!btn.getAttribute('data-original-label')) {
      btn.setAttribute('data-original-label', original);
    }
    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(code);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = code;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }
    btn.textContent = copied ? `已复制 ${code}` : `请手动复制: ${code}`;
    window.setTimeout(() => {
      btn.textContent = btn.getAttribute('data-original-label') || original;
    }, 2200);
  });
})();
