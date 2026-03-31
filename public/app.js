const THEME_KEY = 'encar-theme';
const PER_PAGE = 12;

const nfWon = new Intl.NumberFormat('ko-KR', {
  style: 'currency',
  currency: 'KRW',
  maximumFractionDigits: 0,
});

const nfKm = new Intl.NumberFormat('ru-RU');

function yearFromListing(L) {
  if (L.form_year) return String(L.form_year).replace(/\D/g, '').slice(0, 4);
  if (L.year_code != null) return String(Math.floor(Number(L.year_code) / 100));
  return '—';
}

function parseYearNum(L) {
  const y = yearFromListing(L);
  const n = parseInt(y, 10);
  return Number.isFinite(n) ? n : null;
}

let all = [];
/** Текущий отфильтрованный список (без учёта страницы) */
let filteredResults = [];
let currentPage = 1;

function uniqueSorted(arr) {
  return [...new Set(arr.filter(Boolean))].sort((a, b) =>
    String(a).localeCompare(String(b), 'ko')
  );
}

function initThemeToggle() {
  const btn = document.getElementById('themeToggle');
  if (!btn) return;
  const applyLabel = () => {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    btn.setAttribute('aria-label', dark ? 'Включить светлую тему' : 'Включить тёмную тему');
    btn.setAttribute('title', dark ? 'Светлая тема' : 'Тёмная тема');
  };
  applyLabel();
  btn.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch (e) {}
    applyLabel();
  });
}

function buildFilterOptions() {
  const brands = uniqueSorted(all.map((x) => x.manufacturer));
  const years = uniqueSorted(all.map((x) => parseYearNum(x)).filter((n) => n != null)).sort(
    (a, b) => b - a
  );

  const brandSel = document.getElementById('filterBrand');
  const modelSel = document.getElementById('filterModel');
  const yFrom = document.getElementById('filterYearFrom');
  const yTo = document.getElementById('filterYearTo');

  brandSel.innerHTML = '<option value="">Все марки</option>';
  brands.forEach((b) => {
    const o = document.createElement('option');
    o.value = b;
    o.textContent = b;
    brandSel.appendChild(o);
  });

  function fillModels() {
    const b = brandSel.value;
    const models = uniqueSorted(
      all.filter((x) => !b || x.manufacturer === b).map((x) => x.model_name)
    );
    modelSel.innerHTML = '<option value="">Все модели</option>';
    models.forEach((m) => {
      const o = document.createElement('option');
      o.value = m;
      o.textContent = m;
      modelSel.appendChild(o);
    });
  }

  function fillYears() {
    const opts =
      '<option value="">—</option>' + years.map((y) => `<option value="${y}">${y}</option>`).join('');
    yFrom.innerHTML = opts;
    yTo.innerHTML = opts;
  }

  fillModels();
  fillYears();

  brandSel.addEventListener('change', () => {
    modelSel.value = '';
    fillModels();
    applyFilters();
  });
  modelSel.addEventListener('change', applyFilters);
  yFrom.addEventListener('change', applyFilters);
  yTo.addEventListener('change', applyFilters);
}

function applyFilters() {
  const brand = document.getElementById('filterBrand').value;
  const model = document.getElementById('filterModel').value;
  const yf = document.getElementById('filterYearFrom').value;
  const yt = document.getElementById('filterYearTo').value;
  const yFrom = yf ? parseInt(yf, 10) : null;
  const yTo = yt ? parseInt(yt, 10) : null;

  filteredResults = all.filter((L) => {
    if (brand && L.manufacturer !== brand) return false;
    if (model && L.model_name !== model) return false;
    const y = parseYearNum(L);
    if (yFrom != null && y != null && y < yFrom) return false;
    if (yTo != null && y != null && y > yTo) return false;
    return true;
  });

  currentPage = 1;

  document.getElementById('filterResult').textContent =
    `Найдено ${filteredResults.length} из ${all.length}`;

  renderCurrentPage();
}

function getPageItems(cur, total) {
  if (total <= 1) return [];
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const res = [1];
  const s = Math.max(2, cur - 1);
  const e = Math.min(total - 1, cur + 1);
  if (s > 2) res.push('…');
  for (let p = s; p <= e; p++) res.push(p);
  if (e < total - 1) res.push('…');
  res.push(total);
  return res;
}

