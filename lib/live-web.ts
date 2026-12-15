import type { SourceItem } from './types';

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .trim();
}

function buildNewsQuery(rawPrompt: string): string {
  const cleaned = rawPrompt
    .replace(/\b(aaj\s+ki|today'?s?|latest|top|news|headlines|batao|give\s+me|what\s+is|breaking|updates|briefing)\b/gi, ' ')
    .replace(/[^\w\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length >= 2 ? cleaned : 'Tech AI India';
}

export async function fetchLiveNewsAndWeb(rawPrompt: string): Promise<{
  sources: SourceItem[];
  contextText: string;
}> {
  const query = buildNewsQuery(rawPrompt);
  const rssUrl =
    query.toLowerCase() === 'top' || query.length < 2
      ? 'https://news.google.com/rss?hl=en-IN&gl=IN&ceid=IN:en'
      : `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-IN&gl=IN&ceid=IN:en`;

  const res = await fetch(rssUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) KovaAssistant/1.0',
    },
    signal: AbortSignal.timeout(4000),
  });

  if (!res.ok) {
    throw new Error(`Live news feed returned ${res.status}`);
  }

  const xml = await res.text();
  const items: Array<{ title: string; url: string; pubDate: string; source: string }> = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  let match: RegExpExecArray | null;

  while ((match = itemRegex.exec(xml)) !== null && items.length < 8) {
    const block = match[1];
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
    const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/);
    const dateMatch = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
    const srcMatch = block.match(/<source[^>]*>([\s\S]*?)<\/source>/);

    const title = titleMatch ? decodeXmlEntities(titleMatch[1]) : '';
    const url = linkMatch ? decodeXmlEntities(linkMatch[1]) : '';
    const pubDate = dateMatch ? decodeXmlEntities(dateMatch[1]) : '';
    const source = srcMatch ? decodeXmlEntities(srcMatch[1]) : 'News';

    if (title && url.startsWith('http')) {
      items.push({ title, url, pubDate, source });
    }
  }

  const sources: SourceItem[] = items.map((item) => ({
    title: item.title,
    url: item.url,
  }));

  const contextText = items
    .slice(0, 4)
    .map((item, idx) => `${idx + 1}. [${item.source}] ${item.title}`)
    .join('\n');

  return { sources, contextText };
}

export async function fetchUrlContent(urlRaw: string): Promise<{
  url: string;
  title: string;
  text: string;
}> {
  const url = urlRaw.trim();
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) KovaAssistant/1.0',
    },
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch URL (${res.status})`);
  }
  const html = await res.text();
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeXmlEntities(titleMatch[1]) : url;

  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    url,
    title,
    text: stripped.slice(0, 12000),
  };
}
