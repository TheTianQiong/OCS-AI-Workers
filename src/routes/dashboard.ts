// ============================================================
// 管理员面板 HTML 页面
// ============================================================

import { Hono } from "hono";
import type { Env } from "../types";

const app = new Hono<{ Bindings: Env }>();

/**
 * GET /admin - 管理面板页面
 * 返回完整的单页 HTML 管理界面
 */
app.get("/admin", (c) => {
  const origin = new URL(c.req.url).origin;
  const html = getDashboardHTML(origin);

  return c.html(html);
});

/**
 * 管理面板 HTML 模板
 */
function getDashboardHTML(origin: string): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>OCS AI 接口管理面板</title>
<style>
  :root {
    --bg: #0f172a;
    --card: #1e293b;
    --border: #334155;
    --text: #e2e8f0;
    --muted: #94a3b8;
    --primary: #3b82f6;
    --danger: #ef4444;
    --success: #22c55e;
    --warning: #f59e0b;
  }
  * { margin:0; padding:0; box-sizing:border-box; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    background: var(--bg); color: var(--text); min-height: 100vh;
    line-height: 1.6;
  }
  .container { max-width: 1200px; margin: 0 auto; padding: 20px; }

  /* Header */
  .header {
    background: var(--card); border: 1px solid var(--border);
    border-radius: 12px; padding: 20px 24px; margin-bottom: 24px;
    display: flex; justify-content: space-between; align-items: center;
    flex-wrap: wrap; gap: 12px;
  }
  .header h1 { font-size: 1.5rem; color: var(--primary); }
  .status-badge {
    display: inline-flex; align-items: center; gap: 6px;
    background: rgba(34,197,94,.15); color: var(--success);
    padding: 4px 12px; border-radius: 20px; font-size: .85rem;
  }
  .status-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--success); animation: pulse 2s infinite; }
  @keyframes pulse { 0%,100% { opacity:1 } 50% { opacity:.4 } }
  .api-url {
    background: var(--bg); padding: 6px 12px; border-radius: 6px;
    font-family: monospace; font-size: .85rem; color: var(--muted);
  }

  /* Cards */
  .stats-grid {
    display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 16px; margin-bottom: 24px;
  }
  .stat-card {
    background: var(--card); border: 1px solid var(--border);
    border-radius: 10px; padding: 20px;
  }
  .stat-card .label { font-size: .85rem; color: var(--muted); margin-bottom: 4px; }
  .stat-card .value { font-size: 2rem; font-weight: 700; }

  /* Tables */
  .section {
    background: var(--card); border: 1px solid var(--border);
    border-radius: 12px; padding: 24px; margin-bottom: 24px;
  }
  .section h2 {
    font-size: 1.15rem; margin-bottom: 16px;
    display: flex; justify-content: space-between; align-items: center;
  }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; color: var(--muted); font-size: .8rem; text-transform: uppercase; padding: 10px 12px; border-bottom: 1px solid var(--border); }
  td { padding: 12px; border-bottom: 1px solid rgba(51,65,85,.5); font-size: .9rem; }
  tr:last-child td { border-bottom: none; }
  .mono { font-family: monospace; font-size: .85rem; }
  .badge { display: inline-block; padding: 2px 10px; border-radius: 12px; font-size: .8rem; }
  .badge-on { background: rgba(34,197,94,.15); color: var(--success); }
  .badge-off { background: rgba(239,68,68,.15); color: var(--danger); }

  /* Buttons */
  .btn {
    padding: 8px 16px; border: none; border-radius: 8px; cursor: pointer;
    font-size: .85rem; font-weight: 500; transition: all .2s;
    display: inline-flex; align-items: center; gap: 6px;
  }
  .btn:disabled { opacity: .5; cursor: not-allowed; }
  .btn-primary { background: var(--primary); color: white; }
  .btn-primary:hover { background: #2563eb; }
  .btn-danger { background: transparent; border: 1px solid var(--danger); color: var(--danger); }
  .btn-danger:hover { background: var(--danger); color: white; }
  .btn-sm { padding: 4px 10px; font-size: .8rem; }

  /* Charts */
  .chart-container { height: 200px; display: flex; align-items: flex-end; gap: 4px; padding-top: 20px; }
  .chart-bar {
    flex: 1; background: var(--primary); border-radius: 3px 3px 0 0;
    min-height: 1px; transition: height .3s; position: relative;
  }
  .chart-bar:hover { opacity: .7; }
  .chart-labels { display: flex; gap: 4px; margin-top: 8px; }
  .chart-label { flex: 1; font-size: .65rem; color: var(--muted); text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .chart-empty { color: var(--muted); text-align: center; padding: 40px; }

  /* Modal */
  .modal-overlay {
    position: fixed; inset: 0; background: rgba(0,0,0,.7);
    display: flex; align-items: center; justify-content: center; z-index: 100;
  }
  .modal {
    background: var(--card); border: 1px solid var(--border);
    border-radius: 16px; padding: 32px; max-width: 480px; width: 90%;
  }
  .modal h3 { margin-bottom: 16px; }
  .key-display {
    background: var(--bg); border: 1px solid var(--border);
    padding: 16px; border-radius: 8px; font-family: monospace;
    font-size: 1rem; word-break: break-all; margin: 12px 0;
    user-select: all; text-align: center;
  }
  .warning { color: var(--warning); font-size: .85rem; margin: 8px 0; }

  /* Forms */
  input[type="text"], input[type="password"] {
    background: var(--bg); border: 1px solid var(--border);
    color: var(--text); padding: 10px 14px; border-radius: 8px;
    width: 100%; font-size: .9rem; outline: none;
  }
  input:focus { border-color: var(--primary); }

  /* Login */
  .login-container {
    display: flex; align-items: center; justify-content: center; min-height: 100vh;
  }
  .login-box {
    background: var(--card); border: 1px solid var(--border);
    border-radius: 16px; padding: 40px; max-width: 400px; width: 90%;
  }
  .login-box h1 { text-align: center; margin-bottom: 24px; color: var(--primary); }
  .form-group { margin-bottom: 16px; }
  .form-group label { display: block; margin-bottom: 6px; font-size: .9rem; color: var(--muted); }
  .error-msg { color: var(--danger); font-size: .85rem; margin-top: 8px; }

  /* Tabs */
  .tabs { display: flex; gap: 4px; margin-bottom: 16px; }
  .tab {
    padding: 8px 16px; border-radius: 8px; cursor: pointer;
    font-size: .85rem; color: var(--muted); border: 1px solid transparent;
    transition: all .2s;
  }
  .tab.active { background: rgba(59,130,246,.15); color: var(--primary); border-color: var(--primary); }
  .tab:hover { color: var(--text); }

  /* Pagination */
  .pagination { display: flex; justify-content: center; align-items: center; gap: 8px; margin-top: 16px; }
  .pagination span { color: var(--muted); font-size: .85rem; }

  /* Utility */
  .hidden { display: none !important; }
  .mt-16 { margin-top: 16px; }
  .mb-16 { margin-bottom: 16px; }
  .text-muted { color: var(--muted); font-size: .85rem; }
  .flex-between { display: flex; justify-content: space-between; align-items: center; }

  @media (max-width: 640px) {
    .container { padding: 12px; }
    .header { flex-direction: column; align-items: flex-start; }
    .stats-grid { grid-template-columns: repeat(2, 1fr); }
    table { font-size: .8rem; }
    th, td { padding: 8px 6px; }
  }
</style>
</head>
<body>
<div id="app"></div>

<script>
// ========== 全局状态 ==========
const ORIGIN = "${origin}";
let authToken = localStorage.getItem('ocs_admin_token') || '';
let currentKeysPage = 1;

// ========== API 辅助函数 ==========
async function api(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (authToken) headers['Authorization'] = 'Bearer ' + authToken;
  const res = await fetch(ORIGIN + path, { ...opts, headers: { ...headers, ...(opts.headers||{}) } });
  return res.json();
}

function setToken(token) {
  authToken = token;
  localStorage.setItem('ocs_admin_token', token);
}

function clearToken() {
  authToken = '';
  localStorage.removeItem('ocs_admin_token');
}

// ========== 渲染函数 ==========
async function renderApp() {
  if (!authToken) { renderLogin(); return; }
  // 验证 token
  const statsRes = await api('/admin/api/stats');
  if (statsRes.code !== 1) { clearToken(); renderLogin(); return; }
  renderDashboard(statsRes.data);
}

function renderLogin() {
  document.getElementById('app').innerHTML = \`
    <div class="login-container">
      <div class="login-box">
        <h1>OCS AI 管理面板</h1>
        <div class="form-group">
          <label>用户名</label>
          <input type="text" id="login-username" placeholder="请输入管理员用户名" autocomplete="username">
        </div>
        <div class="form-group">
          <label>密码</label>
          <input type="password" id="login-password" placeholder="请输入密码" autocomplete="current-password">
        </div>
        <div id="login-error" class="error-msg hidden"></div>
        <button class="btn btn-primary" style="width:100%;justify-content:center;margin-top:8px" onclick="doLogin()">
          登 录
        </button>
      </div>
    </div>
  \`;
  document.getElementById('login-password')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') doLogin();
  });
}

async function doLogin() {
  const username = document.getElementById('login-username').value;
  const password = document.getElementById('login-password').value;
  const errEl = document.getElementById('login-error');

  if (!username || !password) {
    errEl.textContent = '请输入用户名和密码';
    errEl.classList.remove('hidden');
    return;
  }

  const res = await api('/admin/api/login', {
    method: 'POST',
    body: JSON.stringify({ username, password })
  });

  if (res.code !== 1) {
    errEl.textContent = res.msg || '登录失败';
    errEl.classList.remove('hidden');
    return;
  }

  setToken(res.token);
  renderApp();
}

// ========== 仪表盘 ==========
async function renderDashboard(stats) {
  document.getElementById('app').innerHTML = \`
    <!-- Header -->
    <div class="container">
      <div class="header">
        <div>
          <h1>OCS AI 接口管理面板</h1>
          <div style="margin-top:4px">
            <span class="status-badge"><span class="status-dot"></span>运行中</span>
            <span style="margin-left:8px;color:var(--muted);font-size:.85rem">\${stats.provider} / \${stats.model}</span>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:12px">
          <span class="api-url">\${ORIGIN}/search</span>
          <button class="btn btn-danger btn-sm" onclick="doLogout()">退出</button>
        </div>
      </div>

      <!-- Stats Cards -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="label">🔑 密钥总数</div>
          <div class="value">\${stats.totalKeys}</div>
          <div class="text-muted">启用: \${stats.enabledKeys}</div>
        </div>
        <div class="stat-card">
          <div class="label">📊 今日请求</div>
          <div class="value">\${formatNum(stats.todayRequests)}</div>
        </div>
        <div class="stat-card">
          <div class="label">📈 总请求数</div>
          <div class="value">\${formatNum(stats.totalRequests)}</div>
        </div>
        <div class="stat-card">
          <div class="label">📝 题目存档</div>
          <div class="value">\${formatNum(stats.totalQuestions)}</div>
        </div>
      </div>

      <!-- Keys Table -->
      <div class="section">
        <h2>
          🔑 API 密钥管理
          <button class="btn btn-primary btn-sm" onclick="showCreateKeyModal()">+ 新建密钥</button>
        </h2>
        <div id="keys-table-container">加载中...</div>
        <div id="keys-pagination" class="pagination"></div>
      </div>

      <!-- Traffic Chart -->
      <div class="section">
        <h2>📈 流量趋势（近7天）</h2>
        <div id="traffic-chart">加载中...</div>
      </div>
    </div>

    <!-- Create Key Modal (hidden) -->
    <div id="key-modal" class="modal-overlay hidden">
      <div class="modal">
        <h3 id="modal-title">新建 API 密钥</h3>
        <div id="modal-content"></div>
        <button class="btn btn-primary" style="margin-top:16px" id="modal-close-btn" onclick="closeModal()">关闭</button>
      </div>
    </div>
  \`;

  loadKeysTable();
  loadTrafficChart();

  // 30秒自动刷新统计
  setInterval(async () => {
    const newStats = await api('/admin/api/stats');
    if (newStats.code === 1) renderDashboard(newStats.data);
  }, 30000);
}

function formatNum(n) {
  if (n >= 1000000) return (n/1000000).toFixed(1) + 'M';
  if (n >= 1000) return (n/1000).toFixed(1) + 'K';
  return String(n);
}

// ========== 密钥表格 ==========
async function loadKeysTable(page = 1) {
  currentKeysPage = page;
  const container = document.getElementById('keys-table-container');
  const pagination = document.getElementById('keys-pagination');

  try {
    const res = await api('/admin/api/keys?page=' + page + '&pageSize=15');
    if (res.code !== 1) { container.innerHTML = '<p class="text-muted">加载失败</p>'; return; }

    const { total, page: cp, pageSize, list } = res.data;
    const totalPages = Math.ceil(total / pageSize);

    container.innerHTML = list.length === 0
      ? '<p class="text-muted">暂无密钥，点击"新建密钥"开始使用</p>'
      : \`<table>
          <thead><tr>
            <th>标签</th><th>密钥</th><th>状态</th><th>总请求</th><th>今日</th><th>最后使用</th><th>操作</th>
          </tr></thead>
          <tbody>
            \${list.map(k => \`
              <tr>
                <td>\${esc(k.label) || '<span class="text-muted">未命名</span>'}</td>
                <td class="mono">\${esc(k.key_prefix)}</td>
                <td><span class="badge \${k.enabled?'badge-on':'badge-off'}">\${k.enabled?'启用':'禁用'}</span></td>
                <td>\${formatNum(k.request_count)}</td>
                <td>\${formatNum(k.today_count)}</td>
                <td class="text-muted">\${k.last_used_at ? new Date(k.last_used_at).toLocaleString('zh-CN') : '从未使用'}</td>
                <td>
                  <button class="btn btn-sm btn-primary" onclick="toggleKey(\${k.id})" title="\${k.enabled?'禁用':'启用'}">\${k.enabled?'🚫':'✅'}</button>
                  <button class="btn btn-sm" style="border:1px solid var(--border);color:var(--muted)" onclick="showKeyTraffic(\${k.id},'\${esc(k.label)||'未命名'}')" title="流量详情">📊</button>
                  <button class="btn btn-sm btn-danger" onclick="deleteKey(\${k.id},'\${esc(k.label)||'未命名'}')" title="删除">✕</button>
                </td>
              </tr>
            \`).join('')}
          </tbody>
        </table>\`;

    // Pagination
    pagination.innerHTML = \`
      <button class="btn btn-sm" \${cp<=1?'disabled':''} onclick="loadKeysTable(1)">首页</button>
      <button class="btn btn-sm" \${cp<=1?'disabled':''} onclick="loadKeysTable(\${cp-1})">上一页</button>
      <span>\${cp} / \${totalPages || 1}</span>
      <button class="btn btn-sm" \${cp>=totalPages?'disabled':''} onclick="loadKeysTable(\${cp+1})">下一页</button>
      <button class="btn btn-sm" \${cp>=totalPages?'disabled':''} onclick="loadKeysTable(\${totalPages})">末页</button>
    \`;
  } catch (e) {
    container.innerHTML = '<p class="text-muted">加载失败: ' + esc(e.message) + '</p>';
  }
}

function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

// ========== 密钥操作 ==========
function showCreateKeyModal() {
  document.getElementById('key-modal').classList.remove('hidden');
  document.getElementById('modal-title').textContent = '新建 API 密钥';
  document.getElementById('modal-content').innerHTML = \`
    <div class="form-group">
      <label>密钥标签（可选）</label>
      <input type="text" id="new-key-label" placeholder="例如：默认、手机、测试...">
    </div>
    <button class="btn btn-primary" style="margin-top:8px" onclick="createKey()">生成密钥</button>
    <div id="create-key-result" class="mt-16"></div>
  \`;
}

async function createKey() {
  const label = document.getElementById('new-key-label').value.trim();
  const res = await api('/admin/api/keys', {
    method: 'POST',
    body: JSON.stringify({ label })
  });

  const resultDiv = document.getElementById('create-key-result');
  if (res.code !== 1) {
    resultDiv.innerHTML = '<p class="error-msg">' + esc(res.msg) + '</p>';
    return;
  }

  resultDiv.innerHTML = \`
    <p class="warning">⚠️ 密钥仅显示一次，请立即复制保存！</p>
    <div class="key-display">\${esc(res.data.key)}</div>
    <button class="btn btn-sm btn-primary" onclick="navigator.clipboard.writeText('\${res.data.key.replace(/"/g,'\\\\"')}');this.textContent='已复制!'">📋 复制密钥</button>
  \`;

  loadKeysTable(currentKeysPage);
}

async function toggleKey(id) {
  const res = await api('/admin/api/keys/' + id + '/toggle', { method: 'PUT' });
  if (res.code === 1) loadKeysTable(currentKeysPage);
  else alert(res.msg);
}

async function deleteKey(id, label) {
  if (!confirm('确定要删除密钥 "' + label + '" 吗？\\n\\n此操作不可撤销！')) return;
  const res = await api('/admin/api/keys/' + id, { method: 'DELETE' });
  if (res.code === 1) loadKeysTable(currentKeysPage);
  else alert(res.msg);
}

async function showKeyTraffic(id, label) {
  const res = await api('/admin/api/keys/' + id + '/traffic?days=7');

  document.getElementById('key-modal').classList.remove('hidden');
  document.getElementById('modal-title').textContent = '📊 ' + label + ' - 流量详情';

  if (res.code !== 1) {
    document.getElementById('modal-content').innerHTML = '<p class="text-muted">加载失败</p>';
    return;
  }

  const { total, hourly } = res.data;
  const maxVal = Math.max(1, ...hourly.map(h => h.request_count));

  let chartHTML = '<p>近7天总请求: <strong>' + formatNum(total) + '</strong></p>';
  if (hourly.length === 0) {
    chartHTML += '<div class="chart-empty">暂无流量数据</div>';
  } else {
    const bars = hourly.slice(-48).map(h => {
      const pct = Math.max(1, (h.request_count / maxVal) * 100);
      return '<div class="chart-bar" style="height:' + pct + '%" title="' + new Date(h.hour_ts*1000).toLocaleString('zh-CN') + ': ' + h.request_count + ' 次"></div>';
    }).join('');
    const labels = hourly.slice(-48).map(h => {
      const d = new Date(h.hour_ts*1000);
      return '<div class="chart-label">' + (d.getMonth()+1) + '/' + d.getDate() + ' ' + d.getHours() + 'h</div>';
    }).join('');

    chartHTML += '<div class="chart-container">' + bars + '</div>';
    chartHTML += '<div class="chart-labels">' + labels + '</div>';
  }

  document.getElementById('modal-content').innerHTML = chartHTML;
}

// ========== 流量图表 ==========
async function loadTrafficChart() {
  const container = document.getElementById('traffic-chart');

  try {
    const res = await api('/admin/api/traffic/trend?days=7');
    if (res.code !== 1) { container.innerHTML = '<div class="chart-empty">加载失败</div>'; return; }

    const data = res.data;
    if (data.length === 0) {
      container.innerHTML = '<div class="chart-empty">暂无流量数据，部署后可看到请求趋势</div>';
      return;
    }

    // 按天聚合
    const dayMap = {};
    data.forEach(d => {
      const day = new Date(d.hour_ts * 1000);
      const key = (day.getMonth()+1) + '/' + day.getDate();
      dayMap[key] = (dayMap[key] || 0) + d.request_count;
    });

    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      days.push((d.getMonth()+1) + '/' + d.getDate());
    }

    const maxVal = Math.max(1, ...days.map(d => dayMap[d] || 0));

    container.innerHTML = \`
      <div class="chart-container" style="height:150px">
        \${days.map(d => {
          const val = dayMap[d] || 0;
          const pct = Math.max(1, (val / maxVal) * 100);
          return '<div class="chart-bar" style="height:' + pct + '%" title="' + d + ': ' + formatNum(val) + ' 次"></div>';
        }).join('')}
      </div>
      <div class="chart-labels">\${days.map(d => '<div class="chart-label">' + d + '</div>').join('')}</div>
      <div style="text-align:center;margin-top:8px" class="text-muted">总计: \${formatNum(Object.values(dayMap).reduce((a,b)=>a+b,0))} 次</div>
    \`;
  } catch (e) {
    container.innerHTML = '<div class="chart-empty">加载失败</div>';
  }
}

// ========== 辅助 ==========
function closeModal() {
  document.getElementById('key-modal').classList.add('hidden');
}

function doLogout() {
  clearToken();
  renderApp();
}

// ========== 启动 ==========
renderApp();
</script>
</body>
</html>`;
}

export default app;
