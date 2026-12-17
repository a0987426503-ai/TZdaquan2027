(() => {
  const jsonEl = document.getElementById('tdq27-all-plans-json');
  const cycleSelect = document.getElementById('tdq27-plan-cycle');
  const brandSelect = document.getElementById('tdq27-plan-brand');
  const sortSelect = document.getElementById('tdq27-plan-sort');
  const tbody = document.getElementById('tdq27-plans-tbody');
  const statsEl = document.getElementById('tdq27-plan-stats');

  const cycleNames = {
    monthly: '月付',
    annual: '年付（按月重置）',
    onetime: '一次性不限时',
    custom: '年付弹性总量',
  };

  if (
    jsonEl &&
    cycleSelect instanceof HTMLSelectElement &&
    brandSelect instanceof HTMLSelectElement &&
    sortSelect instanceof HTMLSelectElement &&
    tbody &&
    statsEl
  ) {
    const plans = JSON.parse(jsonEl.textContent || '[]');
    const render = () => {
      const c = cycleSelect.value;
      const b = brandSelect.value;
      const s = sortSelect.value;

      const filtered = plans.filter((p) => (c === 'all' || p.cycle === c) && (b === 'all' || p.brandSlug === b));
      filtered.sort((x, y) => {
        if (s === 'price-asc') return x.priceCny - y.priceCny || x.brandRank - y.brandRank;
        if (s === 'unit-asc') return x.unitPriceCnyPerGb - y.unitPriceCnyPerGb || x.brandRank - y.brandRank;
        if (s === 'quota-desc') return y.quotaGb - x.quotaGb || x.brandRank - y.brandRank;
        return x.brandRank - y.brandRank || x.priceCny - y.priceCny;
      });

      statsEl.textContent = `当前显示：${filtered.length} 档参考套餐（共 ${plans.length} 档）`;
      tbody.innerHTML = '';
      for (const p of filtered) {
        const tr = document.createElement('tr');
        const tdBrand = document.createElement('td');
        const a = document.createElement('a');
        a.href = `/brands/${p.brandSlug}/`;
        const strong = document.createElement('strong');
        strong.textContent = `#${p.brandRank} ${p.brandName}`;
        a.appendChild(strong);
        tdBrand.appendChild(a);
        tr.appendChild(tdBrand);

        const cells = [
          p.name,
          cycleNames[p.cycle] || p.cycle,
          `¥${p.priceCny}`,
          `${p.quotaGb} GB`,
          `¥${Number(p.unitPriceCnyPerGb).toFixed(3)}`,
          p.couponCode || '无公开码',
          p.note,
        ];
        cells.forEach((val, idx) => {
          const td = document.createElement('td');
          if (idx >= 2 && idx <= 5) td.className = 'tdq27-mono';
          if (idx === 2) td.style.fontWeight = '700';
          if (idx === 6) {
            td.style.fontSize = '0.84rem';
            td.style.color = 'var(--tdq27-ink-muted)';
          }
          td.textContent = val;
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      }
    };

    cycleSelect.addEventListener('change', render);
    brandSelect.addEventListener('change', render);
    sortSelect.addEventListener('change', render);
  }
})();
