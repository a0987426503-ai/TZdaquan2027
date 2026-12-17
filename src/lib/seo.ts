import { SITE, type BrandFaq } from './ssot';

export interface BreadcrumbItem {
  name: string;
  href: string;
}

export function toAbsoluteUrl(pathname: string): string {
  if (pathname.startsWith('http://') || pathname.startsWith('https://')) {
    return pathname;
  }
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${SITE.siteUrl}${cleanPath}`;
}

export function buildWebSiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE.siteName,
    alternateName: SITE.domain,
    url: `${SITE.siteUrl}/`,
    description: SITE.description,
    inLanguage: SITE.language,
  };
}

export function buildOrganizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE.siteName,
    url: `${SITE.siteUrl}/`,
    logo: `${SITE.siteUrl}/logo.svg`,
    sameAs: [SITE.telegramUrl],
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'editorial and partnership',
      url: SITE.telegramUrl,
      identifier: SITE.telegramHandle,
    },
  };
}

export function buildBreadcrumbSchema(items: BreadcrumbItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: toAbsoluteUrl(item.href),
    })),
  };
}

export function buildFaqPageSchema(faqs: BrandFaq[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  };
}

export function buildWebPageSchema(opts: {
  title: string;
  description: string;
  pathname: string;
  type?: 'WebPage' | 'CollectionPage' | 'AboutPage' | 'TechArticle';
}) {
  return {
    '@context': 'https://schema.org',
    '@type': opts.type || 'WebPage',
    name: opts.title,
    description: opts.description,
    url: toAbsoluteUrl(opts.pathname),
    inLanguage: SITE.language,
    isPartOf: {
      '@type': 'WebSite',
      name: SITE.siteName,
      url: `${SITE.siteUrl}/`,
    },
  };
}
