import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const assets = path.join(root, 'assets');
const username = 'IreneMariyamPrince';
const api = 'https://api.github.com';
await mkdir(assets, { recursive: true });

async function request(url, format = 'json') {
  const headers = { 'User-Agent': 'IreneMariyamPrince-Profile', Accept: 'application/vnd.github+json' };
  if (url.startsWith(api) && process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  if (!url.startsWith(api)) delete headers.Accept;
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(45000) });
  if (!response.ok) throw new Error(`${response.status} while fetching ${url}`);
  return format === 'json' ? response.json() : format === 'text' ? response.text() : Buffer.from(await response.arrayBuffer());
}

const profile = await request(`${api}/users/${username}`);
const repos = [];
for (let page = 1; ; page++) {
  const batch = await request(`${api}/users/${username}/repos?per_page=100&type=owner&page=${page}`);
  repos.push(...batch);
  if (batch.length < 100) break;
}
const owned = repos.filter(repo => !repo.fork && repo.name.toLowerCase() !== username.toLowerCase());
const languageBytes = {};
for (const repo of owned) {
  const languages = await request(repo.languages_url);
  for (const [language, bytes] of Object.entries(languages)) languageBytes[language] = (languageBytes[language] || 0) + bytes;
}
if (!Object.keys(languageBytes).length) throw new Error('No language data returned.');

const contributionsUrl = `https://github.com/users/${username}/contributions`;
const calendarHtml = await request(contributionsUrl, 'text');
const tooltips = new Map();
for (const match of calendarHtml.matchAll(/<tool-tip\b([^>]*)>([\s\S]*?)<\/tool-tip>/g)) {
  const target = match[1].match(/\bfor="([^"]+)"/)?.[1];
  if (target) tooltips.set(target, match[2].replace(/<[^>]+>/g, '').trim());
}
const days = [];
for (const match of calendarHtml.matchAll(/<td\b([^>]*)>/g)) {
  const attrs = match[1];
  const date = attrs.match(/\bdata-date="([^"]+)"/)?.[1];
  if (!date) continue;
  const id = attrs.match(/\bid="([^"]+)"/)?.[1];
  const level = Number(attrs.match(/\bdata-level="([0-4])"/)?.[1]);
  const tooltip = tooltips.get(id);
  const countText = tooltip?.match(/^([\d,]+) contributions? on /)?.[1];
  const count = tooltip?.startsWith('No contributions on ') ? 0 : countText ? Number(countText.replaceAll(',', '')) : NaN;
  if (!Number.isFinite(count) || !Number.isInteger(level)) throw new Error(`Unrecognized contribution data for ${date}: ${tooltip}`);
  days.push({ date, count, level });
}
days.sort((a, b) => a.date.localeCompare(b.date));
if (days.length < 350 || new Set(days.map(day => day.date)).size !== days.length) throw new Error('Incomplete or duplicate contribution calendar.');
const totalContributions = days.reduce((sum, day) => sum + day.count, 0);
const activeDays = days.filter(day => day.count > 0).length;

const search = await request(`${api}/search/issues?q=${encodeURIComponent(`author:${username} is:pr is:merged`)}&per_page=1`);
if (search.incomplete_results) throw new Error('Incomplete public pull request search.');

const profileHtml = await request(`https://github.com/${username}`, 'text');
const achievements = [];
for (const match of profileHtml.matchAll(/<img\b([^>]*\balt="Achievement: [^"]+"[^>]*)>/g)) {
  const name = match[1].match(/\balt="Achievement: ([^"]+)"/)?.[1];
  const image = match[1].match(/\bsrc="([^"]+)"/)?.[1];
  if (!name || !image || achievements.some(item => item.name === name)) continue;
  const filename = `achievement-${name.toLowerCase().replaceAll(' ', '-')}.png`;
  await writeFile(path.join(assets, filename), await request(image, 'binary'));
  achievements.push({ name, image, file: `assets/${filename}` });
}
if (!achievements.length) throw new Error('No earned achievement images found.');

