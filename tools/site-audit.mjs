// Summarize saved public HTML responses. Never import or run remote scripts.
import { chromium } from 'playwright';
import { gunzipSync } from 'node:zlib';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { root, sha256 } from './qoder-source.mjs';
const base = resolve(process.argv[2] || '.references/v1');
const read = (name) => readFileSync(join(base, name), 'utf8');
const inputs = readdirSync(join(base, 'pages'))
  .filter((n) => n.endsWith('.json'))
  .map((n) => JSON.parse(read(`pages/${n}`)))
  .sort((a, b) => a.url.localeCompare(b.url, 'en'));
const maps = Object.fromEntries(
  readdirSync(base)
    .filter((n) => n.endsWith('-sitemap.xml') && !n.startsWith('forum.'))
    .map((n) => {
      const xml = read(n);
      return [n.split('-sitemap')[0], [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1])];
    })
);
const wanted = {
  'qoder.com/': ['FullHeader_fullHeader', 'HeroSection_heroTitle'],
  'qoder.com/zh/about-us': ['about-us_title'],
  'qoder.com/zh/voice': ['PageTitle_title', 'RightPanelContent_description'],
  'qoder.com/zh/qoder': ['QoderHero_title', 'QoderHero_description', 'Button_btn'],
  'qoder.com/zh/security': ['PageTitle_title', 'ProductStatsFeatures_card'],
  'qoder.com/zh/partners': ['PartnerHeroSection_title', 'PartnerHeroSection_formTitle'],
  'qoder.com/zh/privacy-policy': ['privacy-policy_productServiceContainer', 'h1'],
  'qoder.com/zh/product-service': ['product-service_productServiceContainer', 'h1'],
  'qoder.cn/ambassdors': ['AmbassadorContent_hero', 'h1'],
  'qoder.cn/landing': ['LandingContent_heroTitle', 'LandingContent_featureCard'],
  'qoder.cn/agent-sdk': ['AgentSdkHero_title', 'ThreePathsTable_tableCard', 'ThreePathsTable_cell'],
  'qoder.cn/cli': ['PlatformInstallCommands_commandBlock', 'PlatformInstallCommands_commandText'],
  'qoder.cn/cloud-agents': ['SDKPanel_card', 'SDKPanel_commandBlock'],
  'qoder.cn/download': ['PageTitle_title', 'download_sectionTitle', 'DownloadCard_downloadCardLeftTitle'],
  'qoder.cn/enterprise': ['EnterpriseCapabilities_card', 'EnterpriseCapabilities_cardTitle'],
  'qoder.cn/ide': ['PageTitle_title', 'PageTitle_subtitle', 'ProductStatsFeatures_card'],
  'qoder.cn/jetbrains': ['RightPanelContent_title', 'RightPanelContent_description'],
  'qoder.cn/marketplace': ['SkillsHeroSection_title', 'SearchAutocomplete_input', 'CatalogSection_grid'],
  'qoder.cn/mobile': ['MobileFeatures_card', 'SectionHeader_title'],
  'qoder.cn/qoder': ['QoderHero_title', 'QoderHero_description'],
  'qoder.cn/qoderwake': ['HeroSection_title', 'HeroSection_subtitle'],
  'qoder.cn/security': ['PageTitle_title', 'ProductStatsFeatures_card'],
  'qoder.cn/voice': ['PageTitle_title', 'RightPanelContent_description'],
  'docs.qoder.cn/getting-started/individual-edition-quick-start': [
    '.page-title',
    '.adoc-search-trigger',
    '.adoc-mdx-content',
  ],
  'changelog.qoder.cn/app': ['.changelog-page', '.adoc-search-trigger'],
  'forum.qoder.com/': ['.container', 'h3'],
  'qoder.com/zh': ['FullHeader_fullHeader', 'HeroSection_heroTitle', 'HeroSection_heroDescription'],
  'qoder.cn/': ['FullHeader_cnFullHeader', 'HeroSection_heroTitle'],
  'qoder.com/zh/ide': ['PageTitle_title', 'PageTitle_subtitle', 'ProductStatsFeatures_card'],
  'qoder.com/zh/cli': [
    'PlatformInstallCommands_commandBlock',
    'PlatformInstallCommands_commandText',
    'PlatformInstallCommands_copyBtn',
  ],
  'qoder.com/zh/jetbrains': ['RightPanelContent_title', 'RightPanelContent_description'],
  'qoder.com/zh/download': [
    'download_sectionTitle',
    'DownloadCard_downloadCard',
    'DownloadCard_downloadCardLeftTitle',
    'DownloadCard_downloadCardLeftDesc',
  ],
  'qoder.com/zh/agent-sdk': ['ThreePathsTable_tableCard', 'ThreePathsTable_colHead', 'ThreePathsTable_cell'],
  'qoder.com/zh/marketplace': [
    'SkillsHeroSection_title',
    'SearchAutocomplete_inputWrapper',
    'SearchAutocomplete_input',
    'CatalogSection_grid',
  ],
  'qoder.com/zh/enterprise': [
    'EnterpriseCapabilities_card',
    'EnterpriseCapabilities_cardTitle',
    'EnterpriseCapabilities_cardDesc',
  ],
  'qoder.com/zh/contact-sales': ['Input_input', 'ContactSalesCard_contactSalesCard'],
  'qoder.com/zh/cloud-agents': ['SDKPanel_card', 'SDKPanel_commandBlock'],
  'qoder.com/zh/mobile': ['MobileFeatures_card', 'SectionHeader_title'],
  'qoder.com/zh/qoderwake': ['HeroSection_title', 'HeroSection_subtitle'],
  'docs.qoder.com/zh/quick-start': ['.page-title', '.adoc-search-trigger', '.adoc-mdx-content'],
  'blog.qoder.com/zh': ['.qb-card', '.adoc-search-trigger'],
  'changelog.qoder.com/zh/app': ['.changelog-page', '.adoc-search-trigger'],
};
const entries = [],
  styles = new Map(),
  groups = new Map(),
  totals = {},
  examples = [];
