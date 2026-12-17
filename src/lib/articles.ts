import { getCollection } from 'astro:content';
import plan200 from '../data/articles-plan-200.json';

export interface PlannedArticle {
  id: string;
  batch: 1 | 2 | 3 | 4;
  pillar: 'core-decision' | 'tech-clients' | 'vpn-risk';
  pillarLabel: string;
  cluster: string;
  intent: string;
  primaryKeyword: string;
  slug: string;
  targetUrl: string;
  title: string;
  relatedBrands: string[];
  status: 'planned' | 'draft' | 'published';
}

export const PLANNED_ARTICLES = plan200.articles as PlannedArticle[];
export const PLAN_META = plan200.meta;

export async function getPublishedArticles() {
  try {
    const entries = await getCollection('articles', ({ data }) => !data.draft);
    return entries.sort((a, b) => a.data.articleId.localeCompare(b.data.articleId));
  } catch {
    return [];
  }
}

export async function getArticleInventoryStats() {
  const published = await getPublishedArticles();
  const publishedIds = new Set(published.map((e) => e.data.articleId));
  const items = PLANNED_ARTICLES.map((item) => ({
    ...item,
    status: publishedIds.has(item.id) ? ('published' as const) : item.status,
  }));

  const byBatch = [1, 2, 3, 4].map((b) => {
    const batchItems = items.filter((i) => i.batch === b);
    const pubCount = batchItems.filter((i) => i.status === 'published').length;
    return {
      batch: b,
      target: batchItems.length,
      published: pubCount,
      planned: batchItems.length - pubCount,
    };
  });

  return {
    plannedTotal: items.length,
    publishedTotal: published.length,
    draftTotal: 0,
    byBatch,
    items,
  };
}
