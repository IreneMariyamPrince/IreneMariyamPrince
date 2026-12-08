import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const fmt = value => value.toLocaleString('en-US');
const text = (x, y, value, cls = 'body', attributes = '') => `<text x="${x}" y="${y}" class="${cls}" ${attributes}>${esc(value)}</text>`;
const palette = { background: '#1c1d29', blue: '#589cff', cyan: '#00d9d8', purple: '#bd8bf2', muted: '#a0a8be' };
const card = (width, height, title, description, contents) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc"><title id="title">${esc(title)}</title><desc id="desc">${esc(description)}</desc><style>text{font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Arial,sans-serif}.heading{font-size:24px;fill:${palette.blue};font-weight:500}.body{font-size:15px;fill:${palette.cyan}}.small{font-size:11px;fill:${palette.muted}}.axis{font-size:10px;fill:${palette.cyan}}.value{font-size:26px;fill:${palette.purple};font-weight:600}</style><rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="7" fill="${palette.background}" stroke="#353747"/>${contents}</svg>\n`;

export async function renderProfile(data, assets) {
  const { calendar, account, publicStats } = data;
  const dateLabel = data.fetchedAt.slice(0, 10);
  const range = `${calendar.from} to ${calendar.to}`;
  const months = new Map();
  for (const day of calendar.days) months.set(day.date.slice(0, 7), (months.get(day.date.slice(0, 7)) || 0) + day.count);
  const monthly = [...months.entries()];
  if (monthly.reduce((sum, [, count]) => sum + count, 0) !== calendar.totalContributions) throw new Error('Monthly totals do not match calendar.');

  // The area chart joins actual monthly totals with straight segments.
  const plot = { x: 400, y: 76, width: 438, height: 136 };
  const tick = Math.max(1, Math.ceil(Math.max(...monthly.map(([, count]) => count)) / 4 / 50) * 50);
  const maximum = tick * 4;
  const points = monthly.map(([, count], i) => [plot.x + i * plot.width / (monthly.length - 1), plot.y + plot.height - count / maximum * plot.height]);
  let performance = text(28, 43, data.username, 'heading');
  const joined = new Date(account.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const items = [
    [`${fmt(calendar.totalContributions)} contributions in the shown period`, 'commit'],
    [`${account.publicRepositories} public repositories`, 'repo'],
    [`Joined GitHub ${joined}`, 'clock'],
    ['irenemariyamprince@gmail.com', 'mail'],
  ];
  const icon = (kind, x, y) => {
    const paths = {
      commit: '<path d="M0 8h5m6 0h5"/><circle cx="8" cy="8" r="3"/>',
      repo: '<rect x="3" y="1" width="11" height="13" rx="1"/><path d="M3 11h11M6 1v10M6 14v2l2-1 2 1v-2"/>',
      clock: '<circle cx="8" cy="8" r="7"/><path d="M8 3v5l3 2"/>',
      mail: '<rect x="1" y="3" width="14" height="10" rx="1"/><path d="m1 4 7 5 7-5"/>',
    };
    return `<g transform="translate(${x},${y})" fill="none" stroke="${palette.purple}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${paths[kind]}</g>`;
  };
  items.forEach(([label, kind], i) => { performance += icon(kind, 29, 78 + i * 32) + text(54, 91 + i * 32, label, 'body'); });
  performance += text(plot.x, 48, 'Monthly contributions', 'axis');
  for (let i = 0; i <= 4; i++) {
    const y = plot.y + plot.height - i / 4 * plot.height;
    performance += `<path d="M${plot.x} ${y}H${plot.x + plot.width}" stroke="#343747" stroke-dasharray="3 5"/>` + text(850, y + 3, fmt(tick * i), 'axis');
  }
  const coordinates = points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' L');
  performance += `<path d="M${plot.x},${plot.y + plot.height} L${coordinates} L${plot.x + plot.width},${plot.y + plot.height}Z" fill="${palette.purple}" opacity=".96"/><path d="M${plot.x},${plot.y + plot.height}H${plot.x + plot.width}" stroke="${palette.cyan}"/>`;
  monthly.forEach(([month, count], i) => {
    performance += `<circle cx="${points[i][0]}" cy="${points[i][1]}" r="2" fill="${palette.purple}"><title>${month}: ${count} contributions</title></circle>`;
    if (i % 2 === 0 || i === monthly.length - 1) {
      const label = new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });
      performance += text(points[i][0], 230, label, 'axis', 'text-anchor="middle"');
    }
  });
  performance += text(28, 252, `Calendar: ${range} · First and last months may be partial`, 'small') + text(28, 271, `Source: publicly displayed GitHub calendar and REST API · Updated ${dateLabel} UTC`, 'small');
  await writeFile(path.join(assets, 'github-performance.svg'), card(900, 290, 'GitHub performance', `${calendar.totalContributions} contributions. Monthly totals: ${monthly.map(([month, count]) => `${month}: ${count}`).join('; ')}.`, performance));

  const githubSvg = await readFile(path.join(assets, 'skills-github.svg'), 'utf8');
  const githubViewBox = githubSvg.match(/viewBox="([^"]+)"/)?.[1];
  if (!githubViewBox) throw new Error('GitHub icon viewBox missing.');
  const githubInner = githubSvg.slice(githubSvg.indexOf('>') + 1, githubSvg.lastIndexOf('</svg>'));
  let stats = text(25, 41, 'Stats', 'heading') + text(25, 63, 'Public GitHub activity', 'small');
  const rows = [
    ['Stars earned', publicStats.earnedStars],
    ['Public commits', publicStats.publicCommits],
    ['Public PRs', publicStats.publicPullRequests],
    ['Merged PRs', data.mergedPublicPullRequests],
    ['Public issues', publicStats.publicIssues],
  ];
  rows.forEach(([label, value], i) => {
    const y = 102 + i * 29;
    stats += `<circle cx="32" cy="${y - 5}" r="3.5" fill="none" stroke="${palette.purple}" stroke-width="1.5"/>` + text(47, y, `${label}:`, 'body') + text(225, y, fmt(value), 'body', 'text-anchor="end"');
  });
  stats += `<circle cx="337" cy="157" r="66" fill="${palette.purple}"/><svg x="291" y="111" width="92" height="92" viewBox="${githubViewBox}">${githubInner}</svg>`;
  stats += text(25, 257, 'Commits, PRs and issues: public search · all time', 'small') + text(25, 277, `Stars: owned public repos · Updated ${dateLabel} UTC`, 'small');
  await writeFile(path.join(assets, 'github-stats.svg'), card(444, 300, 'Public GitHub statistics', rows.map(([label, value]) => `${label}: ${value}`).join('. '), stats));

  const entries = Object.entries(data.languages.bytes).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((sum, [, bytes]) => sum + bytes, 0);
  const slices = entries.slice(0, 5);
  if (entries.length > 5) slices.push(['Other', entries.slice(5).reduce((sum, [, bytes]) => sum + bytes, 0)]);
  const languageColors = { JavaScript: '#f6df4c', TypeScript: '#398cd5', CSS: '#8060d7', SCSS: '#d971aa', HTML: '#ed6336', Python: '#48bda6', PHP: '#717eb3', Other: '#46b994' };
  const circumference = 2 * Math.PI * 69;
  let offset = 0;
  let languages = text(25, 41, 'Top languages', 'heading') + text(25, 63, 'Share of public code bytes', 'small');
  slices.forEach(([name, bytes], i) => {
    const color = languageColors[name] || '#49b3bc';
    const length = bytes / total * circumference;
    languages += `<circle cx="330" cy="151" r="69" fill="none" stroke="${color}" stroke-width="26" stroke-dasharray="${length} ${circumference - length}" stroke-dashoffset="${-offset}" transform="rotate(-90 330 151)"><title>${esc(name)}: ${bytes} bytes (${(bytes / total * 100).toFixed(1)}%)</title></circle>`;
    offset += length;
    const y = 101 + i * 25;
    languages += `<rect x="26" y="${y - 10}" width="11" height="11" fill="${color}"/>` + text(47, y, name, 'body') + text(213, y, `${(bytes / total * 100).toFixed(1)}%`, 'body', 'text-anchor="end"');
  });
  languages += text(330, 151, entries.length, 'value', 'text-anchor="middle"') + text(330, 171, 'languages', 'small', 'text-anchor="middle"');
  languages += text(25, 257, `${data.languages.repositoryCount} owned public repos · Forks and profile excluded`, 'small') + text(25, 277, `Source: GitHub languages API · Updated ${dateLabel} UTC`, 'small');
  await writeFile(path.join(assets, 'languages.svg'), card(444, 300, 'Language distribution across public code', data.languages.scope, languages));

  const expertise = [
    ['saas-architecture', 'SAAS ARCHITECTURE', '#172238'],
    ['full-stack', 'FULL STACK DEVELOPMENT', '#087f81'],
    ['api-development', 'API DEVELOPMENT', '#7c3aed'],
    ['crm-integration', 'CRM INTEGRATION', '#2563eb'],
    ['python-automation', 'PYTHON AUTOMATION', '#ea580c'],
    ['deployment', 'DEPLOYMENT & CI/CD', '#0284c7'],
    ['ui-engineering', 'UI ENGINEERING', '#dc2626'],
    ['mentorship', 'TECHNICAL MENTORSHIP', '#16a34a'],
  ];
  for (const [file, label, color] of expertise) {
    const width = Math.ceil(label.length * 7.1 + 28);
    await writeFile(path.join(assets, `expertise-${file}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="28" viewBox="0 0 ${width} 28" role="img"><title>${esc(label)}</title><rect width="${width}" height="28" fill="${color}"/><text x="${width / 2}" y="18" text-anchor="middle" fill="white" font-family="Segoe UI,Arial,sans-serif" font-size="10" font-weight="800" letter-spacing="1.1">${esc(label)}</text></svg>\n`);
  }
  await writeFile(path.join(assets, 'divider.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="3" viewBox="0 0 900 3"><defs><linearGradient id="a" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="900" y2="0"><stop stop-color="#ef4444"/><stop offset=".3" stop-color="#f59e0b"/><stop offset=".6" stop-color="#22c55e"/><stop offset="1" stop-color="#06b6d4"/></linearGradient></defs><rect width="900" height="3" fill="url(#a)"/></svg>\n');
}

if (process.argv[2] === '--snapshot') {
  const data = JSON.parse(await readFile('profile-data.json', 'utf8'));
  await renderProfile(data, path.resolve('assets'));
  console.log('Rendered graphics from the saved GitHub data snapshot.');
}