for (const { url, status, key, end, sha256: hash } of inputs) {
  const { host } = new URL(url);
  const group = (totals[host] ??= {
    mapped: maps[host]?.length || 0,
    mappedRead: 0,
    read: 0,
    excluded: 0,
    missing: 0,
  });
  const inMap = maps[host]?.includes(url) || false;
  if (!key) {
    group[status === 'excluded' ? 'excluded' : 'missing']++;
    entries.push({ url, status, inMap });
    continue;
  }
  const data = gunzipSync(readFileSync(join(base, 'pages', key + '.html.gz')));
  if (sha256(data) !== hash) throw Error('Cache changed: ' + url);
  const body = data.toString().replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  if (!/<html\b/i.test(body)) throw Error('Not HTML: ' + url);
  const links = [
    ...new Set(
      [...body.matchAll(/<link [^>]*href="([^"<>]+\.css(?:\?[^"<>]*)?)"/g)].map(
        (m) => new URL(m[1].replaceAll('&amp;', '&'), end || url).href
      )
    ),
  ];
  const ids = links.map((href) => {
    if (!styles.has(href)) {
      const css = read(`css/${sha256(href).slice(0, 18)}.css`);
      styles.set(href, { id: styles.size, href, sha256: sha256(css), css });
    }
    return styles.get(href).id;
  });
  const shape = ids.join(',');
  if (!groups.has(shape)) groups.set(shape, { id: groups.size, sheets: ids, count: 0, example: url });
  const template = groups.get(shape);
  template.count++;
  group.read++;
  if (inMap) group.mappedRead++;
  entries.push({ url, end, sha256: hash, group: template.id, inMap });
  const names = wanted[url.slice(8)];
  if (names) examples.push({ url, body, names });
}
const samples = [];
const browser = await chromium.launch({ channel: 'chromium' });
try {
  const page = await browser.newPage({ javaScriptEnabled: false, reducedMotion: 'reduce' });
  const css = new Map([...styles.values()].map((s) => [s.href, s.css]));
  for (const { url, body, names } of examples) {
    await page.unrouteAll();
    await page.route('**/*', (route) => {
      const req = route.request();
      if (req.isNavigationRequest() && req.url() === url)
        return route.fulfill({ body, contentType: 'text/html; charset=utf-8' });
      if (req.resourceType() === 'stylesheet' && css.has(req.url()))
        return route.fulfill({ body: css.get(req.url()), contentType: 'text/css' });
      return route.abort();
    });
    await page.goto(url);
    const sizes = {};
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      sizes[width] = await page.evaluate((names) => {
        const result = {};
        for (const name of names) {
          const selector = name.startsWith('.') || /^h[1-6]$/.test(name) ? name : `[class*="${name}__"]`;
          const el = document.querySelector(selector);
          if (!el) throw Error(location.href + ' missing ' + name);
          const style = getComputedStyle(el);
          result[name] = Object.fromEntries(
            [
              'fontSize',
              'lineHeight',
              'fontWeight',
              'padding',
              'gap',
              'borderRadius',
              'maxWidth',
              'minHeight',
              'color',
              'backgroundColor',
              'borderTopColor',
              'display',
            ].map((k) => [k, style[k]])
          );
        }
        return result;
      }, names);
    }
    samples.push({ url, sizes });
  }
} finally {
  await browser.close();
}
const sampledGroups = new Set(samples.map((s) => entries.find((e) => e.url === s.url).group));
for (const group of groups.values()) group.measured = sampledGroups.has(group.id);
const audit = {
  date: process.env.QDK_AUDIT_DATE || new Date().toISOString().slice(0, 10),
  totals,
  finalUrls: new Set(entries.filter((e) => e.sha256).map((e) => (e.end || e.url).replace(/\/$/, ''))).size,
  groups: [...groups.values()],
  styles: [...styles.values()].map(({ css, ...info }) => info),
  entries,
};
if (samples.length !== Object.keys(wanted).length) throw Error('Missing page');
writeFileSync(join(root, 'source-evidence/site-index.json'), JSON.stringify(audit) + '\n');
writeFileSync(join(root, 'source-evidence/site-styles.json'), JSON.stringify(samples, null, 2) + '\n');
console.log(totals, styles.size, groups.size, entries.length, audit.finalUrls, samples.length, sampledGroups.size);
