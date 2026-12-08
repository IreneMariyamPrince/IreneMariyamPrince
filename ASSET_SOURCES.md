# Image and data sources

- Account and repository statistics: https://api.github.com/users/IreneMariyamPrince
- Public repository language data: GitHub REST `/repos/{owner}/{repo}/languages` endpoints.
- Commit, pull request, and issue totals: GitHub REST search endpoints with `author:IreneMariyamPrince is:public`, with issue/PR qualifiers where applicable. Commit search covers default branches.
- Stars earned: GitHub REST public repository metadata, summed across owned repositories excluding forks.
- Contribution calendar: https://github.com/users/IreneMariyamPrince/contributions
- Earned GitHub achievement images: https://github.com/IreneMariyamPrince?tab=achievements
- Pull Shark image: https://github.githubassets.com/assets/pull-shark-silver-0643f87ac9fd.png
- YOLO image: https://github.githubassets.com/assets/yolo-default-be0bbff04951.png
- Skill logos: https://github.com/tandpfun/skill-icons and https://skillicons.dev
- Professional experience and technology descriptions: https://irenemariyamprince.vercel.app and the public repository metadata reviewed for this profile.

Charts are generated locally by `scripts/update-profile.mjs`; their underlying data is saved in `profile-data.json`. No sample statistics, achievement tiers, or numeric skill ratings are generated.

The monthly area chart plots summed daily calendar counts. The donut chart measures language byte shares. Expertise badges are labels drawn locally for skills described in the public portfolio and repository metadata.

Skill Icons is distributed under the MIT license; see `assets/SKILL-ICONS-LICENSE.txt`. GitHub achievement artwork and individual technology marks belong to their respective owners.