function goToPage(p) {
  const totalPages = Math.max(1, Math.ceil(filteredResults.length / PER_PAGE));
  currentPage = Math.min(Math.max(1, p), totalPages);
  renderCurrentPage();
  const pag = document.getElementById('pagination');
  if (pag && !pag.hidden) {
    pag.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function renderPagination() {
  const nav = document.getElementById('pagination');
  const n = filteredResults.length;
  const totalPages = Math.max(1, Math.ceil(n / PER_PAGE));

  if (n === 0 || totalPages <= 1) {
    nav.hidden = true;
    nav.innerHTML = '';
    return;
  }

  nav.hidden = false;
  const from = (currentPage - 1) * PER_PAGE + 1;
  const to = Math.min(currentPage * PER_PAGE, n);

  const items = getPageItems(currentPage, totalPages);
  const parts = [];

  parts.push(
    `<div class="pagination__info">Показаны ${from}–${to} из ${n}</div>`
  );

  parts.push(
    `<button type="button" class="pagination__btn" data-page="${currentPage - 1}" ${
      currentPage <= 1 ? 'disabled' : ''
    } aria-label="Предыдущая страница">←</button>`
  );

  for (const it of items) {
    if (it === '…') {
      parts.push(`<span class="pagination__ellipsis">…</span>`);
    } else {
      const active = it === currentPage ? ' pagination__btn--active' : '';
      parts.push(
        `<button type="button" class="pagination__btn${active}" data-page="${it}" aria-label="Страница ${it}" ${
          it === currentPage ? 'aria-current="page"' : ''
        }>${it}</button>`
      );
    }
  }

  parts.push(
    `<button type="button" class="pagination__btn" data-page="${currentPage + 1}" ${
      currentPage >= totalPages ? 'disabled' : ''
    } aria-label="Следующая страница">→</button>`
  );

  nav.innerHTML = parts.join('');

  nav.querySelectorAll('button[data-page]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pg = parseInt(btn.getAttribute('data-page'), 10);
      if (!Number.isFinite(pg)) return;
      goToPage(pg);
    });
  });
}

function renderGrid(list) {
  const grid = document.getElementById('grid');
  grid.innerHTML = '';

  if (!list.length) {
    grid.innerHTML = '<div class="empty">Нет объявлений по выбранным фильтрам.</div>';
    return;
  }

  for (const L of list) {
    const year = yearFromListing(L);
    const price = L.price_won != null ? nfWon.format(L.price_won) : '—';
    const km = L.mileage_km != null ? `${nfKm.format(L.mileage_km)} km` : '—';
    const title = [L.manufacturer, L.model_name].filter(Boolean).join(' ') || '—';
    const sub = [L.badge, L.badge_detail].filter(Boolean).join(' · ') || '';

    const article = document.createElement('article');
    article.className = 'card';
    article.innerHTML = `
      <div class="card__media">
        <img src="${L.photo_url || ''}" alt="" loading="lazy" width="400" height="250" onerror="this.style.opacity=0.35" />
        <div class="card__price">${price}</div>
      </div>
      <div class="card__body">
        <h3 class="card__title">${escapeHtml(title)}</h3>
        <p class="card__subtitle">${escapeHtml(sub)}</p>
        <dl class="card__meta">
          <div>
            <dt>Год</dt>
            <dd>${escapeHtml(year)}</dd>
          </div>
          <div>
            <dt>Пробег</dt>
            <dd>${escapeHtml(km)}</dd>
          </div>
        </dl>
        ${
          L.detail_url
            ? `<a class="card__link" href="${escapeAttr(L.detail_url)}" target="_blank" rel="noopener">Подробнее →</a>`
            : ''
        }
      </div>
    `;
    grid.appendChild(article);
  }
}

function renderCurrentPage() {
  const totalPages = Math.max(1, Math.ceil(filteredResults.length / PER_PAGE));
  if (currentPage > totalPages) currentPage = totalPages;
  if (currentPage < 1) currentPage = 1;

  const start = (currentPage - 1) * PER_PAGE;
  const slice = filteredResults.slice(start, start + PER_PAGE);
  renderGrid(slice);
  renderPagination();
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(s) {
  return String(s).replace(/"/g, '&quot;');
}

function formatDate(iso) {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    return d.toLocaleString('ru-RU', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

async function load() {
  initThemeToggle();

  const res = await fetch('/api/listings');
  const data = await res.json();
  all = Array.isArray(data.listings) ? data.listings : [];

  document.getElementById('statShown').textContent = all.length.toLocaleString('ru-RU');
  document.getElementById('statTotal').textContent =
    data.totalCount != null ? Number(data.totalCount).toLocaleString('ru-RU') : '—';
  document.getElementById('statUpdated').textContent = formatDate(
    data.lastUpdatedAt || data.firstFetchedAt
  );

  if (!all.length) {
    document.getElementById('filterResult').textContent =
      data.error || 'Нет данных. Запустите парсер (npm run scrape) или сервер с автообновлением.';
    filteredResults = [];
    renderGrid([]);
    document.getElementById('pagination').hidden = true;
    return;
  }

  buildFilterOptions();
  applyFilters();
}

load().catch((e) => {
  console.error(e);
  document.getElementById('grid').innerHTML =
    `<div class="empty">Ошибка загрузки: ${escapeHtml(e.message)}</div>`;
});
