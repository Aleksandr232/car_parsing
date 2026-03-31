import { runScrape } from './scrape.js';

runScrape().catch((e) => {
  console.error(e);
  process.exit(1);
});