const iconGroups = {
  languages: ['ts', 'js', 'python', 'php', 'html', 'css', 'sass'],
  frontend: ['react', 'nextjs', 'vue', 'nuxtjs', 'angular', 'tailwind', 'bootstrap', 'materialui', 'redux'],
  backend: ['nodejs', 'express', 'nestjs', 'flask', 'laravel'],
  databases: ['mongodb', 'postgres', 'mysql', 'redis', 'prisma', 'firebase'],
  tools: ['git', 'github', 'docker', 'linux', 'nginx', 'vercel'],
};
for (const [group, ids] of Object.entries(iconGroups)) {
  const iconSvg = await request(`https://skillicons.dev/icons?i=${ids.join(',')}&theme=dark&perline=9`, 'text');
  if (!iconSvg.includes('<svg')) throw new Error(`Invalid skill icons for ${group}`);
  await writeFile(path.join(assets, `skills-${group}.svg`), iconSvg);
}

const fetchedAt = new Date().toISOString();
const dateLabel = fetchedAt.slice(0, 10);
const data = {
  username, fetchedAt,
  sources: { account: `${api}/users/${username}`, repositories: `${api}/users/${username}/repos`, contributions: contributionsUrl, mergedPullRequests: 'GitHub public issue search: author:IreneMariyamPrince is:pr is:merged', achievements: `https://github.com/${username}?tab=achievements` },
  account: { publicRepositories: profile.public_repos, followers: profile.followers, following: profile.following },
  mergedPublicPullRequests: search.total_count,
  calendar: { from: days[0].date, to: days.at(-1).date, totalContributions, activeDays, days },
  languages: { scope: 'Code bytes reported by GitHub for owned public repositories, excluding forks and the profile repository.', repositoryCount: owned.length, bytes: languageBytes },
  achievements,
};
await writeFile(path.join(root, 'profile-data.json'), JSON.stringify(data, null, 2) + '\n');

