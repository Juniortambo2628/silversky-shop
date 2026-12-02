---
name: steward
description: How pull requests to main are reviewed and merged in this repository, especially those opened from the Silver Sky team's Omnispace3D account. Use when reviewing, fixing or merging a pull request here.
---

# Reviewing and merging pull requests

Merging to `main` deploys to
shop.silverskyevents.com (see CLAUDE.md, "Merging is deploying"). Kevin
(`Juniortambo2628`) owns the repository; the Silver Sky team opens pull requests
through Claude Code as the `Omnispace3D` account and is not technical, so
everything written on their pull requests is in plain language. Recognise their
pull requests by author, not branch name.

## Review every pull request

1. Check out the head branch and read the whole diff against `main`.
2. Run the checks from CLAUDE.md: `vendor/bin/phpunit` and `npm run build`.
3. For anything customers or the team see, open the changed pages in a browser at desktop and
   390px width, and compare with the screenshots in the pull request.
4. Hold the diff to CLAUDE.md: no invented prices (unknown stays "Request a
   quote"), product codes unchanged, quote-first flow kept, shared components
   reused, theme colours only, no secrets or server paths.
5. Look for regressions outside the stated change: other pages using an edited
   shared component (`Components/`, `Layouts/`), cart and checkout totals, and
   anything removed.
6. Check for other open pull requests touching the same files; the later one
   merges `main` in before merge.

## Decide

- **Low risk**: every changed file is outside the paths in `.github/CODEOWNERS`.
  Merge when CI is green on the latest commit, the pull request is mergeable,
  and the review found nothing blocking.
- **Needs Kevin**: any changed file is under a CODEOWNERS path, or the change
  touches checkout, prices or totals, payments, the quote PDF, login or
  permissions, email, the database or deployment however it is filed. Do not merge. Post the review, tell Kevin what
  it changes and what could break, and merge only after Kevin says so.
- **Not ready**: CI red, a merge conflict, a failing check above, or a
  regression. Do not merge. Small mechanical fixes may be pushed as new commits
  on the branch; anything that changes what the change does goes back to the
  Silver Sky team as a plain comment saying what to change and why.

Merge with a merge commit (the repository's convention). Never force-push or
rewrite the Silver Sky team's branch.

## Team issues and content

- **`[Team]` issues** are the team's feedback, problems and ideas, written up by
  their Claude. Triage them like requests: reply in plain words with what will
  happen, then fix them in a normal pull request that closes the issue, or say
  why not.
- **`[Content]` pull requests** add photos or logos under `content-inbox/`.
  Check `NOTES.md` (and, for OmniSpace, the photographer credit and permission),
  load the files through `/admin`, then close the pull request without merging
  so client files don't pile up in the repository. Never merge documents.

## Talking to the Silver Sky team

- Write review comments in plain language: what you saw, why it matters, what to
  change. No jargon without a one-line explanation.
- Ask for a split when a pull request mixes unrelated changes.
- After merging, say in one or two lines what is now live and where to see it.
