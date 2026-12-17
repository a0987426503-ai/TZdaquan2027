import siteConfig from '../data/site.json';
import rankingsLock from '../data/rankings.lock.json';
import huanqiutiSsot from '../data/huanqiuti-ssot.json';
import brandsPart1 from '../data/brands-part1.json';
import brandsPart2 from '../data/brands-part2.json';
import navigation from '../data/navigation.json';
import clientsProtocols from '../data/clients-protocols.json';
import homeFaqs from '../data/home-faqs.json';

export type PlanCycle = 'monthly' | 'annual' | 'onetime' | 'custom';

export interface BrandPlan {
  name: string;
  cycle: PlanCycle;
  priceCny: number;
  quotaGb: number;
  note: string;
}

export interface BrandFaq {
  q: string;
  a: string;
}

export interface BrandRecord {
  slug: string;
  name: string;
  rank: number;
  rankRule: string;
  isCoreFeatured: boolean;
  officialUrl: string | null;
  affiliateUrl: string;
  inviteCode: string;
  couponCode: string | null;
  lineType: string;
  protocols: string[];
  tagline: string;
  positioning: string;
  audienceTags: string[];
  summaryPoints: string[];
  cautionNotes: string[];
  plansSourceNote: string;
  plans: BrandPlan[];
  faqs: BrandFaq[];
}

export const SITE = siteConfig;
export const RANKINGS_LOCK = rankingsLock;
export const HUANQIUTI_SSOT = huanqiutiSsot;
export const NAVIGATION = navigation;
export const CLIENTS_PROTOCOLS = clientsProtocols;
export const HOME_FAQS = homeFaqs.homeFaqs;
export const FAQ_CENTER_EXTRAS = homeFaqs.faqCenterExtras;
export const HUANQIUTI_FAQS = homeFaqs.huanqiutiHubFaqs;

const rawBrands = [...brandsPart1, ...brandsPart2] as BrandRecord[];
const brandBySlugMap = new Map(rawBrands.map((b) => [b.slug, b]));

/**
 * Return all 20 active core brands strictly ordered by persisted rankings.lock.json.
 */
export const BRANDS: BrandRecord[] = rankingsLock.rankings.map((entry) => {
  const brand = brandBySlugMap.get(entry.slug);
  if (!brand) {
    throw new Error(`Missing brand in SSOT for locked rank #${entry.rank}: ${entry.slug}`);
  }
  if (brand.slug === 'huanqiuti') {
    // Enforce single source of truth from huanqiuti-ssot.json
    return {
      ...brand,
      rank: 1,
      isCoreFeatured: true,
      affiliateUrl: huanqiutiSsot.affiliateUrl,
      inviteCode: huanqiutiSsot.inviteCode,
      couponCode: huanqiutiSsot.couponCode,
      officialUrl: huanqiutiSsot.officialUrl,
      plans: huanqiutiSsot.plans.map((p) => ({
        name: p.name,
        cycle: p.cycle as PlanCycle,
        priceCny: p.priceCny,
        quotaGb: p.quotaGb,
        note: p.resetRule,
      })),
    };
  }
  return {
    ...brand,
    rank: entry.rank,
    rankRule: entry.rule,
    isCoreFeatured: entry.isCoreFeatured,
  };
});

export function getBrandBySlug(slug: string): BrandRecord | undefined {
  return BRANDS.find((b) => b.slug === slug);
}

export function getCycleLabel(cycle: PlanCycle): string {
  switch (cycle) {
    case 'monthly':
      return '月付';
    case 'annual':
      return '年付（按月重置）';
    case 'onetime':
      return '一次性不限时';
    case 'custom':
      return '年付弹性总量';
  }
}

export function getEffectiveUnitPrice(plan: BrandPlan): number {
  if (plan.cycle === 'annual') {
    return plan.priceCny / (plan.quotaGb * 12);
  }
  return plan.priceCny / plan.quotaGb;
}

export function getRankRuleLabel(rule: string): string {
  if (rule.startsWith('fixed_rank_')) return '固定排位';
  if (rule === 'persisted_random_4_to_6') return '4–6梯队锁定';
  return '10–20梯队锁定';
}

export interface FlatPlan extends BrandPlan {
  brandSlug: string;
  brandName: string;
  brandRank: number;
  affiliateUrl: string;
  couponCode: string | null;
  lineType: string;
  protocols: string[];
  unitPriceCnyPerGb: number;
}

export const ALL_PLANS: FlatPlan[] = BRANDS.flatMap((b) =>
  b.plans.map((p) => ({
    ...p,
    brandSlug: b.slug,
    brandName: b.name,
    brandRank: b.rank,
    affiliateUrl: b.affiliateUrl,
    couponCode: b.couponCode,
    lineType: b.lineType,
    protocols: b.protocols,
    unitPriceCnyPerGb: Number(getEffectiveUnitPrice(p).toFixed(3)),
  }))
);

export function getLowestMonthlyPlan(brand: BrandRecord): BrandPlan | null {
  const monthly = brand.plans.filter((p) => p.cycle === 'monthly');
  if (!monthly.length) return null;
  return [...monthly].sort((a, b) => a.priceCny - b.priceCny)[0];
}

export function getLowestPriceSummary(brand: BrandRecord): string {
  const monthly = getLowestMonthlyPlan(brand);
  if (monthly) {
    return `月付 ¥${monthly.priceCny} / ${monthly.quotaGb}GB 起`;
  }
  const sorted = [...brand.plans].sort((a, b) => a.priceCny - b.priceCny);
  const lowest = sorted[0];
  return lowest ? `${getCycleLabel(lowest.cycle)} ¥${lowest.priceCny}` : '详见套餐表';
}
