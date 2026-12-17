(() => {
  const dataEl = document.getElementById('tdq27-picker-data');
  const cycleEl = document.getElementById('tdq27-quick-cycle');
  const budgetEl = document.getElementById('tdq27-quick-budget');
  const resultEl = document.getElementById('tdq27-quick-result');

  if (
    dataEl &&
    cycleEl instanceof HTMLSelectElement &&
    budgetEl instanceof HTMLSelectElement &&
    resultEl
  ) {
    const brands = JSON.parse(dataEl.textContent || '[]');
    const renderMatch = () => {
      const cycle = cycleEl.value;
      const maxBudget = Number(budgetEl.value);
      const matches = [];
      for (const b of brands) {
        for (const p of b.plans) {
          const cycleOk = cycle === 'all' || p.cycle === cycle;
          if (cycleOk && p.priceCny <= maxBudget) {
            matches.push({ brand: b, plan: p });
          }
        }
      }
      matches.sort((a, b) => a.brand.rank - b.brand.rank || a.plan.priceCny - b.plan.priceCny);
      const top = matches.slice(0, 3);
      resultEl.innerHTML = '';
      if (top.length === 0) {
        const p = document.createElement('p');
        p.style.margin = '0';
        p.textContent = '当前筛选条件暂无匹配档位，请适当放宽预算上限或切换付费周期。';
        resultEl.appendChild(p);
        return;
      }
      const summary = document.createElement('div');
      summary.style.fontWeight = '700';
      summary.style.marginBottom = '6px';
      summary.textContent = `共匹配 ${matches.length} 档参考方案（按全站排名优先展示前 3 项）：`;
      resultEl.appendChild(summary);

      const list = document.createElement('ul');
      list.style.margin = '0';
      list.style.paddingLeft = '18px';
      list.style.display = 'grid';
      list.style.gap = '4px';
      for (const item of top) {
        const li = document.createElement('li');
        const link = document.createElement('a');
        link.href = `/brands/${item.brand.slug}/`;
        link.textContent = `#${item.brand.rank} ${item.brand.name} · ${item.plan.name}`;
        li.appendChild(link);
        const span = document.createElement('span');
        span.textContent = `（¥${item.plan.priceCny} / ${item.plan.quotaGb}GB，约 ¥${item.plan.unit}/GB）`;
        li.appendChild(span);
        list.appendChild(li);
      }
      resultEl.appendChild(list);
    };

    cycleEl.addEventListener('change', renderMatch);
    budgetEl.addEventListener('change', renderMatch);
    renderMatch();
  }
})();
