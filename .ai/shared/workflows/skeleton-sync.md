---
name: skeleton-sync
description: >-
  In a client project: moves the `skeleton` branch to the skeleton's latest `develop`
  and lists what changed, so the owner can pick what to bring into `develop` with
  /feature. Never touches `develop` or `main`.
---

# Skeleton Sync

Obey `.ai/shared/workflows/operating-model.md`. Only in a client repository created by `/new-project`. A fresh clone has no `skeleton` remote yet: `pnpm skeleton-sync` prints the `git remote add skeleton …` command (from the repository variable `SKELETON_REPOSITORY`) to run once. The client's `develop` and `main` have their own history (`feat: setup`), so nothing is merged: the `skeleton` branch is the reference the team reads and copies from.

## Steps

1. `pnpm skeleton-sync`: fetches the skeleton's `develop`, fast-forwards `origin/skeleton` to it and prints the new commits and files. Already up to date: report it and stop. It refuses when `skeleton` is not an ancestor of the skeleton's `develop` (someone changed the branch): report it to the owner, never force.
2. Summarise the new commits for the owner by theme (fixes, features, docs, pipeline), each with what it would mean for this project.
3. Ask, with the option dialog, which ones to bring in (multi-select). Each chosen theme becomes a `/feature` with a task that names the skeleton commits to port (`git show <sha>` on the `skeleton` branch); the feature pipeline runs as usual.

The `skeleton` branch is guarded by `.github/workflows/skeleton-guard.yml`: a pull request into it, or a push of a commit that isn't the skeleton's, fails CI.
