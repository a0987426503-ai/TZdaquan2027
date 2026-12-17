(() => {
  const cmpJsonEl = document.getElementById('tdq27-cmp-json');
  const selA = document.getElementById('tdq27-cmp-a');
  const selB = document.getElementById('tdq27-cmp-b');
  const outEl = document.getElementById('tdq27-cmp-output');

  if (cmpJsonEl && selA instanceof HTMLSelectElement && selB instanceof HTMLSelectElement && outEl) {
    const list = JSON.parse(cmpJsonEl.textContent || '[]');
    const bySlug = new Map(list.map((item) => [item.slug, item]));

    const renderCard = (b) => {
      const card = document.createElement('article');
      card.className = b.rank === 1 ? 'tdq27-card-highlight' : 'tdq27-card';

      const h2 = document.createElement('h2');
      h2.className = 'tdq27-h2';
      h2.textContent = `#${b.rank} ${b.name}`;
      card.appendChild(h2);

      const p = document.createElement('p');
      p.style.fontSize = '0.9rem';
      p.style.color = 'var(--tdq27-ink-muted)';
      p.textContent = b.tagline;
      card.appendChild(p);

      const ul = document.createElement('ul');
      ul.style.paddingLeft = '18px';
      ul.style.fontSize = '0.88rem';
      ul.style.display = 'grid';
      ul.style.gap = '4px';
      [
        `线路类型：${b.lineType}`,
        `支持协议：${b.protocols}`,
        `优惠码：${b.couponCode}`,
        `邀请码：${b.inviteCode}`,
      ].forEach((txt) => {
        const li = document.createElement('li');
        li.textContent = txt;
        ul.appendChild(li);
      });
      card.appendChild(ul);

      const planHead = document.createElement('h3');
      planHead.className = 'tdq27-h3';
      planHead.style.marginTop = '14px';
      planHead.textContent = `归档套餐明细（${b.plans.length} 档）`;
      card.appendChild(planHead);

      const pList = document.createElement('ul');
      pList.style.paddingLeft = '18px';
      pList.style.fontSize = '0.86rem';
      pList.style.display = 'grid';
      pList.style.gap = '4px';
      for (const pl of b.plans) {
        const li = document.createElement('li');
        li.textContent = `${pl.name}（${pl.cycleLabel}）：¥${pl.priceCny} / ${pl.quotaGb}GB（约 ¥${pl.unit.toFixed(3)}/GB）`;
        pList.appendChild(li);
      }
      card.appendChild(pList);

      const actions = document.createElement('div');
      actions.style.display = 'flex';
      actions.style.flexWrap = 'wrap';
      actions.style.gap = '8px';
      actions.style.marginTop = '14px';

      const detailA = document.createElement('a');
      detailA.className = 'tdq27-btn tdq27-btn-outline';
      detailA.href = `/brands/${b.slug}/`;
      detailA.textContent = `查看 ${b.name} 档案`;
      actions.appendChild(detailA);

      const affA = document.createElement('a');
      affA.className = 'tdq27-btn tdq27-btn-accent';
      affA.href = b.affiliateUrl;
      affA.target = '_blank';
      affA.rel = 'nofollow sponsored noopener noreferrer';
      affA.textContent = `前往 ${b.name} 注册 ↗`;
      actions.appendChild(affA);

      card.appendChild(actions);
      return card;
    };

    const renderBoth = () => {
      const a = bySlug.get(selA.value);
      const b = bySlug.get(selB.value);
      if (!a || !b) return;
      outEl.innerHTML = '';
      outEl.appendChild(renderCard(a));
      outEl.appendChild(renderCard(b));
    };

    selA.addEventListener('change', renderBoth);
    selB.addEventListener('change', renderBoth);
    renderBoth();
  }
})();
