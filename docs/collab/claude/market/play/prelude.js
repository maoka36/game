// 比第六、第七轮的监听先登记：新屋子和艾琳的互动由这里接走，其余原样放行。
export const hooks = { use: null, tap: null, nearby: null };
const layer = () => document.getElementById('overlay-layer'), stop = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
document.addEventListener('click', (e) => { if (e.target.closest?.('#btn-ctx-primary') && layer()?.hidden && hooks.use?.()) stop(e); }, true);
window.addEventListener('keydown', (e) => { if (!['e', 'E', ' ', 'Enter'].includes(e.key) || !layer()?.hidden || e.target.closest?.('button')) return; if (!e.repeat && hooks.tap?.()) return stop(e); if (hooks.nearby?.()) { if (!e.repeat) hooks.use(); stop(e); } }, true);
