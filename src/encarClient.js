const API_BASE = 'https://api.encar.com';
const IMAGE_HOST = 'https://ci.encar.com';

/**
 * @param {object} opts
 * @param {'general'|'premium'} [opts.listType] — обычные / премиум списки
 * @param {string} opts.query — выражение Ryvuss, напр. (And.Hidden.N._.CarType.Y.)
 * @param {string} [opts.sort] — ModifiedDate | PriceAsc | ...
 * @param {number} opts.page — с 1
 * @param {number} opts.limit — размер страницы
 */
export async function fetchCarList({
  listType = 'general',
  query,
  sort = 'ModifiedDate',
  page = 1,
  limit = 20,
}) {
  const path =
    listType === 'premium'
      ? '/search/car/list/premium'
      : '/search/car/list/general';
  const from = (page - 1) * limit;
  const sr = `|${sort}|${from}|${limit}`;
  const params = new URLSearchParams({
    count: 'true',
    q: query,
    sr,
  });
  const url = `${API_BASE}${path}?${params.toString()}`;
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120',
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Encar API ${res.status}: ${text.slice(0, 500)}`);
  }
  return res.json();
}

export function buildPhotoUrl(item) {
  const first =
    Array.isArray(item.Photos) && item.Photos.length > 0
      ? item.Photos[0].location
      : null;
  if (first) return `${IMAGE_HOST}${first}`;
  if (item.Photo) return `${IMAGE_HOST}${item.Photo}001.jpg`;
  return null;
}

export function buildDetailUrl(encarId) {
  return `https://www.encar.com/dc/dc_cardetailview.do?carid=${encodeURIComponent(encarId)}`;
}

/**
 * Цена в API — в 만원 (1 ед. = 10 000 KRW)
 */
export function priceToWon(priceManwon) {
  if (priceManwon == null || Number.isNaN(Number(priceManwon))) return null;
  return Math.round(Number(priceManwon) * 10000);
}
