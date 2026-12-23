import fs from 'node:fs/promises';
import path from 'node:path';
import Parser from 'rss-parser';

const parser = new Parser({
  timeout: 15000,
  headers: {
    'User-Agent': 'YankeesNewsHubBot/1.0 (+https://example.com)',
  },
});

// 取得元（利用規約やRSSの有効性は運用前にご確認ください）
const FEEDS = [
  {
    source: 'MLB.com (Yankees)',
    category: '公式ニュース',
    url: 'https://www.mlb.com/yankees/feeds/news/rss.xml',
  },
  {
    source: 'MLB Trade Rumors (Yankees)',
    category: '移籍・噂',
    url: 'https://www.mlbtraderumors.com/new-york-yankees/feed',
  },
];

async function main() {
  const articles = [];

  for (const feedInfo of FEEDS) {
    try {
      const feed = await parser.parseURL(feedInfo.url);
      const items = (feed.items || []).slice(0, 10).map((item) => ({
        title: item.title?.trim() || '無題',
        link: item.link || '',
        source: feedInfo.source,
        category: feedInfo.category,
        pubDate: item.isoDate || item.pubDate || new Date().toISOString(),
        // 本文全文は転載せず、短い抜粋または空欄にとどめる
        snippet: (item.contentSnippet || '').replace(/\s+/g, ' ').slice(0, 120),
      }));
      articles.push(...items);
      console.log(`OK: ${feedInfo.source} (${items.length} items)`);
    } catch (err) {
      console.error(`FAIL: ${feedInfo.source}`, err.message);
    }
  }

  // 新しい順に並び替え、重複リンクを除去
  const seen = new Set();
  const deduped = articles
    .filter((a) => a.link && !seen.has(a.link) && seen.add(a.link))
    .sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate))
    .slice(0, 30);

  const output = {
    updatedAt: new Date().toISOString(),
    articles: deduped,
  };

  const outPath = path.join(process.cwd(), 'data', 'news.json');
  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, JSON.stringify(output, null, 2), 'utf-8');
  console.log(`Saved ${deduped.length} articles to ${outPath}`);
}

main();
