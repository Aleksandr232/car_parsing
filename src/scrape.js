import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import {
  fetchCarList,
  buildPhotoUrl,
  buildDetailUrl,
  priceToWon,
} from './encarClient.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const OUTPUT_PATH = path.resolve(
  process.env.OUTPUT_PATH ||
    path.join(__dirname, '..', 'data', 'listings.json')
);

const QUERY =
  process.env.ENCAR_QUERY || '(And.Hidden.N._.CarType.Y.)';
const SORT = process.env.ENCAR_SORT || 'ModifiedDate';
const PAGE_SIZE = Math.min(
  100,
  Math.max(1, Number(process.env.ENCAR_PAGE_SIZE || 20))
);
const MAX_PAGES = Math.max(1, Number(process.env.ENCAR_MAX_PAGES || 5));
const SAVE_EACH_PAGE =
  String(process.env.SAVE_EACH_PAGE ?? 'true').toLowerCase() !== 'false';

function mapItem(item) {
  const encarId = String(item.Id);
  return {
    encar_id: encarId,
    manufacturer: item.Manufacturer ?? null,
    model_name: item.Model ?? null,
    badge: item.Badge ?? null,
    badge_detail: item.BadgeDetail ?? null,
    year_code: item.Year != null ? Number(item.Year) : null,
    form_year: item.FormYear ?? null,
    mileage_km: item.Mileage != null ? Number(item.Mileage) : null,
    price_manwon: item.Price != null ? Number(item.Price) : null,
    price_won: priceToWon(item.Price),
    fuel_type: item.FuelType ?? null,
    region: item.OfficeCityState ?? null,
    sell_type: item.SellType ?? null,
    photo_url: buildPhotoUrl(item),
    detail_url: buildDetailUrl(encarId),
    raw: item,
  };
}

async function readExistingPayload() {
  try {
    const raw = await fs.readFile(OUTPUT_PATH, 'utf8');
    const data = JSON.parse(raw);
    if (data && Array.isArray(data.listings)) return data;
  } catch (e) {
    if (e.code !== 'ENOENT') console.warn('Не удалось прочитать старый JSON:', e.message);
  }
  return null;
}

function mergeListings(existing, incoming) {
  const map = new Map();
  for (const row of existing) {
    if (row?.encar_id) map.set(row.encar_id, row);
  }
  for (const row of incoming) {
    map.set(row.encar_id, row);
  }
  return [...map.values()].sort(
    (a, b) => Number(b.encar_id) - Number(a.encar_id)
  );
}

export async function writeJsonAtomic(filePath, obj) {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  const tmp = `${filePath}.${process.pid}.tmp`;
  const text = JSON.stringify(obj, null, 2);
  await fs.writeFile(tmp, text, 'utf8');
  await fs.rename(tmp, filePath);
}

/**
 * Полная выгрузка и сохранение в JSON.
 * @param {{ silent?: boolean }} [opts]
 */
export async function runScrape(opts = {}) {
  const { silent = false } = opts;
  const log = silent ? () => {} : console.log;

  const prev = await readExistingPayload();
  let merged = prev?.listings?.length ? [...prev.listings] : [];
  let totalCount = prev?.totalCount ?? 0;
  const firstFetchedAt = prev?.firstFetchedAt || new Date().toISOString();

  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const data = await fetchCarList({
      query: QUERY,
      sort: SORT,
      page,
      limit: PAGE_SIZE,
    });
    const list = data.SearchResults || [];
    totalCount = data.Count ?? totalCount;
    log(
      `Стр. ${page}/${MAX_PAGES}: получено ${list.length}, всего по запросу: ${totalCount}`
    );
    const pageItems = list.map(mapItem);
    merged = mergeListings(merged, pageItems);

    const payload = {
      firstFetchedAt,
      lastUpdatedAt: new Date().toISOString(),
      query: QUERY,
      sort: SORT,
      totalCount,
      count: merged.length,
      listings: merged,
    };

    if (SAVE_EACH_PAGE) {
      await writeJsonAtomic(OUTPUT_PATH, payload);
      log(`  → записано в JSON: ${merged.length} объявлений`);
    }

    if (list.length < PAGE_SIZE) break;
  }

  if (!SAVE_EACH_PAGE) {
    const payload = {
      firstFetchedAt,
      lastUpdatedAt: new Date().toISOString(),
      query: QUERY,
      sort: SORT,
      totalCount,
      count: merged.length,
      listings: merged,
    };
    await writeJsonAtomic(OUTPUT_PATH, payload);
  }

  log(`Готово: ${OUTPUT_PATH} (${merged.length} объявлений в файле)`);
  return { count: merged.length, path: OUTPUT_PATH };
}
