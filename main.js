'use strict';

const POSTS_INDEX_URL = 'posts/index.json';

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

function formatPostDate(raw) {
  if (!raw) return '';
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]) - 1;
    const day = Number(dateOnly[3]);
    if (month < 0 || month > 11) return '';
    return `${day} ${MONTHS[month]} ${year}`;
  }
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function postSortValue(raw) {
  if (!raw) return 0;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return Date.parse(`${raw}T00:00:00Z`);
  }
  const t = new Date(raw).getTime();
  return Number.isNaN(t) ? 0 : t;
}

function parseScalar(value) {
  const trimmed = value.trim();
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return trimmed.slice(1, -1);
    }
  }
  if (trimmed.length >= 2 && trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function parseFrontMatter(raw) {
  const text = raw.replace(/^\uFEFF/, '');
  if (!text.startsWith('---')) {
    return { meta: {}, body: text };
  }
  const end = text.indexOf('\n---', 3);
  if (end === -1) {
    return { meta: {}, body: text };
  }
  const header = text.slice(3, end).replace(/^\r?\n/, '');
  let body = text.slice(end + 4);
  if (body.startsWith('\r\n')) body = body.slice(2);
  else if (body.startsWith('\n')) body = body.slice(1);
  if (body.startsWith('\r\n')) body = body.slice(2);
  else if (body.startsWith('\n')) body = body.slice(1);

  const meta = {};
  for (const line of header.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes(':')) continue;
    const idx = trimmed.indexOf(':');
    const key = trimmed.slice(0, idx).trim();
    meta[key] = parseScalar(trimmed.slice(idx + 1));
  }
  return { meta, body };
}

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeUrl(url) {
  const trimmed = String(url || '').trim();
  if (!trimmed) return null;
  if (/^(https?:|mailto:)/i.test(trimmed)) return trimmed;
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return null;
  return trimmed;
}

const MD_LINK_OR_IMAGE = /(!?)\[([^\]]*)\]\(([^)\s]+(?:\([^)]*\)[^)\s]*)*)\)/g;

function renderInline(text) {
  let html = escapeHtml(text);

  html = html.replace(MD_LINK_OR_IMAGE, (match, bang, label, url) => {
    const rawUrl = url.replace(/&amp;/g, '&').replace(/&quot;/g, '"');
    const safe = safeUrl(rawUrl);
    if (!safe) return match;
    if (bang) {
      return `<img src="${escapeHtml(safe)}" alt="${label}" />`;
    }
    const external = /^(https?:)/i.test(safe);
    const extra = external ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${escapeHtml(safe)}"${extra}>${label}</a>`;
  });

  html = html.replace(/(^|[\s(])((https?:\/\/)[^\s<]+)/g, (match, prefix, url) => {
    const safe = safeUrl(url.replace(/&amp;/g, '&'));
    if (!safe) return match;
    return `${prefix}<a href="${escapeHtml(safe)}" target="_blank" rel="noopener noreferrer">${url}</a>`;
  });

  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  html = html.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
  html = html.replace(/(^|[^_])_([^_\n]+)_(?!_)/g, '$1<em>$2</em>');

  return html;
}

function isUnorderedItem(line) {
  return /^\s*[-*]\s+/.test(line);
}

function isOrderedItem(line) {
  return /^\s*\d+\.\s+/.test(line);
}

function listItemText(line) {
  return line.replace(/^\s*(?:[-*]|\d+\.)\s+/, '');
}

function appendParagraph(article, line) {
  const p = document.createElement('p');
  p.className = 'post__body';
  if (!line.length) {
    p.innerHTML = '&nbsp;';
  } else {
    p.innerHTML = renderInline(line);
  }
  article.appendChild(p);
}

function appendMarkdown(article, markdown) {
  const lines = markdown.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n');
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (isUnorderedItem(line) || isOrderedItem(line)) {
      const ordered = isOrderedItem(line);
      const list = document.createElement(ordered ? 'ol' : 'ul');
      list.className = 'post__body';
      while (i < lines.length && (ordered ? isOrderedItem(lines[i]) : isUnorderedItem(lines[i]))) {
        const li = document.createElement('li');
        li.innerHTML = renderInline(listItemText(lines[i]));
        list.appendChild(li);
        i += 1;
      }
      article.appendChild(list);
      continue;
    }
    appendParagraph(article, line);
    i += 1;
  }
}

function setMastheadUpdated(iso) {
  const el = document.getElementById('channel-updated');
  if (!el || !iso) return;
  el.dateTime = iso;
  el.textContent = `last updated ${formatPostDate(iso)}`;
}

function renderPosts(container, posts) {
  container.textContent = '';
  for (const post of posts) {
    const article = document.createElement('article');
    article.className = 'post';

    const dateP = document.createElement('p');
    dateP.className = 'post__date';
    const time = document.createElement('time');
    time.dateTime = post.date;
    time.textContent = formatPostDate(post.date);
    dateP.appendChild(time);
    article.appendChild(dateP);

    appendMarkdown(article, post.body);
    container.appendChild(article);
  }
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Request failed (${res.status}) for ${url}`);
  }
  return res.json();
}

async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Request failed (${res.status}) for ${url}`);
  }
  return res.text();
}

async function loadPosts() {
  const index = await fetchJson(POSTS_INDEX_URL);
  const entries = Array.isArray(index.posts) ? index.posts : [];
  const posts = [];

  for (const entry of entries) {
    const file = typeof entry === 'string' ? entry : entry.file;
    if (entry && typeof entry === 'object' && typeof entry.body === 'string') {
      posts.push({
        file: file || '',
        title: entry.title || '',
        date: entry.date || '',
        body: entry.body,
      });
      continue;
    }
    if (!file) continue;
    const raw = await fetchText(`posts/${file}`);
    const parsed = parseFrontMatter(raw);
    posts.push({
      file,
      title: parsed.meta.title || (typeof entry === 'object' ? entry.title : '') || '',
      date: parsed.meta.date || (typeof entry === 'object' ? entry.date : '') || '',
      body: parsed.body,
    });
  }

  posts.sort((a, b) => postSortValue(b.date) - postSortValue(a.date) || a.file.localeCompare(b.file));
  return { updated: index.updated || (posts[0] && posts[0].date) || '', posts };
}

async function init() {
  const postsEl = document.getElementById('posts');
  const statusEl = document.getElementById('posts-status');
  if (!postsEl) return;

  try {
    const { updated, posts } = await loadPosts();
    setMastheadUpdated(updated);

    if (statusEl) statusEl.remove();

    if (posts.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'posts__status';
      empty.textContent = 'No posts yet.';
      postsEl.appendChild(empty);
      return;
    }

    renderPosts(postsEl, posts);
  } catch (err) {
    if (statusEl) statusEl.remove();
    const errP = document.createElement('p');
    errP.className = 'posts__error';
    errP.textContent =
      'Could not load posts. Open this page over http(s), or try again later.';
    postsEl.appendChild(errP);
    console.error(err);
  }
}

document.addEventListener('DOMContentLoaded', init);