const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const number = value => value.toLocaleString('en-US');
const text = (x, y, content, cls = 'body', extra = '') => `<text x="${x}" y="${y}" class="${cls}" ${extra}>${esc(content)}</text>`;
const svg = (height, title, description, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${height}" viewBox="0 0 900 ${height}" role="img" aria-labelledby="title desc">
<title id="title">${esc(title)}</title><desc id="desc">${esc(description)}</desc>
<style>text{font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Arial,sans-serif}.heading{fill:#f1f5f9;font-size:24px;font-weight:700}.body{fill:#cbd5e1;font-size:13px}.small{fill:#94a3b8;font-size:11px}.value{fill:#5eead4;font-size:36px;font-weight:700}.label{fill:#cbd5e1;font-size:12px}.mono{fill:#5eead4;font-size:11px;letter-spacing:2px}</style>
<rect width="900" height="${height}" rx="18" fill="#0f172a"/><rect x=".5" y=".5" width="899" height="${height - 1}" rx="17.5" fill="none" stroke="#334155"/>
${body}</svg>\n`;

const range = `${days[0].date} to ${days.at(-1).date}`;
const metrics = [
  [totalContributions, 'Contributions', 'GitHub calendar · shown range'],
  [activeDays, 'Active days', 'Days with 1+ contributions'],
  [search.total_count, 'Merged pull requests', 'Public repositories · all time'],
  [profile.public_repos, 'Public repositories', 'Owned repositories + forks'],
];
let stats = text(32, 33, 'GITHUB / VERIFIED PUBLIC DATA', 'mono') + text(32, 70, 'Activity in numbers', 'heading') + text(32, 96, range, 'small');
metrics.forEach(([value, label, detail], i) => {
  const x = 32 + i * 215;
  stats += `<rect x="${x}" y="118" width="197" height="127" rx="12" fill="#172238"/>`;
  stats += text(x + 16, 165, number(value), 'value') + text(x + 16, 192, label, 'label') + text(x + 16, 218, detail, 'small');
});
stats += text(32, 275, `Source: GitHub calendar, REST API and public PR search · Updated ${dateLabel} UTC`, 'small');
await writeFile(path.join(assets, 'github-overview.svg'), svg(298, 'GitHub activity overview', metrics.map(m => `${m[1]}: ${m[0]}`).join('. '), stats));

const start = new Date(`${days[0].date}T00:00:00Z`);
start.setUTCDate(start.getUTCDate() - start.getUTCDay());
const colors = ['#1e293b', '#164e46', '#147d68', '#2cba91', '#5eead4'];
let heatmap = text(32, 38, 'A year of contributions', 'heading') + text(32, 64, `${number(totalContributions)} contributions across ${activeDays} active days · ${range}`, 'body');
const seenMonths = new Set();
for (const day of days) {
  const date = new Date(`${day.date}T00:00:00Z`);
  const offset = Math.round((date - start) / 86400000);
  const x = 61 + Math.floor(offset / 7) * 15;
  const y = 106 + date.getUTCDay() * 17;
  const month = day.date.slice(0, 7);
  if (!seenMonths.has(month)) {
    seenMonths.add(month);
    heatmap += text(x, 94, date.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }), 'small');
  }
  heatmap += `<rect x="${x}" y="${y}" width="11" height="13" rx="3" fill="${colors[day.level]}"><title>${day.date}: ${day.count} contributions</title></rect>`;
}
for (const [label, row] of [['Mon', 1], ['Wed', 3], ['Fri', 5]]) heatmap += text(23, 116 + row * 17, label, 'small');
heatmap += text(61, 251, 'Each square is one day. Colors follow GitHub contribution levels.', 'small');
heatmap += text(701, 251, 'Less', 'small');
colors.forEach((color, i) => { heatmap += `<rect x="${733 + i * 17}" y="240" width="12" height="12" rx="3" fill="${color}"/>`; });
heatmap += text(824, 251, 'More', 'small') + text(61, 279, `Source: publicly displayed GitHub contribution calendar · Updated ${dateLabel} UTC`, 'small');
await writeFile(path.join(assets, 'contributions.svg'), svg(303, 'GitHub contribution calendar', `Actual daily contributions from ${range}.`, heatmap));

const entries = Object.entries(languageBytes).sort((a, b) => b[1] - a[1]);
const totalBytes = entries.reduce((sum, [, bytes]) => sum + bytes, 0);
const plotted = entries.slice(0, 7);
if (entries.length > 7) plotted.push(['Other', entries.slice(7).reduce((sum, [, bytes]) => sum + bytes, 0)]);
const languageColors = { TypeScript: '#60a5fa', JavaScript: '#facc15', CSS: '#c084fc', SCSS: '#f472b6', HTML: '#fb923c', Python: '#5eead4', PHP: '#a5b4fc', Other: '#94a3b8' };
const langHeight = 150 + plotted.length * 42;
let languages = text(32, 38, 'Languages across public code', 'heading') + text(32, 64, `Aggregated from ${owned.length} owned public repositories · forks and profile repository excluded`, 'body');
plotted.forEach(([name, bytes], i) => {
  const y = 107 + i * 42;
  const share = bytes / totalBytes;
  languages += text(32, y + 5, name, 'body') + `<rect x="150" y="${y - 10}" width="555" height="15" rx="6" fill="#1e293b"/><rect x="150" y="${y - 10}" width="${(share * 555).toFixed(2)}" height="15" rx="6" fill="${languageColors[name] || '#38bdf8'}"/>`;
  languages += text(729, y + 3, `${(share * 100).toFixed(1)}%`, 'body') + text(860, y + 3, `${(bytes / 1000).toFixed(0)} kB`, 'small', 'text-anchor="end"');
});
languages += text(32, langHeight - 30, 'Percentages measure code bytes reported by GitHub for these public repositories.', 'small') + text(32, langHeight - 11, `Source: GitHub repository languages API · Updated ${dateLabel} UTC`, 'small');
await writeFile(path.join(assets, 'languages.svg'), svg(langHeight, 'Public repository language distribution', data.languages.scope, languages));

console.log(JSON.stringify({ updated: dateLabel, calendar: range, contributions: totalContributions, activeDays, publicRepositories: profile.public_repos, mergedPublicPullRequests: search.total_count, languageRepositories: owned.length, languages: Object.keys(languageBytes).length, achievements: achievements.map(item => item.name) }, null, 2));
