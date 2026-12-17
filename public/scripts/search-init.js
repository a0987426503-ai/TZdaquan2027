(() => {
  const initSearch = () => {
    const statusEl = document.getElementById('tdq27-search-status');
    const hostEl = document.getElementById('tdq27-pagefind-host');
    if (!hostEl || !statusEl) return;
    const PagefindCtor = window.PagefindUI;
    if (typeof PagefindCtor === 'function') {
      new PagefindCtor({
        element: '#tdq27-pagefind-host',
        showSubResults: true,
        resetStyles: false,
      });
      statusEl.textContent = '全文索引已就绪，请输入关键词开始检索。';
    } else {
      statusEl.textContent = '当前环境尚未生成 Pagefind 构建索引，请运行静态构建后再检索。';
    }
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSearch);
  } else {
    initSearch();
  }
})();
