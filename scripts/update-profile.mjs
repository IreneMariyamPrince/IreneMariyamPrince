import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { renderProfile } from './render-profile.mjs';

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

async function searchCount(endpoint, qualifiers) {
  const result = await request(`${api}/search/${endpoint}?q=${encodeURIComponent(`author:${username} is:public ${qualifiers}`)}&per_page=1`);
  if (result.incomplete_results || !Number.isInteger(result.total_count)) throw new Error(`Incomplete ${endpoint} search.`);
  return result.total_count;
}
const mergedPublicPullRequests = await searchCount('issues', 'is:pr is:merged');
const publicPullRequests = await searchCount('issues', 'is:pr');
const publicIssues = await searchCount('issues', 'is:issue');
const publicCommits = await searchCount('commits', '');
const earnedStars = repos.filter(repo => !repo.fork).reduce((sum, repo) => sum + repo.stargazers_count, 0);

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
  github: ['github'],
};
for (const [group, ids] of Object.entries(iconGroups)) {
  const iconSvg = await request(`https://skillicons.dev/icons?i=${ids.join(',')}&theme=dark&perline=9`, 'text');
  if (!iconSvg.includes('<svg')) throw new Error(`Invalid skill icons for ${group}`);
  await writeFile(path.join(assets, `skills-${group}.svg`), iconSvg.replace(/[ \t]+$/gm, '').trim() + '\n');
}

const fetchedAt = new Date().toISOString();
const dateLabel = fetchedAt.slice(0, 10);
const data = {
  username, fetchedAt,
  sources: { account: `${api}/users/${username}`, repositories: `${api}/users/${username}/repos`, contributions: contributionsUrl, mergedPullRequests: 'GitHub public issue search: author:IreneMariyamPrince is:public is:pr is:merged', publicPullRequests: 'GitHub public issue search: author:IreneMariyamPrince is:public is:pr', publicIssues: 'GitHub public issue search: author:IreneMariyamPrince is:public is:issue', publicCommits: 'GitHub commit search: author:IreneMariyamPrince is:public (default branches)', achievements: `https://github.com/${username}?tab=achievements` },
  account: { publicRepositories: profile.public_repos, followers: profile.followers, following: profile.following, createdAt: profile.created_at },
  publicStats: { earnedStars, publicCommits, publicPullRequests, publicIssues },
  mergedPublicPullRequests,
  calendar: { from: days[0].date, to: days.at(-1).date, totalContributions, activeDays, days },
  languages: { scope: 'Code bytes reported by GitHub for owned public repositories, excluding forks and the profile repository.', repositoryCount: owned.length, bytes: languageBytes },
  achievements,
};
await writeFile(path.join(root, 'profile-data.json'), JSON.stringify(data, null, 2) + '\n');

await renderProfile(data, assets);
console.log(JSON.stringify({ updated: dateLabel, contributions: totalContributions, ...data.publicStats, mergedPublicPullRequests, monthlyDataVerified: true }, null, 2));
