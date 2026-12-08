# Profile graphics and data refresh

The README uses local images from `assets`. Keep that folder beside `README.md` so the graphics display on the profile.

The contribution graphics, language chart, and statistics contain a real snapshot fetched from GitHub. Each chart displays its update date, and `profile-data.json` records the exact source data and fetch timestamp.

## Refresh the data

You can refresh locally with Node.js 24:

```bash
node scripts/update-profile.mjs
```

Commit the changed `assets` files and `profile-data.json` afterward. GitHub's unauthenticated API rate limit applies; an optional `GITHUB_TOKEN` environment variable can be used without editing the script.

Alternatively, include the `scripts` folder and `.github/workflows/refresh-profile.yml` in your profile repository. Open **Actions → Refresh real GitHub profile data → Run workflow**. The workflow uses GitHub's built-in repository token and commits updated graphics. It runs only when you request it; no recurring schedule is included.

If repository or organization policies restrict Actions or branch writes, use the local refresh method or have the repository owner enable the workflow.

## What the numbers mean

- **Contributions:** The sum of daily counts in the calendar GitHub displays publicly for the shown date range. GitHub may include anonymized private contributions if that profile setting is enabled. The area chart aggregates those daily counts by calendar month; the first and last months may be partial.
- **Public commits:** The count returned by GitHub's commit search for `author:IreneMariyamPrince is:public`. GitHub commit search covers default branches. This is separate from the contribution-calendar total, which can include other activity and anonymized private activity.
- **Public PRs and issues:** The all-time public search result counts for authored pull requests and issues, respectively. Issues exclude pull requests.
- **Stars earned:** The sum of stars on owned public repositories, excluding forks.
- **Merged pull requests:** All-time publicly searchable merged pull requests authored by this account. Private pull requests are excluded.
- **Public repositories:** GitHub's public repository count, including owned forks.
- **Language percentages:** Aggregated byte counts from GitHub's languages endpoint for owned public repositories, excluding forks and the profile repository. These percentages describe repository contents, not proficiency or time spent coding.
- **Achievement images:** Actual earned badges extracted from this account's public GitHub profile. The silver Pull Shark tier and ×3 indicator were verified on 8 December 2026.
- **Technology icons:** Logos representing skills described in your public portfolio and project metadata. They carry no numeric skill ratings.

The updater fails on missing or unrecognized contribution data instead of substituting sample values. If GitHub changes the contribution HTML structure, update the parser before refreshing.

## Professional claims

The experience, promotion, and mentorship statements come from your public portfolio. GitHub metrics do not independently validate those career statements.
