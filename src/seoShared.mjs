export function trimTrailingSlash(value) {
  return value.replace(/\/+$/, '');
}

export function trimSlashes(value) {
  return value.replace(/^\/+|\/+$/g, '');
}

export function getAbsoluteUrl(config, pageOrPath = '/') {
  const pathValue = typeof pageOrPath === 'string' ? pageOrPath : pageOrPath.path;
  const normalizedPath = pathValue === '/' ? '' : `${trimSlashes(pathValue)}/`;
  return `${trimTrailingSlash(config.siteUrl)}${config.basePath}${normalizedPath}`;
}

export function getAssetUrl(config, assetPath) {
  return `${trimTrailingSlash(config.siteUrl)}${config.basePath}${trimSlashes(assetPath)}`;
}

export function buildPageSchema(config, page) {
  const common = {
    '@context': 'https://schema.org',
    '@type': page.schemaType,
    name: page.content?.h1 || page.title,
    description: page.description,
    url: getAbsoluteUrl(config, page),
    image: getAssetUrl(config, config.ogImage),
    inLanguage: config.defaultLocale,
  };

  if (page.schemaType === 'WebApplication') {
    return {
      ...common,
      applicationCategory: 'EducationalApplication',
      operatingSystem: 'Any',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
      featureList: page.content?.benefits || undefined,
    };
  }

  if (page.schemaType === 'LearningResource') {
    return {
      ...common,
      learningResourceType: page.content?.learningResourceType || '法語課程',
      educationalLevel: page.content?.courseLevel,
      teaches: page.content?.intro,
      provider: {
        '@type': 'Organization',
        name: config.siteName,
        url: getAbsoluteUrl(config, '/'),
      },
      isPartOf: {
        '@type': 'WebSite',
        name: config.siteName,
        url: getAbsoluteUrl(config, '/'),
      },
    };
  }

  return {
    ...common,
    isPartOf: {
      '@type': 'WebSite',
      name: config.siteName,
      url: getAbsoluteUrl(config, '/'),
    },
  };
}

export function buildBreadcrumbSchema(config, page) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: page.breadcrumb.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: getAbsoluteUrl(config, item.path),
    })),
  };
}

export function getGuidePages(config, currentPage) {
  return config.pages.filter((page) => page.index !== false && page.guide !== false && page.id !== currentPage);
}
