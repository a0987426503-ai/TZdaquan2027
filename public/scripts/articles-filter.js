(() => {
  const artJson = document.getElementById('tdq27-art-json');
  const batchSel = document.getElementById('tdq27-art-batch');
  const pillarSel = document.getElementById('tdq27-art-pillar');
  const artTbody = document.getElementById('tdq27-art-tbody');
  const artCount = document.getElementById('tdq27-art-count');

  if (artJson && batchSel instanceof HTMLSelectElement && pillarSel instanceof HTMLSelectElement && artTbody && artCount) {
    const items = JSON.parse(artJson.textContent || '[]');
    const render = () => {
      const b = batchSel.value;
      const p = pillarSel.value;
      const filtered = items.filter((it) => (b === 'all' || String(it.batch) === b) && (p === 'all' || it.pillar === p));
      artCount.textContent = `当前展示：${filtered.length} / ${items.length} 篇规划选题`;
      artTbody.innerHTML = '';
      for (const it of filtered) {
        const tr = document.createElement('tr');
        const c1 = document.createElement('td');
        c1.className = 'tdq27-mono';
        c1.textContent = it.id;

        const c2 = document.createElement('td');
        c2.className = 'tdq27-mono';
        c2.textContent = `B${it.batch}`;

        const c3 = document.createElement('td');
        c3.textContent = it.pillarLabel;

        const c4 = document.createElement('td');
        c4.style.fontSize = '0.84rem';
        const clusterLabel = it.cluster === '品牌深度档案' ? '品牌档案编目' : it.cluster;
        c4.textContent = `${clusterLabel} · ${it.intent}`;

        const c5 = document.createElement('td');
        if (it.status === 'published') {
          const a = document.createElement('a');
          a.href = it.targetUrl;
          a.textContent = it.title;
          c5.appendChild(a);
        } else {
          c5.textContent = it.title;
        }

        const c6 = document.createElement('td');
        c6.className = 'tdq27-mono';
        c6.style.fontSize = '0.82rem';
        c6.textContent = it.primaryKeyword;

        const c7 = document.createElement('td');
        const badge = document.createElement('span');
        badge.className = `tdq27-tag ${it.status === 'published' ? 'tdq27-tag-accent' : ''}`;
        badge.textContent = it.status === 'published' ? '已发布' : '待产选题';
        c7.appendChild(badge);

        tr.append(c1, c2, c3, c4, c5, c6, c7);
        artTbody.appendChild(tr);
      }
    };
    batchSel.addEventListener('change', render);
    pillarSel.addEventListener('change', render);
  }
})();
