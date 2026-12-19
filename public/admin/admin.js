/*
 * 法律博客|姚鑫淼个人博客 · 管理后台
 * 纯前端实现：浏览器直接调用 GitHub REST API 读写仓库，
 * 提交后由 GitHub Actions 重新构建并发布到 GitHub Pages。
 * 令牌只保存在浏览器本地（localStorage / sessionStorage），不会上传到任何第三方。
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'network-edge-admin-config';
  var DEFAULT_CONFIG = { owner: 'xystar7', name: 'my_blog', branch: 'main', token: '' };
  var POSTS_DIR = 'src/content/posts';
  var UPLOAD_DIR = 'public/uploads';
  var DATA_FILES = [
    { path: 'src/data/site.json', label: '站点配置 site.json' },
    { path: 'src/data/profile.json', label: '个人简介 profile.json' },
    { path: 'src/data/links.json', label: '友情链接 links.json' },
    { path: 'src/data/guestbook.json', label: '留言数据 guestbook.json' }
  ];
  var TEXT_FILE = /\.(astro|ts|tsx|js|mjs|cjs|jsx|json|md|mdx|css|scss|html|htm|yml|yaml|toml|txt|svg|xml|gitignore|lock|example)$/i;
  var IMAGE_FILE = /\.(png|jpe?g|gif|webp|svg|avif|bmp)$/i;
  var CODE_ROOTS = ['src/', 'public/', '.github/', 'astro.config.mjs', 'package.json', 'tsconfig.json', 'README.md', '.gitignore'];

  var ICONS = {
    computer:
      '<rect x="1.8" y="2.5" width="12.4" height="8.6" rx="1" fill="#dbe7fb" stroke="#1665e0"/><rect x="3.2" y="3.9" width="9.6" height="5.8" fill="#fff"/><path d="M5.8 13.6 H10.2 M8 11.1 V13.6" stroke="#1665e0" stroke-width="1.4"/>',
    doc: '<path d="M3 1.5 H9.5 L13 5 V14.5 H3 Z" fill="#fff" stroke="#1665e0"/><path d="M9.5 1.5 V5 H13" fill="#dbe7fb" stroke="#1665e0"/><path d="M5 7.6 H11 M5 9.9 H11 M5 12.2 H9" stroke="#7da2ce"/>',
    chat: '<path d="M2 3 H14 V10.4 H8.6 L5.6 13.4 V10.4 H2 Z" fill="#eaf1fc" stroke="#1665e0"/><path d="M4.6 5.9 H11.4 M4.6 8.2 H9.4" stroke="#7da2ce"/>',
    link: '<rect x="1.4" y="7.4" width="6.2" height="5" rx="2.5" fill="#eaf1fc" stroke="#1665e0" stroke-width="1.5"/><rect x="8.4" y="3.4" width="6.2" height="5" rx="2.5" fill="#eaf1fc" stroke="#2a72e8" stroke-width="1.5"/><path d="M6.6 9.4 L9.4 6.6" stroke="#0b3f9c" stroke-width="1.6" stroke-linecap="round"/>',
    image:
      '<rect x="1.5" y="2.5" width="13" height="11" fill="#fff" stroke="#1665e0"/><path d="M2 12.6 L5.5 8.6 L8 11 L10.5 8 L14 12.6 Z" fill="#dbe7fb" stroke="#1665e0"/><circle cx="11" cy="5.5" r="1.4" fill="#ffd24a" stroke="#b7791f"/>',
    save: '<path d="M2.5 2.5 H11.5 L13.5 4.5 V13.5 H2.5 Z" fill="#dbe7fb" stroke="#1665e0"/><rect x="4.8" y="2.5" width="5" height="3.4" fill="#fff" stroke="#1665e0"/><rect x="4.5" y="8.5" width="7" height="5" fill="#fff" stroke="#1665e0"/>',
    code: '<rect x="1.5" y="2.5" width="13" height="11" rx="1" fill="#0c1222" stroke="#1665e0"/><path d="M5.6 6 L3.2 8 L5.6 10 M10.4 6 L12.8 8 L10.4 10" fill="none" stroke="#8fc0ff" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>',
    key: '<circle cx="5.2" cy="8" r="3.2" fill="#eaf1fc" stroke="#1665e0" stroke-width="1.4"/><path d="M8.4 8 H14.8 M12 8 V10.6 M14.2 8 V10" stroke="#1665e0" stroke-width="1.6" stroke-linecap="round"/>',
    edit: '<path d="M2.5 13.5 L3.3 10.3 L10.8 2.8 L13.2 5.2 L5.7 12.7 Z" fill="#dbe7fb" stroke="#1665e0"/>',
    trash:
      '<path d="M3 4.5 H13 M6 4.5 V2.8 H10 V4.5 M4.2 4.5 L4.8 14 H11.2 L11.8 4.5" fill="#fff" stroke="#1665e0"/>',
    upload:
      '<path d="M8 11 V3.5 M4.8 6.3 L8 3 L11.2 6.3" fill="none" stroke="#1665e0" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M2.5 11.4 V13.8 H13.5 V11.4" fill="none" stroke="#1665e0" stroke-width="1.4"/>',
    plus: '<path d="M8 3 V13 M3 8 H13" stroke="#1665e0" stroke-width="2" stroke-linecap="round"/>',
    info: '<circle cx="8" cy="8" r="6.6" fill="#2a72e8" stroke="#0b3f9c"/><path d="M8 7 V11.6" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="4.8" r="1" fill="#fff"/>',
    warn: '<path d="M8 1.8 L14.8 13.8 H1.2 Z" fill="#ffd24a" stroke="#b7791f"/><path d="M8 6 V9.8" stroke="#5a3b00" stroke-width="1.5" stroke-linecap="round"/><circle cx="8" cy="11.8" r="0.9" fill="#5a3b00"/>',
    folder:
      '<path d="M1.5 3.5 H6.4 L7.9 5 H14.5 V13.5 H1.5 Z" fill="#ffd98a" stroke="#b7791f"/>',
    search:
      '<circle cx="6.8" cy="6.8" r="4.6" fill="#eaf1fc" stroke="#1665e0" stroke-width="1.4"/><path d="M10.2 10.2 L14.4 14.4" stroke="#1665e0" stroke-width="2" stroke-linecap="round"/>',
    globe:
      '<circle cx="8" cy="8" r="6.6" fill="#eaf1fc" stroke="#1665e0"/><path d="M1.6 8 H14.4 M8 1.6 C5.2 4 5.2 12 8 14.4 C10.8 12 10.8 4 8 1.6" fill="none" stroke="#1665e0"/>',
    back: '<circle cx="8" cy="8" r="6.6" fill="#dbe7fb" stroke="#1665e0"/><path d="M9.8 4.6 L5.6 8 L9.8 11.4" fill="none" stroke="#0b3f9c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    star: '<path d="M8 1.8 L9.9 6.2 L14.6 6.6 L11.1 9.7 L12.2 14.3 L8 11.9 L3.8 14.3 L4.9 9.7 L1.4 6.6 L6.1 6.2 Z" fill="#ffd24a" stroke="#b7791f"/>',
    user: '<circle cx="8" cy="5.2" r="3.2" fill="#eaf1fc" stroke="#1665e0"/><path d="M2.4 14.4 C2.4 10.6 5 9.2 8 9.2 C11 9.2 13.6 10.6 13.6 14.4 Z" fill="#dbe7fb" stroke="#1665e0"/>'
  };

  var TABS = [
    { id: 'dashboard', label: '仪表盘', icon: 'computer' },
    { id: 'posts', label: '文章', icon: 'doc' },
    { id: 'guestbook', label: '留言', icon: 'chat' },
    { id: 'links', label: '友链', icon: 'link' },
    { id: 'media', label: '媒体', icon: 'image' },
    { id: 'data', label: '站点数据', icon: 'save' },
    { id: 'code', label: '代码', icon: 'code' },
    { id: 'settings', label: '设置', icon: 'key' }
  ];

  var config = loadConfig();
  var connected = false;
  var currentUser = null;
  var activeTab = 'dashboard';
  var params = new URLSearchParams(location.search);

  var view = document.getElementById('view');
  var tabsEl = document.getElementById('tabs');
  var statusText = document.getElementById('status-text');
  var statusRepo = document.getElementById('status-repo');
  var clockEl = document.getElementById('tray-clock');

  var store = {
    postFile: params.get('file') || null,
    postSha: null,
    codePath: null,
    codeSha: null,
    dataPath: DATA_FILES[0].path,
    tree: null,
    basePath: '/',
    importImages: []
  };

  /* ------------------------------------------------------------------ */
  /* 基础工具                                                             */
  /* ------------------------------------------------------------------ */

  function icon(name) {
    return '<span class="ico"><svg viewBox="0 0 16 16" aria-hidden="true">' + (ICONS[name] || ICONS.doc) + '</svg></span>';
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function today() {
    var now = new Date();
    var m = String(now.getMonth() + 1).padStart(2, '0');
    var d = String(now.getDate()).padStart(2, '0');
    return now.getFullYear() + '-' + m + '-' + d;
  }

  function formatBytes(size) {
    if (!size && size !== 0) return '';
    if (size < 1024) return size + ' B';
    if (size < 1024 * 1024) return (size / 1024).toFixed(1) + ' KB';
    return (size / 1024 / 1024).toFixed(2) + ' MB';
  }

  function formatTime(iso) {
    if (!iso) return '';
    var date = new Date(iso);
    if (isNaN(date.getTime())) return iso;
    return (
      date.getFullYear() +
      '-' +
      String(date.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(date.getDate()).padStart(2, '0') +
      ' ' +
      String(date.getHours()).padStart(2, '0') +
      ':' +
      String(date.getMinutes()).padStart(2, '0')
    );
  }

  function setStatus(text) {
    if (statusText) statusText.textContent = text;
  }

  function flash(message, type) {
    if (!view) return;
    var box = document.createElement('div');
    box.className = 'notice flash ' + (type === 'error' ? 'error' : type === 'warn' ? 'warn' : '');
    box.innerHTML = icon(type === 'error' ? 'warn' : 'info') + '<div>' + esc(message) + '</div>';
    view.insertBefore(box, view.firstChild);
    setTimeout(function () {
      if (box.parentNode) box.parentNode.removeChild(box);
    }, 8000);
  }

  function loading(message) {
    return (
      '<div class="notice">' + icon('info') + '<div>' + esc(message || '正在读取仓库……') + '</div></div>'
    );
  }

  function loadConfig() {
    var saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    } catch (error) {
      saved = null;
    }
    if (!saved) {
      try {
        saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
      } catch (error) {
        saved = null;
      }
    }
    return Object.assign({}, DEFAULT_CONFIG, saved || {});
  }

  function saveConfig(sessionOnly) {
    var value = JSON.stringify(config);
    try {
      if (sessionOnly) {
        sessionStorage.setItem(STORAGE_KEY, value);
        localStorage.removeItem(STORAGE_KEY);
      } else {
        localStorage.setItem(STORAGE_KEY, value);
        sessionStorage.removeItem(STORAGE_KEY);
      }
    } catch (error) {
      /* 忽略隐私模式下的写入失败 */
    }
  }

  function clearConfig() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      sessionStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      /* ignore */
    }
    config = Object.assign({}, DEFAULT_CONFIG);
    connected = false;
    currentUser = null;
  }

  /* ------------------------------------------------------------------ */
  /* base64（UTF-8 安全）                                                 */
  /* ------------------------------------------------------------------ */

  function toBase64(text) {
    var bytes = new TextEncoder().encode(text);
    var binary = '';
    var chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function fromBase64(b64) {
    var binary = atob(String(b64).replace(/\s/g, ''));
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }

  function bytesToBase64(buffer) {
    var bytes = new Uint8Array(buffer);
    var binary = '';
    var chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  /* ------------------------------------------------------------------ */
  /* GitHub API                                                          */
  /* ------------------------------------------------------------------ */

  function repoPath() {
    return '/repos/' + encodeURIComponent(config.owner) + '/' + encodeURIComponent(config.name);
  }

  function encodePath(path) {
    return String(path)
      .split('/')
      .map(encodeURIComponent)
      .join('/');
  }

  async function gh(path, options) {
    options = options || {};
    var headers = Object.assign(
      {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28'
      },
      options.headers || {}
    );
    if (config.token) headers.Authorization = 'Bearer ' + config.token;

    var response = await fetch('https://api.github.com' + path, {
      method: options.method || 'GET',
      headers: headers,
      body: options.body
    });

    if (response.status === 404) return null;
    if (response.status === 204) return null;

    if (!response.ok) {
      var message = response.status + ' ' + response.statusText;
      try {
        var data = await response.json();
        if (data && data.message) message = data.message;
      } catch (error) {
        /* ignore */
      }
      throw new Error(message);
    }

    return response.json();
  }

  async function getFile(path) {
    var data = await gh(repoPath() + '/contents/' + encodePath(path) + '?ref=' + encodeURIComponent(config.branch));
    if (!data) return null;
    if (Array.isArray(data)) throw new Error('该路径是目录：' + path);

    var content = '';
    if (data.content && data.encoding === 'base64') {
      content = fromBase64(data.content);
    } else if (data.download_url) {
      var raw = await fetch(data.download_url);
      content = await raw.text();
    }

    return { path: data.path, sha: data.sha, size: data.size, content: content };
  }

  async function putFile(path, content, message, sha, alreadyBase64) {
    var body = {
      message: message || 'chore: 更新 ' + path,
      content: alreadyBase64 ? content : toBase64(content),
      branch: config.branch
    };
    if (sha) body.sha = sha;

    function send() {
      return gh(repoPath() + '/contents/' + encodePath(path), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
    }

    try {
      return await send();
    } catch (error) {
      // 缓存的 sha 过期（文件已被上一次提交或别处改动）：重新读取最新 sha 后再试一次
      if (sha && /does not match|409|conflict/i.test(error.message)) {
        var latest = await getFile(path);
        if (latest && latest.sha) {
          body.sha = latest.sha;
          return send();
        }
      }
      throw error;
    }
  }

  async function deleteFile(path, message, sha) {
    return gh(repoPath() + '/contents/' + encodePath(path), {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: message || 'chore: 删除 ' + path,
        sha: sha,
        branch: config.branch
      })
    });
  }

  async function listDir(path) {
    var data = await gh(repoPath() + '/contents/' + encodePath(path) + '?ref=' + encodeURIComponent(config.branch));
    return Array.isArray(data) ? data : [];
  }

  async function getTree() {
    if (store.tree) return store.tree;
    var data = await gh(repoPath() + '/git/trees/' + encodeURIComponent(config.branch) + '?recursive=1');
    var entries = (data && data.tree) || [];
    store.tree = entries.filter(function (entry) {
      if (entry.type !== 'blob') return false;
      if (/^(node_modules|dist|\.astro|\.git)\//.test(entry.path)) return false;
      var allowed = CODE_ROOTS.some(function (root) {
        return root.slice(-1) === '/' ? entry.path.indexOf(root) === 0 : entry.path === root;
      });
      if (!allowed) return false;
      return TEXT_FILE.test(entry.path) || /(^|\/)\.gitignore$/.test(entry.path);
    });
    return store.tree;
  }

  function rawUrl(path) {
    return (
      'https://raw.githubusercontent.com/' +
      encodeURIComponent(config.owner) +
      '/' +
      encodeURIComponent(config.name) +
      '/' +
      encodeURIComponent(config.branch) +
      '/' +
      encodePath(path)
    );
  }

  function sitePath(path) {
    var base = store.basePath && store.basePath !== '/' ? store.basePath.replace(/\/$/, '') : '';
    return base + (path.charAt(0) === '/' ? path : '/' + path);
  }

  /* ------------------------------------------------------------------ */
  /* Markdown 预览                                                       */
  /* ------------------------------------------------------------------ */

  function mdToHtml(markdown) {
    var text = esc(markdown || '');
    var blocks = [];

    text = text.replace(/```([\w-]*)\n([\s\S]*?)```/g, function (match, lang, code) {
      blocks.push('<pre><code>' + code.replace(/\n$/, '') + '</code></pre>');
      return '\u0000' + (blocks.length - 1) + '\u0000';
    });

    function inline(value) {
      return value
        .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" />')
        .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>')
        .replace(/`([^`]+)`/g, '<code>$1</code>');
    }

    var lines = text.split(/\r?\n/);
    var out = [];
    var listType = null;

    function closeList() {
      if (listType) {
        out.push('</' + listType + '>');
        listType = null;
      }
    }

    lines.forEach(function (line) {
      var trimmed = line.trim();

      if (/^\u0000\d+\u0000$/.test(trimmed)) {
        closeList();
        out.push(blocks[Number(trimmed.replace(/\u0000/g, ''))]);
        return;
      }

      var heading = /^(#{1,6})\s+(.*)$/.exec(line);
      if (heading) {
        closeList();
        var level = heading[1].length;
        out.push('<h' + level + '>' + inline(heading[2]) + '</h' + level + '>');
        return;
      }

      if (/^&gt;\s?/.test(line)) {
        closeList();
        out.push('<blockquote>' + inline(line.replace(/^&gt;\s?/, '')) + '</blockquote>');
        return;
      }

      if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
        closeList();
        out.push('<hr />');
        return;
      }

      var ul = /^\s*[-*+]\s+(.*)$/.exec(line);
      if (ul) {
        if (listType !== 'ul') {
          closeList();
          out.push('<ul>');
          listType = 'ul';
        }
        out.push('<li>' + inline(ul[1]) + '</li>');
        return;
      }

      var ol = /^\s*\d+\.\s+(.*)$/.exec(line);
      if (ol) {
        if (listType !== 'ol') {
          closeList();
          out.push('<ol>');
          listType = 'ol';
        }
        out.push('<li>' + inline(ol[1]) + '</li>');
        return;
      }

      if (!trimmed) {
        closeList();
        return;
      }

      closeList();
      out.push('<p>' + inline(line) + '</p>');
    });

    closeList();
    return out.join('\n');
  }

  /* ------------------------------------------------------------------ */
  /* 文章 frontmatter                                                    */
  /* ------------------------------------------------------------------ */

  function parsePostFile(text) {
    var meta = {
      title: '',
      description: '',
      pubDate: today(),
      updatedDate: '',
      category: '随笔',
      tags: [],
      draft: false
    };
    var body = text || '';
    var match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text || '');

    if (match) {
      body = text.slice(match[0].length);
      match[1].split(/\r?\n/).forEach(function (line) {
        var pair = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
        if (!pair) return;
        var key = pair[1];
        var raw = pair[2].trim();
        if (raw === '') return;

        if (/^\[.*\]$/.test(raw)) {
          try {
            meta[key] = JSON.parse(raw.replace(/'/g, '"'));
          } catch (error) {
            meta[key] = raw
              .slice(1, -1)
              .split(',')
              .map(function (item) {
                return item.trim().replace(/^["']|["']$/g, '');
              })
              .filter(Boolean);
          }
          return;
        }

        if (raw === 'true' || raw === 'false') {
          meta[key] = raw === 'true';
          return;
        }

        try {
          meta[key] = JSON.parse(raw);
        } catch (error) {
          meta[key] = raw.replace(/^["']|["']$/g, '');
        }
      });
    }

    if (!Array.isArray(meta.tags)) {
      meta.tags = meta.tags ? String(meta.tags).split(/[,，\s]+/).filter(Boolean) : [];
    }

    return { meta: meta, body: body.replace(/^\n+/, '') };
  }

  function buildPostFile(meta, body) {
    var lines = ['---'];
    lines.push('title: ' + JSON.stringify(meta.title || '未命名文章'));
    lines.push('description: ' + JSON.stringify(meta.description || ''));
    lines.push('pubDate: ' + (meta.pubDate || today()));
    if (meta.updatedDate) lines.push('updatedDate: ' + meta.updatedDate);
    lines.push('category: ' + JSON.stringify(meta.category || '随笔'));
    lines.push('tags: ' + JSON.stringify(meta.tags || []));
    lines.push('draft: ' + (meta.draft ? 'true' : 'false'));
    lines.push('---');
    lines.push('');
    lines.push(body || '');
    return lines.join('\n');
  }

  function slugify(title) {
    var slug = String(title || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (slug) return slug.slice(0, 60);
    var now = new Date();
    return (
      'post-' +
      now.getFullYear() +
      String(now.getMonth() + 1).padStart(2, '0') +
      String(now.getDate()).padStart(2, '0') +
      '-' +
      String(now.getHours()).padStart(2, '0') +
      String(now.getMinutes()).padStart(2, '0')
    );
  }

  /* ------------------------------------------------------------------ */
  /* 渲染框架                                                            */
  /* ------------------------------------------------------------------ */

  function renderTabs() {
    if (!tabsEl) return;
    if (!connected) {
      tabsEl.innerHTML = '';
      return;
    }
    tabsEl.innerHTML = TABS.map(function (tab) {
      return (
        '<button class="admin-tab' +
        (tab.id === activeTab ? ' active' : '') +
        '" type="button" role="tab" data-act="tab" data-tab="' +
        tab.id +
        '">' +
        icon(tab.icon) +
        '<span>' +
        esc(tab.label) +
        '</span></button>'
      );
    }).join('');
  }

  function render() {
    renderTabs();
    if (!connected) {
      renderLogin();
      return;
    }
    var renderers = {
      dashboard: renderDashboard,
      posts: renderPosts,
      guestbook: renderGuestbook,
      links: renderLinks,
      media: renderMedia,
      data: renderData,
      code: renderCode,
      settings: renderSettings
    };
    var fn = renderers[activeTab] || renderDashboard;
    Promise.resolve()
      .then(fn)
      .catch(function (error) {
        view.innerHTML =
          '<div class="notice error">' + icon('warn') + '<div>出错了：' + esc(error.message) + '</div></div>';
        setStatus('出错：' + error.message);
      });
  }

  /* ------------------------------------------------------------------ */
  /* 登录 / 连接                                                          */
  /* ------------------------------------------------------------------ */

  function renderLogin() {
    setStatus('未连接');
    if (statusRepo) statusRepo.textContent = '';
    view.innerHTML =
      '<div class="login-card">' +
      '<div class="hero"><h1>连接你的博客仓库</h1><p>管理后台是纯前端页面，所有读写都通过 GitHub API 完成，不经过任何第三方服务器。</p></div>' +
      '<form id="connect-form">' +
      '<fieldset class="groupbox"><legend>仓库信息</legend>' +
      '<div class="xp-field"><label for="cfg-owner">仓库所有者（用户名或组织）</label>' +
      '<input class="xp-input" id="cfg-owner" name="owner" value="' + esc(config.owner) + '" required /></div>' +
      '<div class="xp-field"><label for="cfg-name">仓库名</label>' +
      '<input class="xp-input" id="cfg-name" name="name" value="' + esc(config.name) + '" required /></div>' +
      '<div class="xp-field"><label for="cfg-branch">分支</label>' +
      '<input class="xp-input" id="cfg-branch" name="branch" value="' + esc(config.branch) + '" required /></div>' +
      '</fieldset>' +
      '<fieldset class="groupbox"><legend>访问令牌</legend>' +
      '<div class="xp-field"><label for="cfg-token">GitHub 访问令牌（PAT）</label>' +
      '<input class="xp-input" id="cfg-token" name="token" type="password" value="' + esc(config.token) + '" required />' +
      '<p class="xp-hint">推荐使用细粒度令牌：只授权这一个仓库，权限勾选 Contents（读写）、Actions（只读）、Issues（读写）。</p></div>' +
      '<label class="row"><input type="checkbox" name="session" /> <span>仅本次会话保存令牌（关闭标签页即失效）</span></label>' +
      '</fieldset>' +
      '<div class="row"><button class="xp-btn primary" type="submit">' + icon('key') + '<span>连接仓库</span></button></div>' +
      '</form>' +
      '<div class="notice warn">' + icon('warn') +
      '<div>令牌只保存在你的浏览器本地存储里，不会上传到任何服务器。请不要在公共电脑上勾选长期保存。</div></div>' +
      '</div>';
  }

  async function connect(sessionOnly) {
    setStatus('正在连接 GitHub……');
    var user = await gh('/user');
    var repo = await gh(repoPath());
    currentUser = user;
    connected = true;
    saveConfig(sessionOnly);
    if (statusRepo) statusRepo.textContent = config.owner + '/' + config.name + ' @ ' + config.branch;
    setStatus('已连接：' + (user && user.login ? user.login : ''));
    store.tree = null;

    try {
      var siteFile = await getFile('src/data/site.json');
      if (siteFile) {
        var siteData = JSON.parse(siteFile.content);
        if (siteData && typeof siteData.basePath === 'string') store.basePath = siteData.basePath;
      }
    } catch (error) {
      /* 读取失败不影响使用 */
    }

    // 支持站内链接 ?tab=data&file=profile 直接打开对应的数据文件
    var wantedDataFile = params.get('file');
    if (wantedDataFile) {
      var shortDataName = wantedDataFile.replace(/^src\/data\//, '').replace(/\.json$/i, '');
      DATA_FILES.forEach(function (item) {
        if (item.path === wantedDataFile || item.path === 'src/data/' + shortDataName + '.json') {
          store.dataPath = item.path;
        }
      });
    }

    var wanted = params.get('tab');
    if (wanted && TABS.some(function (tab) { return tab.id === wanted; })) activeTab = wanted;
    render();
    return repo;
  }

  /* ------------------------------------------------------------------ */
  /* 仪表盘                                                              */
  /* ------------------------------------------------------------------ */

  async function renderDashboard() {
    view.innerHTML = loading();
    setStatus('正在读取仓库状态……');

    var results = await Promise.all([
      gh(repoPath()).catch(function () { return null; }),
      gh(repoPath() + '/commits?sha=' + encodeURIComponent(config.branch) + '&per_page=6').catch(function () { return []; }),
      gh(repoPath() + '/actions/runs?per_page=5').catch(function () { return null; }),
      listDir(POSTS_DIR).catch(function () { return []; }),
      getFile('src/data/guestbook.json').catch(function () { return null; }),
      gh(repoPath() + '/issues?state=open&per_page=30').catch(function () { return []; })
    ]);

    var repo = results[0];
    var commits = results[1] || [];
    var runs = results[2] && results[2].workflow_runs ? results[2].workflow_runs : [];
    var posts = results[3] || [];
    var guestbookFile = results[4];
    var issues = (results[5] || []).filter(function (issue) {
      return !issue.pull_request;
    });

    var messageCount = 0;
    if (guestbookFile) {
      try {
        messageCount = (JSON.parse(guestbookFile.content).messages || []).length;
      } catch (error) {
        messageCount = 0;
      }
    }

    var html = '';

    html +=
      '<div class="row between">' +
      '<div><h1 class="section-title" style="margin:0;border:0;">仪表盘</h1>' +
      '<div class="muted">所有修改都会直接提交到仓库，GitHub Actions 会自动重新部署。</div></div>' +
      '<div class="row">' +
      '<button class="xp-btn" type="button" data-act="tab" data-tab="posts">' + icon('plus') + '<span>写文章</span></button>' +
      '<button class="xp-btn" type="button" data-act="tab" data-tab="code">' + icon('code') + '<span>改代码</span></button>' +
      '<button class="xp-btn" type="button" data-act="refresh">' + icon('search') + '<span>刷新</span></button>' +
      '</div></div>';

    html +=
      '<div class="form-grid">' +
      '<div class="panel-box"><header>仓库</header><div class="body"><dl class="kv">' +
      '<dt>仓库</dt><dd>' + esc(config.owner + '/' + config.name) + '</dd>' +
      '<dt>分支</dt><dd>' + esc(config.branch) + '</dd>' +
      '<dt>可见性</dt><dd>' + esc(repo ? repo.visibility || (repo.private ? 'private' : 'public') : '—') + '</dd>' +
      '<dt>文章</dt><dd>' + posts.length + ' 篇</dd>' +
      '<dt>留言</dt><dd>' + messageCount + ' 条</dd>' +
      '<dt>待处理 Issue</dt><dd>' + issues.length + ' 个</dd>' +
      '</dl></div></div>';

    html += '<div class="panel-box"><header>最近部署</header><div class="body">';
    if (runs.length === 0) {
      html += '<div class="muted">没有部署记录，或令牌没有 Actions 读取权限。</div>';
    } else {
      html += '<table class="table"><thead><tr><th>工作流</th><th>状态</th><th>时间</th></tr></thead><tbody>';
      runs.forEach(function (run) {
        var conclusion = run.conclusion || run.status;
        var cls = conclusion === 'success' ? 'ok' : conclusion === 'failure' ? 'fail' : 'run';
        html +=
          '<tr><td><a href="' + esc(run.html_url) + '" target="_blank" rel="noopener">' + esc(run.name || run.path) + '</a></td>' +
          '<td><span class="badge ' + cls + '">' + esc(conclusion) + '</span></td>' +
          '<td>' + esc(formatTime(run.created_at)) + '</td></tr>';
      });
      html += '</tbody></table>';
    }
    html += '</div></div></div>';

    html += '<div class="panel-box"><header>最近提交</header><div class="body">';
    if (commits.length === 0) {
      html += '<div class="muted">读取不到提交记录。</div>';
    } else {
      html += '<table class="table"><thead><tr><th>说明</th><th>作者</th><th>时间</th></tr></thead><tbody>';
      commits.forEach(function (commit) {
        var message = (commit.commit && commit.commit.message) || '';
        html +=
          '<tr><td><a href="' + esc(commit.html_url) + '" target="_blank" rel="noopener">' +
          esc(message.split('\n')[0]) +
          '</a></td><td>' +
          esc((commit.commit && commit.commit.author && commit.commit.author.name) || '') +
          '</td><td>' +
          esc(formatTime(commit.commit && commit.commit.author && commit.commit.author.date)) +
          '</td></tr>';
      });
      html += '</tbody></table>';
    }
    html += '</div></div>';

    view.innerHTML = html;
    setStatus('仪表盘已更新 · ' + formatTime(new Date().toISOString()));
  }

  /* ------------------------------------------------------------------ */
  /* 文章                                                                */
  /* ------------------------------------------------------------------ */

  async function renderPosts() {
    view.innerHTML = loading('正在读取文章列表……');
    setStatus('正在读取文章……');

    var files = (await listDir(POSTS_DIR)).filter(function (entry) {
      return entry.type === 'file' && /\.mdx?$/.test(entry.name);
    });

    files.sort(function (a, b) {
      return a.name < b.name ? 1 : -1;
    });

    var html =
      '<div class="row between">' +
      '<div><h1 class="section-title" style="margin:0;border:0;">文章管理</h1>' +
      '<div class="muted">文章保存在 <span class="mono">' + POSTS_DIR + '</span>，保存后自动提交并触发部署。</div></div>' +
      '<button class="xp-btn primary" type="button" data-act="post-new">' + icon('plus') + '<span>新建文章</span></button>' +
      '</div>';

    if (files.length === 0) {
      html += '<div class="empty-tip">还没有文章，点击右上角「新建文章」开始写第一篇。</div>';
    } else {
      html +=
        '<table class="table"><thead><tr><th>文件名</th><th>大小</th><th>操作</th></tr></thead><tbody>';
      files.forEach(function (file) {
        html +=
          '<tr><td class="mono">' + esc(file.name) + '</td>' +
          '<td>' + esc(formatBytes(file.size)) + '</td>' +
          '<td><div class="row">' +
          '<button class="xp-btn small" type="button" data-act="post-edit" data-file="' + esc(file.name) + '">编辑</button>' +
          '<button class="xp-btn small danger" type="button" data-act="post-delete" data-file="' + esc(file.name) + '" data-sha="' + esc(file.sha) + '">删除</button>' +
          '</div></td></tr>';
      });
      html += '</tbody></table>';
    }

    view.innerHTML = html;
    setStatus('共 ' + files.length + ' 篇文章');

    // 站内「在后台编辑本文」链接会带上 ?file=xxx.md，直接打开编辑器
    if (store.postFile) {
      var pending = store.postFile;
      store.postFile = null;
      var exists = files.some(function (entry) {
        return entry.name === pending;
      });
      if (exists) {
        await renderPostEditor(pending, false);
      }
    }
  }

  async function renderPostEditor(fileName, isNew) {
    view.innerHTML = loading('正在打开文章……');
    store.importImages = [];

    var meta = {
      title: '',
      description: '',
      pubDate: today(),
      updatedDate: '',
      category: '随笔',
      tags: [],
      draft: false
    };
    var body = '';
    var sha = null;
    var name = fileName || '';

    if (!isNew && fileName) {
      var file = await getFile(POSTS_DIR + '/' + fileName);
      if (!file) throw new Error('找不到文件：' + fileName);
      var parsed = parsePostFile(file.content);
      meta = Object.assign(meta, parsed.meta);
      body = parsed.body;
      sha = file.sha;
      name = fileName;
    }

    store.postFile = name;
    store.postSha = sha;

    var html =
      '<div class="row between">' +
      '<div><h1 class="section-title" style="margin:0;border:0;">' + (isNew ? '新建文章' : '编辑文章') + '</h1>' +
      '<div class="muted">保存会重写 frontmatter 为标准格式。</div></div>' +
      '<div class="row">' +
      '<button class="xp-btn" type="button" data-act="tab" data-tab="posts">' + icon('back') + '<span>返回列表</span></button>' +
      '<button class="xp-btn" type="button" data-act="post-import">' + icon('upload') + '<span>导入文件</span></button>' +
      '<button class="xp-btn" type="button" data-act="post-preview">' + icon('search') + '<span>预览</span></button>' +
      '<button class="xp-btn primary" type="button" data-act="post-save">' + icon('save') + '<span>保存并提交</span></button>' +
      '</div></div>';

    html +=
      '<input type="file" id="post-import-input" accept=".docx,.doc,.txt,.text,.md,.markdown,.html,.htm" hidden />' +
      '<div class="notice" id="post-import-status" hidden></div>' +
      '<div class="muted" style="margin:-2px 0 12px;">支持导入 .docx、.txt、.md、.html（最大 20 MB），会填充下面的表单但不直接发布；旧版 .doc 请先另存为 .docx。</div>';

    html +=
      '<div class="form-grid">' +
      '<div class="xp-field"><label for="post-title">标题 *</label>' +
      '<input class="xp-input" id="post-title" value="' + esc(meta.title) + '" /></div>' +
      '<div class="xp-field"><label for="post-file">文件名 *（.md）</label>' +
      '<input class="xp-input mono" id="post-file" value="' + esc(name) + '" placeholder="留空则按标题生成" /></div>' +
      '<div class="xp-field"><label for="post-date">发布日期</label>' +
      '<input class="xp-input" id="post-date" type="date" value="' + esc(String(meta.pubDate).slice(0, 10)) + '" /></div>' +
      '<div class="xp-field"><label for="post-updated">更新日期（可选）</label>' +
      '<input class="xp-input" id="post-updated" type="date" value="' + esc(meta.updatedDate ? String(meta.updatedDate).slice(0, 10) : '') + '" /></div>' +
      '<div class="xp-field"><label for="post-category">分类</label>' +
      '<input class="xp-input" id="post-category" value="' + esc(meta.category) + '" /></div>' +
      '<div class="xp-field"><label for="post-tags">标签（逗号分隔）</label>' +
      '<input class="xp-input" id="post-tags" value="' + esc((meta.tags || []).join(', ')) + '" /></div>' +
      '</div>';

    html +=
      '<div class="xp-field"><label for="post-desc">摘要</label>' +
      '<input class="xp-input" id="post-desc" value="' + esc(meta.description) + '" /></div>';

    html +=
      '<label class="row" style="margin-bottom:10px;"><input type="checkbox" id="post-draft" ' +
      (meta.draft ? 'checked' : '') + ' /> <span>草稿（构建时隐藏，仅开发环境可见）</span></label>';

    html +=
      '<div class="xp-field"><label for="post-body">正文（Markdown）</label>' +
      '<textarea class="editor" id="post-body">' + esc(body) + '</textarea></div>';

    html += '<div class="preview" id="post-preview-box" hidden></div>';

    view.innerHTML = html;
    setStatus(isNew ? '新建文章' : '正在编辑：' + name);
  }

  function readPostForm() {
    var meta = {
      title: document.getElementById('post-title').value.trim(),
      description: document.getElementById('post-desc').value.trim(),
      pubDate: document.getElementById('post-date').value || today(),
      updatedDate: document.getElementById('post-updated').value || '',
      category: document.getElementById('post-category').value.trim() || '随笔',
      tags: document
        .getElementById('post-tags')
        .value.split(/[,，]/)
        .map(function (item) {
          return item.trim();
        })
        .filter(Boolean),
      draft: document.getElementById('post-draft').checked
    };
    var body = document.getElementById('post-body').value;
    return { meta: meta, body: body };
  }

  async function savePost() {
    var form = readPostForm();
    if (!form.meta.title) {
      flash('标题不能为空。', 'error');
      return;
    }

    var fileName = document.getElementById('post-file').value.trim();
    if (!fileName) fileName = slugify(form.meta.title);
    if (!/\.mdx?$/.test(fileName)) fileName += '.md';

    var path = POSTS_DIR + '/' + fileName;
    var isSameFile = store.postFile === fileName;
    var sha = isSameFile ? store.postSha : null;

    if (!sha) {
      var existing = await getFile(path);
      if (existing) sha = existing.sha;
    }

    var message = (isSameFile ? 'docs: 更新文章 ' : 'docs: 新增文章 ') + fileName;
    setStatus('正在提交……');
    var body = form.body;
    if (store.importImages && store.importImages.length) {
      body = await uploadImportedImages(body);
      setStatus('正在提交……');
    }
    await putFile(path, buildPostFile(form.meta, body), message, sha);
    if (store.postFile && !isSameFile) {
      flash('已另存为新文件，原文件 ' + store.postFile + ' 仍然保留，不需要的话请在列表里删除。', 'warn');
    }
    flash('已提交：' + path + '。GitHub Actions 会在几分钟内完成部署。');
    store.postFile = fileName;
    await renderPostEditor(fileName, false);
  }

  function postImportNotice(message, warnings, tone) {
    var box = document.getElementById('post-import-status');
    if (!box) return;
    box.hidden = false;
    box.className = 'notice' + (tone === 'error' ? ' error' : warnings && warnings.length ? ' warn' : '');
    box.innerHTML = '<div>' + [message].concat(warnings || []).map(esc).join('<br>') + '</div>';
  }

  async function uploadImportedImages(body) {
    var images = store.importImages.slice();
    for (var i = 0; i < images.length; i++) {
      var image = images[i];
      var suffix = Date.now().toString(36) + '-' + i + '-' + Math.random().toString(36).slice(2, 9);
      var name = 'post-' + suffix + '.' + image.extension;
      var path = UPLOAD_DIR + '/' + name;
      setStatus('正在上传文章图片 ' + (i + 1) + '/' + images.length + '……');
      try {
        var existing = await getFile(path);
        await putFile(path, image.base64, 'chore: 上传文章图片 ' + name, existing ? existing.sha : null, true);
      } catch (error) {
        throw new Error('图片 ' + (i + 1) + '/' + images.length + ' 上传失败：' + error.message);
      }
      body = window.PostImport.replaceImageTokens(body, [image], sitePath('/uploads/' + name));
      store.importImages = store.importImages.filter(function (item) {
        return item.token !== image.token;
      });
      var bodyInput = document.getElementById('post-body');
      if (bodyInput) bodyInput.value = body;
    }
    return body;
  }

  async function importPostFile(file) {
    if (!window.PostImport) {
      postImportNotice('导入组件未加载，请刷新后台页面后重试。', [], 'error');
      return;
    }
    var currentTitle = document.getElementById('post-title');
    var currentBody = document.getElementById('post-body');
    var hasContent = (currentTitle && currentTitle.value.trim()) || (currentBody && currentBody.value.trim());
    if (hasContent && !window.confirm('导入会覆盖当前编辑区中的标题、正文和其他字段，是否继续？')) return;

    postImportNotice('正在读取并转换 ' + file.name + '……', []);
    setStatus('正在导入 ' + file.name + '……');
    try {
      var result = await window.PostImport.importFile(file);
      document.getElementById('post-title').value = result.title;
      document.getElementById('post-desc').value = result.meta.description || '';
      document.getElementById('post-date').value = result.meta.pubDate || today();
      document.getElementById('post-updated').value = result.meta.updatedDate || '';
      document.getElementById('post-category').value = result.meta.category || '随笔';
      document.getElementById('post-tags').value = (result.meta.tags || []).join(', ');
      document.getElementById('post-draft').checked = !!result.meta.draft;
      document.getElementById('post-body').value = result.body;
      store.importImages = result.images || [];
      var preview = document.getElementById('post-preview-box');
      if (preview) {
        preview.hidden = true;
        preview.innerHTML = '';
      }
      var message = '已从 ' + file.name + ' 导入并填充表单。请检查内容后点击“保存并提交”。';
      if (store.importImages.length) {
        message += ' 保存时会先上传 ' + store.importImages.length + ' 张图片到 public/uploads。';
      }
      postImportNotice(message, result.warnings || []);
      flash('已导入：' + file.name);
      setStatus('已导入 ' + file.name);
    } catch (error) {
      postImportNotice('导入失败：' + error.message, [], 'error');
      flash('导入失败：' + error.message, 'error');
      setStatus('导入失败：' + error.message);
    }
  }

  /* ------------------------------------------------------------------ */
  /* 留言                                                                */
  /* ------------------------------------------------------------------ */

  async function renderGuestbook() {
    view.innerHTML = loading('正在读取留言……');

    var file = await getFile('src/data/guestbook.json');
    store.guestbookSha = file ? file.sha : null;
    store.guestbookData = file ? JSON.parse(file.content) : { intro: '', messages: [] };
    if (!Array.isArray(store.guestbookData.messages)) store.guestbookData.messages = [];
    paintGuestbook();
  }

  function paintGuestbook() {
    var data = store.guestbookData;
    var messages = data.messages || [];

    var html =
      '<div class="row between">' +
      '<div><h1 class="section-title" style="margin:0;border:0;">留言管理</h1>' +
      '<div class="muted">留言保存在 <span class="mono">src/data/guestbook.json</span>，可新增、回复或删除。</div></div>' +
      '<div class="row">' +
      '<button class="xp-btn" type="button" data-act="gb-import">' + icon('upload') + '<span>从 Issue 导入</span></button>' +
      '<button class="xp-btn primary" type="button" data-act="gb-save">' + icon('save') + '<span>保存并提交</span></button>' +
      '</div></div>';

    html +=
      '<div class="xp-field"><label for="gb-intro">留言板说明</label>' +
      '<input class="xp-input" id="gb-intro" value="' + esc(data.intro || '') + '" /></div>';

    html += '<div class="panel-box"><header>新增一条留言</header><div class="body"><div class="form-grid">';
    html += '<div class="xp-field"><label for="gb-new-name">昵称</label><input class="xp-input" id="gb-new-name" /></div>';
    html += '<div class="xp-field"><label for="gb-new-site">网站</label><input class="xp-input" id="gb-new-site" placeholder="https://" /></div>';
    html += '<div class="xp-field"><label for="gb-new-date">日期</label><input class="xp-input" id="gb-new-date" type="date" value="' + today() + '" /></div>';
    html += '<div class="xp-field"><label for="gb-new-reply">站长回复</label><input class="xp-input" id="gb-new-reply" /></div>';
    html += '</div><div class="xp-field"><label for="gb-new-content">内容</label><textarea class="xp-textarea" id="gb-new-content"></textarea></div>';
    html += '<button class="xp-btn" type="button" data-act="gb-add">' + icon('plus') + '<span>添加到列表</span></button>';
    html += '</div></div>';

    html += '<div class="panel-box"><header>已有留言（' + messages.length + '）</header><div class="body">';
    if (messages.length === 0) {
      html += '<div class="muted">还没有留言。</div>';
    } else {
      html += '<table class="table"><thead><tr><th style="width:140px;">昵称 / 网站</th><th>内容</th><th style="width:200px;">回复</th><th style="width:70px;">操作</th></tr></thead><tbody>';
      messages.forEach(function (item, index) {
        html +=
          '<tr>' +
          '<td><input class="xp-input" data-gb-field="name" data-index="' + index + '" value="' + esc(item.name) + '" />' +
          '<input class="xp-input" style="margin-top:4px;" data-gb-field="website" data-index="' + index + '" value="' + esc(item.website || '') + '" placeholder="网站" />' +
          '<input class="xp-input" style="margin-top:4px;" data-gb-field="date" data-index="' + index + '" value="' + esc(item.date || '') + '" placeholder="日期" /></td>' +
          '<td><textarea class="xp-textarea" data-gb-field="content" data-index="' + index + '">' + esc(item.content) + '</textarea></td>' +
          '<td><textarea class="xp-textarea" data-gb-field="reply" data-index="' + index + '">' + esc(item.reply || '') + '</textarea></td>' +
          '<td><button class="xp-btn small danger" type="button" data-act="gb-remove" data-index="' + index + '">删除</button></td>' +
          '</tr>';
      });
      html += '</tbody></table>';
    }
    html += '</div></div>';

    view.innerHTML = html;
    setStatus('留言 ' + messages.length + ' 条');
  }

  function collectGuestbook() {
    var data = store.guestbookData || { intro: '', messages: [] };
    data.intro = document.getElementById('gb-intro').value.trim();
    var messages = data.messages || [];

    document.querySelectorAll('[data-gb-field]').forEach(function (input) {
      var index = Number(input.getAttribute('data-index'));
      var field = input.getAttribute('data-gb-field');
      if (!messages[index]) return;
      messages[index][field] = input.value;
    });

    data.messages = messages;
    return data;
  }

  async function saveGuestbook(data, message) {
    setStatus('正在提交留言数据……');
    var result = await putFile(
      'src/data/guestbook.json',
      JSON.stringify(data, null, 2) + '\n',
      message || 'content: 更新留言板',
      store.guestbookSha
    );
    if (result && result.content && result.content.sha) store.guestbookSha = result.content.sha;
    flash('留言数据已提交。');
  }

  async function importIssues() {
    view.innerHTML = loading('正在读取 Issue……');
    var label = 'guestbook';
    try {
      var siteFile = await getFile('src/data/site.json');
      if (siteFile) {
        var siteData = JSON.parse(siteFile.content);
        if (siteData.guestbook && siteData.guestbook.issueLabel) label = siteData.guestbook.issueLabel;
      }
    } catch (error) {
      /* ignore */
    }

    var issues = (await gh(repoPath() + '/issues?state=open&labels=' + encodeURIComponent(label) + '&per_page=30')) || [];
    issues = issues.filter(function (issue) {
      return !issue.pull_request;
    });

    var html =
      '<div class="row between">' +
      '<div><h1 class="section-title" style="margin:0;border:0;">从 Issue 导入留言</h1>' +
      '<div class="muted">标签：<span class="badge">' + esc(label) + '</span>，共 ' + issues.length + ' 个待导入。</div></div>' +
      '<div class="row">' +
      '<button class="xp-btn" type="button" data-act="tab" data-tab="guestbook">' + icon('back') + '<span>返回</span></button>' +
      '<button class="xp-btn primary" type="button" data-act="gb-import-confirm">' + icon('upload') + '<span>导入选中项</span></button>' +
      '</div></div>';

    if (issues.length === 0) {
      html += '<div class="empty-tip">没有带该标签的开放 Issue。请确认访客提交的 Issue 带有「' + esc(label) + '」标签。</div>';
    } else {
      html += '<table class="table"><thead><tr><th style="width:36px;">选择</th><th>Issue</th><th style="width:150px;">提交人</th><th style="width:150px;">时间</th></tr></thead><tbody>';
      issues.forEach(function (issue) {
        html +=
          '<tr><td><input type="checkbox" class="gb-issue-check" value="' + issue.number + '" checked /></td>' +
          '<td><a href="' + esc(issue.html_url) + '" target="_blank" rel="noopener">' + esc(issue.title) + '</a>' +
          '<div class="muted" style="white-space:pre-wrap;">' + esc((issue.body || '').slice(0, 300)) + '</div></td>' +
          '<td>' + esc(issue.user && issue.user.login) + '</td>' +
          '<td>' + esc(formatTime(issue.created_at)) + '</td></tr>';
      });
      html += '</tbody></table>';
      html += '<label class="row" style="margin-top:10px;"><input type="checkbox" id="gb-close-issues" checked /> <span>导入后关闭这些 Issue</span></label>';
    }

    store.pendingIssues = issues;
    view.innerHTML = html;
    setStatus('待导入 ' + issues.length + ' 条');
  }

  function parseIssueBody(issue) {
    var body = issue.body || '';
    var name = (issue.user && issue.user.login) || '匿名';
    var website = '';
    var lines = body.split(/\r?\n/);
    var contentStart = 0;

    lines.forEach(function (line, index) {
      var nameMatch = /^昵称[:：]\s*(.*)$/.exec(line);
      var siteMatch = /^网站[:：]\s*(.*)$/.exec(line);
      if (nameMatch) {
        if (nameMatch[1].trim()) name = nameMatch[1].trim();
        contentStart = index + 1;
      } else if (siteMatch) {
        var value = siteMatch[1].trim();
        if (value && value.indexOf('未填写') === -1) website = value;
        contentStart = index + 1;
      }
    });

    var content = lines.slice(contentStart).join('\n').trim();
    if (!content) content = body.trim();

    return {
      id: 'm-' + issue.number,
      name: name,
      website: website,
      content: content,
      date: (issue.created_at || '').slice(0, 10) || today(),
      reply: ''
    };
  }

  /* ------------------------------------------------------------------ */
  /* 友链                                                                */
  /* ------------------------------------------------------------------ */

  async function renderLinks() {
    view.innerHTML = loading('正在读取友链……');

    var file = await getFile('src/data/links.json');
    store.linksSha = file ? file.sha : null;
    store.linksData = file ? JSON.parse(file.content) : { intro: '', apply: '', groups: [] };
    if (!Array.isArray(store.linksData.groups)) store.linksData.groups = [];
    paintLinks();
  }

  function paintLinks() {
    var data = store.linksData;

    var html =
      '<div class="row between">' +
      '<div><h1 class="section-title" style="margin:0;border:0;">友链管理</h1>' +
      '<div class="muted">友链保存在 <span class="mono">src/data/links.json</span>。</div></div>' +
      '<div class="row">' +
      '<button class="xp-btn" type="button" data-act="links-add-group">' + icon('plus') + '<span>新增分组</span></button>' +
      '<button class="xp-btn primary" type="button" data-act="links-save">' + icon('save') + '<span>保存并提交</span></button>' +
      '</div></div>';

    html += '<div class="form-grid">';
    html += '<div class="xp-field"><label for="links-intro">页面说明</label><input class="xp-input" id="links-intro" value="' + esc(data.intro || '') + '" /></div>';
    html += '<div class="xp-field"><label for="links-apply">交换说明</label><input class="xp-input" id="links-apply" value="' + esc(data.apply || '') + '" /></div>';
    html += '</div>';

    (data.groups || []).forEach(function (group, gIndex) {
      html +=
        '<div class="panel-box"><header>' +
        '<span class="row"><input class="xp-input" style="width:220px;" data-links-group="name" data-group="' + gIndex + '" value="' + esc(group.name) + '" /></span>' +
        '<button class="xp-btn small danger" type="button" data-act="links-remove-group" data-group="' + gIndex + '">删除分组</button>' +
        '</header><div class="body">';

      html += '<table class="table"><thead><tr><th style="width:160px;">名称</th><th>地址</th><th style="width:180px;">简介</th><th style="width:90px;">标记</th><th style="width:70px;">操作</th></tr></thead><tbody>';
      (group.items || []).forEach(function (item, iIndex) {
        html +=
          '<tr>' +
          '<td><input class="xp-input" data-links-item="name" data-group="' + gIndex + '" data-index="' + iIndex + '" value="' + esc(item.name) + '" /></td>' +
          '<td><input class="xp-input" data-links-item="url" data-group="' + gIndex + '" data-index="' + iIndex + '" value="' + esc(item.url) + '" /></td>' +
          '<td><input class="xp-input" data-links-item="desc" data-group="' + gIndex + '" data-index="' + iIndex + '" value="' + esc(item.desc || '') + '" /></td>' +
          '<td><input class="xp-input" data-links-item="tag" data-group="' + gIndex + '" data-index="' + iIndex + '" value="' + esc(item.tag || '') + '" /></td>' +
          '<td><button class="xp-btn small danger" type="button" data-act="links-remove-item" data-group="' + gIndex + '" data-index="' + iIndex + '">删除</button></td>' +
          '</tr>';
      });
      html += '</tbody></table>';
      html += '<button class="xp-btn small" type="button" data-act="links-add-item" data-group="' + gIndex + '">' + icon('plus') + '<span>添加链接</span></button>';
      html += '</div></div>';
    });

    view.innerHTML = html;
    setStatus('友链分组 ' + (data.groups || []).length + ' 个');
  }

  function collectLinks() {
    var data = store.linksData || { intro: '', apply: '', groups: [] };
    data.intro = document.getElementById('links-intro').value.trim();
    data.apply = document.getElementById('links-apply').value.trim();

    document.querySelectorAll('[data-links-group]').forEach(function (input) {
      var gIndex = Number(input.getAttribute('data-group'));
      if (data.groups[gIndex]) data.groups[gIndex].name = input.value.trim() || '未命名分组';
    });

    document.querySelectorAll('[data-links-item]').forEach(function (input) {
      var gIndex = Number(input.getAttribute('data-group'));
      var iIndex = Number(input.getAttribute('data-index'));
      var field = input.getAttribute('data-links-item');
      if (data.groups[gIndex] && data.groups[gIndex].items[iIndex]) {
        data.groups[gIndex].items[iIndex][field] = input.value.trim();
      }
    });

    return data;
  }

  /* ------------------------------------------------------------------ */
  /* 媒体                                                                */
  /* ------------------------------------------------------------------ */

  async function renderMedia() {
    view.innerHTML = loading('正在读取媒体文件……');

    var files = [];
    try {
      files = (await listDir(UPLOAD_DIR)).filter(function (entry) {
        return entry.type === 'file';
      });
    } catch (error) {
      files = [];
    }
    files.sort(function (a, b) {
      return a.name < b.name ? 1 : a.name > b.name ? -1 : 0;
    });

    var html =
      '<div class="row between">' +
      '<div><h1 class="section-title" style="margin:0;border:0;">媒体库</h1>' +
      '<div class="muted">图片上传到 <span class="mono">' + UPLOAD_DIR + '</span>，可复制 Markdown 链接，或设为个人简介头像。</div></div>' +
      '<button class="xp-btn" type="button" data-act="refresh">' + icon('search') + '<span>刷新</span></button>' +
      '</div>';

    html +=
      '<div class="dropzone" id="dropzone">' +
      icon('upload') +
      '<div>点击选择图片，或把文件拖到这里上传（png / jpg / gif / webp / svg，单个不超过 5 MB）</div>' +
      '<input type="file" id="media-input" accept="image/*" hidden />' +
      '</div>';

    if (files.length === 0) {
      html += '<div class="empty-tip">还没有上传过图片。</div>';
    } else {
      html += '<table class="table"><thead><tr><th style="width:90px;">预览</th><th>文件名</th><th style="width:90px;">大小</th><th style="width:270px;">操作</th></tr></thead><tbody>';
      files.forEach(function (file) {
        var isImage = IMAGE_FILE.test(file.name);
        html +=
          '<tr><td>' +
          (isImage ? '<img class="thumb" src="' + esc(rawUrl(UPLOAD_DIR + '/' + file.name)) + '" alt="" />' : '') +
          '</td><td class="mono">' + esc(file.name) + '</td><td>' + esc(formatBytes(file.size)) + '</td>' +
          '<td><div class="row">' +
          (isImage
            ? '<button class="xp-btn small" type="button" data-act="media-avatar" data-file="' + esc(file.name) + '">' + icon('user') + '<span>设为头像</span></button>'
            : '') +
          '<button class="xp-btn small" type="button" data-act="media-copy" data-file="' + esc(file.name) + '">复制链接</button>' +
          '<button class="xp-btn small danger" type="button" data-act="media-delete" data-file="' + esc(file.name) + '" data-sha="' + esc(file.sha) + '">删除</button>' +
          '</div></td></tr>';
      });
      html += '</tbody></table>';
    }

    view.innerHTML = html;
    bindDropzone();
    setStatus('媒体文件 ' + files.length + ' 个');
  }

  function bindDropzone() {
    var zone = document.getElementById('dropzone');
    var input = document.getElementById('media-input');
    if (!zone || !input) return;

    zone.addEventListener('click', function () {
      input.click();
    });

    zone.addEventListener('dragover', function (event) {
      event.preventDefault();
      zone.classList.add('over');
    });

    zone.addEventListener('dragleave', function () {
      zone.classList.remove('over');
    });

    zone.addEventListener('drop', function (event) {
      event.preventDefault();
      zone.classList.remove('over');
      if (event.dataTransfer && event.dataTransfer.files) uploadFiles(event.dataTransfer.files);
    });

    input.addEventListener('change', function () {
      if (input.files) uploadFiles(input.files);
    });
  }

  async function uploadFiles(fileList) {
    var files = Array.prototype.slice.call(fileList);
    for (var i = 0; i < files.length; i++) {
      var file = files[i];
      if (file.size > 5 * 1024 * 1024) {
        flash(file.name + ' 超过 5 MB，已跳过。', 'error');
        continue;
      }
      var safeName = file.name.replace(/[^\w.\-\u4e00-\u9fa5]+/g, '-');
      var path = UPLOAD_DIR + '/' + safeName;
      setStatus('正在上传 ' + safeName + '……');
      try {
        var buffer = await file.arrayBuffer();
        var existing = await getFile(path);
        await putFile(path, bytesToBase64(buffer), 'chore: 上传图片 ' + safeName, existing ? existing.sha : null, true);
        flash('已上传：' + path);
      } catch (error) {
        flash('上传 ' + safeName + ' 失败：' + error.message, 'error');
      }
    }
    renderMedia();
  }

  /* ------------------------------------------------------------------ */
  /* 站点数据（JSON 表单）                                                */
  /* ------------------------------------------------------------------ */

  function avatarImageSrc(value) {
    var text = String(value || '').trim();
    if (!text) return '';
    if (/^(https?:)?\/\//i.test(text)) return text;
    if (text.charAt(0) !== '/') text = '/' + text;
    var base = store.basePath && store.basePath !== '/' ? store.basePath.replace(/\/$/, '') : '';
    if (base && (text === base || text.indexOf(base + '/') === 0)) return text;
    return sitePath(text);
  }

  function avatarFallbackText() {
    var field = document.getElementById('data-avatarText');
    if (field) return field.value || '头像';
    return (store.dataObject && store.dataObject.avatarText) || '头像';
  }

  function updateAvatarPreview() {
    var preview = document.getElementById('avatar-preview');
    var input = document.getElementById('data-avatarImage');
    if (!preview || !input) return;
    var src = avatarImageSrc(input.value);
    preview.classList.toggle('has-image', Boolean(src));
    if (src) {
      preview.innerHTML = '<img src="' + esc(src) + '" alt="个人简介头像预览" />';
    } else {
      preview.textContent = avatarFallbackText();
    }
  }

  function avatarPanelHtml(data) {
    var value = typeof data.avatarImage === 'string' ? data.avatarImage : '';
    var src = avatarImageSrc(value);
    return (
      '<div class="panel-box avatar-panel">' +
      '<header><span>个人简介头像</span><span class="muted" style="font-weight:400;font-size:12px;">显示在个人简介页的姓名旁</span></header>' +
      '<div class="body avatar-panel-body">' +
      '<div class="avatar-preview' + (src ? ' has-image' : '') + '" id="avatar-preview">' +
      (src ? '<img src="' + esc(src) + '" alt="个人简介头像预览" />' : esc(data.avatarText || '头像')) +
      '</div>' +
      '<div class="grow">' +
      '<div class="xp-field">' +
      '<label for="data-avatarImage">头像图片 avatarImage</label>' +
      '<input class="xp-input" id="data-avatarImage" data-data-key="avatarImage" data-data-type="string" value="' + esc(value) + '" placeholder="/uploads/图片文件名.jpg" />' +
      '<p class="xp-hint">可从媒体库选择图片，也可填写 /uploads/… 站内路径或完整图片 URL；留空则显示上面的文字头像 avatarText。</p>' +
      '</div>' +
      '<div class="row">' +
      '<button class="xp-btn primary" type="button" data-act="avatar-pick">' + icon('image') + '<span>从媒体库选择</span></button>' +
      '<button class="xp-btn" type="button" data-act="avatar-clear">' + icon('trash') + '<span>清除头像</span></button>' +
      '<span class="muted">选择后点右上角「保存并提交」生效。</span>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '</div>'
    );
  }

  async function renderData() {
    view.innerHTML = loading('正在读取数据文件……');

    var path = store.dataPath || DATA_FILES[0].path;
    var isProfile = path === 'src/data/profile.json';
    var file = await getFile(path);
    if (!file) throw new Error('找不到文件：' + path);

    var data;
    try {
      data = JSON.parse(file.content);
    } catch (error) {
      throw new Error('JSON 解析失败：' + error.message);
    }

    store.dataSha = file.sha;
    store.dataObject = data;

    var html =
      '<div class="row between">' +
      '<div><h1 class="section-title" style="margin:0;border:0;">站点数据</h1>' +
      '<div class="muted">直接编辑 <span class="mono">src/data/*.json</span>。复杂结构以 JSON 形式显示，保存前会校验。</div></div>' +
      '<div class="row">' +
      '<select class="xp-select" id="data-select" style="width:240px;">' +
      DATA_FILES.map(function (item) {
        return '<option value="' + esc(item.path) + '"' + (item.path === path ? ' selected' : '') + '>' + esc(item.label) + '</option>';
      }).join('') +
      '</select>' +
      '<button class="xp-btn primary" type="button" data-act="data-save">' + icon('save') + '<span>保存并提交</span></button>' +
      '</div></div>';

    if (isProfile) html += avatarPanelHtml(data);

    html += '<div class="form-grid">';
    Object.keys(data).forEach(function (key) {
      if (isProfile && key === 'avatarImage') return;
      var value = data[key];
      var id = 'data-' + key;
      if (typeof value === 'string') {
        var multiline = value.length > 60 || value.indexOf('\n') !== -1;
        html +=
          '<div class="xp-field"><label for="' + esc(id) + '">' + esc(key) + '</label>' +
          (multiline
            ? '<textarea class="xp-textarea" id="' + esc(id) + '" data-data-key="' + esc(key) + '" data-data-type="string">' + esc(value) + '</textarea>'
            : '<input class="xp-input" id="' + esc(id) + '" data-data-key="' + esc(key) + '" data-data-type="string" value="' + esc(value) + '" />') +
          '</div>';
      } else if (typeof value === 'number' || typeof value === 'boolean') {
        html +=
          '<div class="xp-field"><label for="' + esc(id) + '">' + esc(key) + '</label>' +
          '<input class="xp-input" id="' + esc(id) + '" data-data-key="' + esc(key) + '" data-data-type="' + typeof value + '" value="' + esc(value) + '" /></div>';
      } else {
        html +=
          '<div class="xp-field" style="grid-column: 1 / -1;"><label for="' + esc(id) + '">' + esc(key) + '（JSON）</label>' +
          '<textarea class="editor" style="min-height:160px;" id="' + esc(id) + '" data-data-key="' + esc(key) + '" data-data-type="json">' +
          esc(JSON.stringify(value, null, 2)) +
          '</textarea></div>';
      }
    });
    html += '</div>';

    view.innerHTML = html;
    var select = document.getElementById('data-select');
    if (select) {
      select.addEventListener('change', function () {
        store.dataPath = select.value;
        renderData();
      });
    }
    if (isProfile) {
      var avatarInput = document.getElementById('data-avatarImage');
      if (avatarInput) avatarInput.addEventListener('input', updateAvatarPreview);
      var avatarTextInput = document.getElementById('data-avatarText');
      if (avatarTextInput) avatarTextInput.addEventListener('input', updateAvatarPreview);
    }
    setStatus('正在编辑：' + path);
  }

  async function saveData() {
    var data = {};
    document.querySelectorAll('[data-data-key]').forEach(function (input) {
      var key = input.getAttribute('data-data-key');
      var type = input.getAttribute('data-data-type');
      var value = input.value;
      if (type === 'string') {
        data[key] = value;
      } else if (type === 'number') {
        data[key] = Number(value);
      } else if (type === 'boolean') {
        data[key] = value === 'true';
      } else {
        try {
          data[key] = JSON.parse(value);
        } catch (error) {
          throw new Error('字段 ' + key + ' 的 JSON 有误：' + error.message);
        }
      }
    });

    var path = store.dataPath;
    setStatus('正在提交 ' + path + '……');
    await putFile(path, JSON.stringify(data, null, 2) + '\n', 'content: 更新 ' + path, store.dataSha);
    flash('已提交：' + path);
    renderData();
  }

  async function openAvatarPicker() {
    var input = document.getElementById('data-avatarImage');
    if (!input) return;

    setStatus('正在读取媒体库……');
    var entries = await listDir(UPLOAD_DIR);
    var files = entries.filter(function (entry) {
      return entry.type === 'file' && IMAGE_FILE.test(entry.name);
    });
    files.sort(function (a, b) {
      return a.name < b.name ? 1 : a.name > b.name ? -1 : 0;
    });

    var previous = document.getElementById('avatar-picker-dialog');
    if (previous) previous.remove();

    var current = input.value.trim();
    var cards = files
      .map(function (file) {
        var value = '/uploads/' + file.name;
        var selected = value === current;
        return (
          '<button class="avatar-picker-item' + (selected ? ' selected' : '') +
          '" type="button" data-picker-item data-picker-path="' + esc(value) + '" aria-pressed="' + (selected ? 'true' : 'false') + '">' +
          '<span class="avatar-picker-thumb"><img src="' + esc(rawUrl(UPLOAD_DIR + '/' + file.name)) + '" alt="" loading="lazy" /></span>' +
          '<span class="avatar-picker-name">' + esc(file.name) + '</span>' +
          '<span class="avatar-picker-meta">' + esc(formatBytes(file.size)) + '</span>' +
          '</button>'
        );
      })
      .join('');

    var dialog = document.createElement('dialog');
    dialog.id = 'avatar-picker-dialog';
    dialog.className = 'avatar-picker';
    dialog.setAttribute('aria-label', '从媒体库选择个人简介头像');
    dialog.innerHTML =
      '<div class="avatar-picker-head">' +
      '<div><strong>从媒体库选择头像</strong><div class="muted">共 ' + files.length + ' 张图片 · 点击图片即可选中</div></div>' +
      '<button class="xp-btn small" type="button" data-picker-close>关闭</button>' +
      '</div>' +
      '<div class="avatar-picker-body">' +
      (files.length
        ? '<div class="avatar-picker-grid">' + cards + '</div>'
        : '<div class="empty-tip">媒体库还没有图片。请先到「媒体」上传一张图片。</div>') +
      '</div>' +
      '<div class="avatar-picker-foot">' +
      '<span class="muted">选中后还要返回数据页点击「保存并提交」。</span>' +
      '<button class="xp-btn small" type="button" data-picker-go-media>' + icon('image') + '<span>管理媒体</span></button>' +
      '</div>';

    document.body.appendChild(dialog);

    dialog.addEventListener('click', function (event) {
      if (!(event.target instanceof Element)) return;
      if (event.target === dialog || event.target.closest('[data-picker-close]')) {
        dialog.close();
        return;
      }
      if (event.target.closest('[data-picker-go-media]')) {
        dialog.close();
        activeTab = 'media';
        render();
        return;
      }
      var item = event.target.closest('[data-picker-item]');
      if (item) {
        input.value = item.getAttribute('data-picker-path') || '';
        updateAvatarPreview();
        dialog.close();
        input.focus();
        flash('已选择头像：' + input.value + '。点击右上角「保存并提交」后生效。');
        setStatus('已选择头像，等待保存：' + input.value);
      }
    });

    dialog.addEventListener('close', function () {
      if (dialog.parentNode) dialog.parentNode.removeChild(dialog);
    });

    dialog.showModal();
    setStatus('请选择个人简介头像 · 共 ' + files.length + ' 张图片');
  }

  async function setProfileAvatarFromMedia(name) {
    if (!name) return;
    setStatus('正在设置个人简介头像……');
    var value = '/uploads/' + name;
    var file = await getFile('src/data/profile.json');
    if (!file) throw new Error('找不到文件：src/data/profile.json');

    var data;
    try {
      data = JSON.parse(file.content);
    } catch (error) {
      throw new Error('profile.json 解析失败：' + error.message);
    }

    if (data.avatarImage === value) {
      flash('这张图片已经是个人简介头像。', 'warn');
      setStatus('当前头像未改动');
      return;
    }

    data.avatarImage = value;
    await putFile(
      'src/data/profile.json',
      JSON.stringify(data, null, 2) + '\n',
      'content: 更新个人简介头像',
      file.sha
    );
    flash('已把「' + name + '」设为个人简介头像，部署完成后生效。');
    setStatus('已提交头像：' + name);
  }

  /* ------------------------------------------------------------------ */
  /* 代码编辑                                                            */
  /* ------------------------------------------------------------------ */

  async function renderCode() {
    view.innerHTML = loading('正在读取文件树……');

    var tree = await getTree();
    tree.sort(function (a, b) {
      return a.path < b.path ? -1 : 1;
    });

    var html =
      '<div class="row between">' +
      '<div><h1 class="section-title" style="margin:0;border:0;">代码编辑</h1>' +
      '<div class="muted">可浏览并修改仓库中的文本文件，保存即提交到 <span class="mono">' + esc(config.branch) + '</span> 分支。</div></div>' +
      '<div class="row">' +
      '<button class="xp-btn" type="button" data-act="code-new">' + icon('plus') + '<span>新建文件</span></button>' +
      '<button class="xp-btn primary" type="button" data-act="code-save">' + icon('save') + '<span>保存并提交</span></button>' +
      '</div></div>';

    html +=
      '<div class="split">' +
      '<div class="panel-box"><header>文件（' + tree.length + '）</header>' +
      '<ul class="list" id="code-tree">';

    tree.forEach(function (entry) {
      html +=
        '<li data-act="code-open" data-path="' + esc(entry.path) + '"' +
        (entry.path === store.codePath ? ' class="active"' : '') +
        '><span class="path mono">' + esc(entry.path) + '</span></li>';
    });

    html += '</ul></div>';

    html +=
      '<div class="panel-box"><header><span id="code-path" class="mono">' + esc(store.codePath || '未选择文件') + '</span>' +
      '<button class="xp-btn small danger" type="button" data-act="code-delete"' + (store.codePath ? '' : ' disabled') + '>删除文件</button></header>' +
      '<div class="body">' +
      '<div class="xp-field"><label for="code-message">提交说明</label>' +
      '<input class="xp-input" id="code-message" placeholder="chore: 修改样式" /></div>' +
      '<textarea class="editor" id="code-editor" spellcheck="false" placeholder="从左侧选择一个文件开始编辑"></textarea>' +
      '</div></div></div>';

    view.innerHTML = html;

    var editor = document.getElementById('code-editor');
    if (editor) {
      editor.addEventListener('keydown', function (event) {
        if (event.key === 'Tab') {
          event.preventDefault();
          var start = editor.selectionStart;
          var end = editor.selectionEnd;
          editor.value = editor.value.substring(0, start) + '  ' + editor.value.substring(end);
          editor.selectionStart = editor.selectionEnd = start + 2;
        }
      });
    }

    if (store.codePath) {
      await openCodeFile(store.codePath, true);
    } else {
      setStatus('选择一个文件开始编辑');
    }
  }

  async function openCodeFile(path, keepScroll) {
    setStatus('正在打开 ' + path + '……');
    var file = await getFile(path);
    if (!file) throw new Error('找不到文件：' + path);

    store.codePath = path;
    store.codeSha = file.sha;

    var editor = document.getElementById('code-editor');
    var label = document.getElementById('code-path');
    if (editor) editor.value = file.content;
    if (label) label.textContent = path;

    document.querySelectorAll('#code-tree li').forEach(function (item) {
      item.classList.toggle('active', item.getAttribute('data-path') === path);
    });

    var deleteButton = document.querySelector('[data-act="code-delete"]');
    if (deleteButton) deleteButton.disabled = false;

    if (!keepScroll && editor) editor.scrollTop = 0;
    setStatus('已打开 ' + path + '（' + formatBytes(file.size) + '）');
  }

  async function saveCode() {
    var editor = document.getElementById('code-editor');
    if (!editor || !store.codePath) {
      flash('请先选择一个文件。', 'error');
      return;
    }
    var messageInput = document.getElementById('code-message');
    var message = (messageInput && messageInput.value.trim()) || 'chore: 修改 ' + store.codePath;

    setStatus('正在提交 ' + store.codePath + '……');
    var result = await putFile(store.codePath, editor.value, message, store.codeSha);
    if (result && result.content && result.content.sha) store.codeSha = result.content.sha;
    store.tree = null;
    flash('已提交：' + store.codePath);
    setStatus('已提交 ' + store.codePath);
  }

  async function newCodeFile() {
    var path = window.prompt('新文件路径（相对于仓库根目录，例如 src/pages/new.astro）');
    if (!path) return;
    path = path.trim().replace(/^\/+/, '');
    if (!path) return;

    var existing = await getFile(path);
    if (existing) {
      flash('该文件已存在，已为你打开。', 'warn');
    } else {
      await putFile(path, '', 'chore: 新建 ' + path, null);
      flash('已创建：' + path);
    }
    store.tree = null;
    store.codePath = path;
    await renderCode();
  }

  /* ------------------------------------------------------------------ */
  /* 设置                                                                */
  /* ------------------------------------------------------------------ */

  function renderSettings() {
    view.innerHTML =
      '<div class="row between">' +
      '<div><h1 class="section-title" style="margin:0;border:0;">设置</h1>' +
      '<div class="muted">修改仓库连接信息，或退出登录。</div></div>' +
      '</div>' +
      '<form id="settings-form" style="max-width:520px;">' +
      '<fieldset class="groupbox"><legend>仓库</legend>' +
      '<div class="xp-field"><label for="set-owner">所有者</label><input class="xp-input" id="set-owner" name="owner" value="' + esc(config.owner) + '" /></div>' +
      '<div class="xp-field"><label for="set-name">仓库名</label><input class="xp-input" id="set-name" name="name" value="' + esc(config.name) + '" /></div>' +
      '<div class="xp-field"><label for="set-branch">分支</label><input class="xp-input" id="set-branch" name="branch" value="' + esc(config.branch) + '" /></div>' +
      '</fieldset>' +
      '<fieldset class="groupbox"><legend>令牌</legend>' +
      '<div class="xp-field"><label for="set-token">GitHub 访问令牌</label>' +
      '<input class="xp-input" id="set-token" name="token" type="password" value="' + esc(config.token) + '" /></div>' +
      '<label class="row"><input type="checkbox" name="session" /> <span>仅本次会话保存</span></label>' +
      '</fieldset>' +
      '<div class="row">' +
      '<button class="xp-btn primary" type="submit">' + icon('save') + '<span>保存并重新连接</span></button>' +
      '<button class="xp-btn danger" type="button" data-act="logout">' + icon('key') + '<span>退出登录</span></button>' +
      '</div>' +
      '</form>' +
      '<div class="notice">' + icon('info') +
      '<div>当前登录：' + esc(currentUser && currentUser.login ? currentUser.login : '未知') +
      '。令牌只保存在浏览器本地，可在 GitHub 的 Developer settings 中随时撤销。</div></div>';
  }

  /* ------------------------------------------------------------------ */
  /* 事件                                                                */
  /* ------------------------------------------------------------------ */

  var actions = {
    tab: function (el) {
      activeTab = el.getAttribute('data-tab');
      render();
    },
    refresh: function () {
      store.tree = null;
      render();
    },
    'post-new': function () {
      renderPostEditor('', true);
    },
    'post-edit': function (el) {
      renderPostEditor(el.getAttribute('data-file'), false);
    },
    'post-delete': async function (el) {
      var name = el.getAttribute('data-file');
      var sha = el.getAttribute('data-sha');
      if (!window.confirm('确定删除文章 ' + name + '？删除后会在仓库中生成一次提交。')) return;
      await deleteFile(POSTS_DIR + '/' + name, 'docs: 删除文章 ' + name, sha);
      flash('已删除：' + name);
      renderPosts();
    },
    'post-import': function () {
      var input = document.getElementById('post-import-input');
      if (input) input.click();
    },
    'post-preview': function () {
      var box = document.getElementById('post-preview-box');
      var body = document.getElementById('post-body');
      if (!box || !body) return;
      box.hidden = !box.hidden;
      if (!box.hidden) {
        var previewBody = body.value;
        if (store.importImages && store.importImages.length && window.PostImport) {
          previewBody = window.PostImport.replaceImageTokens(previewBody, store.importImages, function (image) {
            return 'data:' + image.contentType + ';base64,' + image.base64;
          });
        }
        box.innerHTML = mdToHtml(previewBody);
      }
    },
    'post-save': function () {
      savePost().catch(function (error) {
        flash('保存失败：' + error.message, 'error');
        setStatus('保存失败：' + error.message);
      });
    },
    'gb-add': function () {
      var data = collectGuestbook();
      var name = document.getElementById('gb-new-name').value.trim();
      var content = document.getElementById('gb-new-content').value.trim();
      if (!name || !content) {
        flash('昵称和内容不能为空。', 'error');
        return;
      }
      data.messages.unshift({
        id: 'm-' + Date.now(),
        name: name,
        website: document.getElementById('gb-new-site').value.trim(),
        content: content,
        date: document.getElementById('gb-new-date').value || today(),
        reply: document.getElementById('gb-new-reply').value.trim()
      });
      store.guestbookData = data;
      renderGuestbookFromStore();
    },
    'gb-remove': function (el) {
      var data = collectGuestbook();
      var index = Number(el.getAttribute('data-index'));
      if (!window.confirm('确定删除这条留言？')) return;
      data.messages.splice(index, 1);
      store.guestbookData = data;
      renderGuestbookFromStore();
    },
    'gb-save': function () {
      var data = collectGuestbook();
      saveGuestbook(data).catch(function (error) {
        flash('保存失败：' + error.message, 'error');
      });
    },
    'gb-import': function () {
      importIssues().catch(function (error) {
        flash('读取 Issue 失败：' + error.message, 'error');
      });
    },
    'gb-import-confirm': async function () {
      var checked = Array.prototype.slice
        .call(document.querySelectorAll('.gb-issue-check:checked'))
        .map(function (input) {
          return Number(input.value);
        });
      if (checked.length === 0) {
        flash('请先勾选要导入的 Issue。', 'warn');
        return;
      }

      var file = await getFile('src/data/guestbook.json');
      var data = file ? JSON.parse(file.content) : { intro: '', messages: [] };
      if (!Array.isArray(data.messages)) data.messages = [];
      var issues = (store.pendingIssues || []).filter(function (issue) {
        return checked.indexOf(issue.number) !== -1;
      });
      var existingIds = (data.messages || []).map(function (item) {
        return item.id;
      });

      issues.forEach(function (issue) {
        var entry = parseIssueBody(issue);
        if (existingIds.indexOf(entry.id) !== -1) return;
        data.messages.unshift(entry);
      });

      await putFile(
        'src/data/guestbook.json',
        JSON.stringify(data, null, 2) + '\n',
        'content: 从 Issue 导入留言',
        file ? file.sha : null
      );

      var closeBox = document.getElementById('gb-close-issues');
      if (closeBox && closeBox.checked) {
        for (var i = 0; i < issues.length; i++) {
          try {
            await gh(repoPath() + '/issues/' + issues[i].number, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ state: 'closed' })
            });
          } catch (error) {
            /* 关闭失败不影响导入结果 */
          }
        }
      }

      flash('已导入 ' + issues.length + ' 条留言。');
      renderGuestbook();
    },
    'links-add-group': function () {
      var data = collectLinks();
      data.groups.push({ name: '新分组', items: [] });
      store.linksData = data;
      renderLinksFromStore();
    },
    'links-remove-group': function (el) {
      var data = collectLinks();
      var index = Number(el.getAttribute('data-group'));
      if (!window.confirm('确定删除整个分组及其链接？')) return;
      data.groups.splice(index, 1);
      store.linksData = data;
      renderLinksFromStore();
    },
    'links-add-item': function (el) {
      var data = collectLinks();
      var index = Number(el.getAttribute('data-group'));
      data.groups[index].items.push({ name: '新链接', url: 'https://', desc: '', tag: '' });
      store.linksData = data;
      renderLinksFromStore();
    },
    'links-remove-item': function (el) {
      var data = collectLinks();
      var gIndex = Number(el.getAttribute('data-group'));
      var iIndex = Number(el.getAttribute('data-index'));
      data.groups[gIndex].items.splice(iIndex, 1);
      store.linksData = data;
      renderLinksFromStore();
    },
    'links-save': function () {
      var data = collectLinks();
      setStatus('正在提交友链……');
      putFile('src/data/links.json', JSON.stringify(data, null, 2) + '\n', 'content: 更新友情链接', store.linksSha)
        .then(function (result) {
          // 提交成功后同步最新 sha，避免连续保存时版本号过期
          if (result && result.content && result.content.sha) store.linksSha = result.content.sha;
          store.linksData = data;
          flash('友链已提交。');
          setStatus('友链已提交');
        })
        .catch(function (error) {
          flash('保存失败：' + error.message, 'error');
          setStatus('保存失败：' + error.message);
        });
    },
    'media-copy': function (el) {
      var name = el.getAttribute('data-file');
      var markdown = '![' + name + '](' + sitePath('/uploads/' + name) + ')';
      if (navigator.clipboard) {
        navigator.clipboard.writeText(markdown).then(function () {
          flash('已复制：' + markdown);
        });
      } else {
        window.prompt('复制下面的 Markdown：', markdown);
      }
    },
    'media-avatar': async function (el) {
      await setProfileAvatarFromMedia(el.getAttribute('data-file'));
    },
    'media-delete': async function (el) {
      var name = el.getAttribute('data-file');
      var sha = el.getAttribute('data-sha');
      if (!window.confirm('确定删除 ' + name + '？')) return;
      await deleteFile(UPLOAD_DIR + '/' + name, 'chore: 删除图片 ' + name, sha);
      flash('已删除：' + name);
      renderMedia();
    },
    'data-save': function () {
      saveData().catch(function (error) {
        flash('保存失败：' + error.message, 'error');
        setStatus('保存失败：' + error.message);
      });
    },
    'avatar-pick': function () {
      return openAvatarPicker();
    },
    'avatar-clear': function () {
      var input = document.getElementById('data-avatarImage');
      if (!input) return;
      input.value = '';
      updateAvatarPreview();
      input.focus();
      setStatus('已清除头像设置，点击「保存并提交」后生效。');
    },
    'code-open': function (el) {
      openCodeFile(el.getAttribute('data-path'), false).catch(function (error) {
        flash('打开失败：' + error.message, 'error');
      });
    },
    'code-save': function () {
      saveCode().catch(function (error) {
        flash('保存失败：' + error.message, 'error');
        setStatus('保存失败：' + error.message);
      });
    },
    'code-new': function () {
      newCodeFile().catch(function (error) {
        flash('新建失败：' + error.message, 'error');
      });
    },
    'code-delete': async function () {
      if (!store.codePath) return;
      if (!window.confirm('确定删除文件 ' + store.codePath + '？此操作会直接提交到仓库。')) return;
      await deleteFile(store.codePath, 'chore: 删除 ' + store.codePath, store.codeSha);
      flash('已删除：' + store.codePath);
      store.codePath = null;
      store.codeSha = null;
      store.tree = null;
      renderCode();
    },
    logout: function () {
      clearConfig();
      render();
    }
  };

  /* 从内存数据重新渲染（避免额外的网络请求） */
  function renderGuestbookFromStore() {
    if (!store.guestbookData) return renderGuestbook();
    paintGuestbook();
  }

  function renderLinksFromStore() {
    if (!store.linksData) return renderLinks();
    paintLinks();
  }

  if (tabsEl) {
    tabsEl.addEventListener('click', function (event) {
      var el = event.target.closest('[data-act="tab"]');
      if (!el) return;
      activeTab = el.getAttribute('data-tab');
      render();
    });
  }

  if (view) {
    view.addEventListener('click', function (event) {
      var el = event.target.closest('[data-act]');
      if (!el) return;
      var act = el.getAttribute('data-act');
      var handler = actions[act];
      if (!handler) return;
      try {
        var result = handler(el, event);
        if (result && typeof result.catch === 'function') {
          result.catch(function (error) {
            flash('操作失败：' + error.message, 'error');
            setStatus('操作失败：' + error.message);
          });
        }
      } catch (error) {
        flash('操作失败：' + error.message, 'error');
      }
    });

    view.addEventListener('change', function (event) {
      var input = event.target;
      if (!input || input.id !== 'post-import-input' || !input.files || !input.files.length) return;
      var file = input.files[0];
      input.value = '';
      importPostFile(file).catch(function (error) {
        postImportNotice('导入失败：' + error.message, [], 'error');
        flash('导入失败：' + error.message, 'error');
      });
    });

    view.addEventListener('submit', function (event) {
      var form = event.target;
      if (!(form instanceof HTMLFormElement)) return;

      if (form.id === 'connect-form' || form.id === 'settings-form') {
        event.preventDefault();
        var formData = new FormData(form);
        config.owner = String(formData.get('owner') || '').trim();
        config.name = String(formData.get('name') || '').trim();
        config.branch = String(formData.get('branch') || '').trim() || 'main';
        config.token = String(formData.get('token') || '').trim();
        var sessionOnly = formData.get('session') !== null;

        if (!config.owner || !config.name || !config.token) {
          flash('请填写完整的仓库信息与访问令牌。', 'error');
          return;
        }

        connected = false;
        connect(sessionOnly).catch(function (error) {
          connected = false;
          clearConfigKeepFields();
          render();
          flash('连接失败：' + error.message, 'error');
        });
      }
    });
  }

  function clearConfigKeepFields() {
    var token = config.token;
    config = Object.assign({}, DEFAULT_CONFIG, { owner: config.owner, name: config.name, branch: config.branch });
    config.token = token;
    try {
      localStorage.removeItem(STORAGE_KEY);
      sessionStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      /* ignore */
    }
  }

  /* 时钟 */
  function tick() {
    if (!clockEl) return;
    var now = new Date();
    clockEl.textContent =
      String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  }
  tick();
  setInterval(tick, 15000);

  /* 启动 */
  if (config.token && config.owner && config.name) {
    connect(false).catch(function () {
      connected = false;
      render();
    });
  } else {
    render();
  }
})();
