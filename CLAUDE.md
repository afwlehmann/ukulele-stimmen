# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Dependency-free ukulele tuner SPA (`index.html`, `style.css`, `app.js`, vanilla JS, no build step), served by GitHub Pages from `main`.

## Commands

Run everything via `nix develop -c …` (tooling, incl. `gh`, comes from the flake only).

- Serve: `nix develop -c python3 -m http.server 8000` (microphone needs `localhost` or HTTPS)
- Lint, format, build: `nix flake check`
- Hooks on all files: `nix develop -c pre-commit run --all-files` (Biome reformats and fails on the first run; rerun)
- Commit messages: `nix develop -c convco check`
- No tests.

## Architecture

- `app.js` is one IIFE: pitch detection (`detectPitch`), nearest-string mapping by cents (`nearestString`), display (`showReading`), reference tone. Tunings are MIDI notes in `PRESETS`.
- With the microphone on, the played string is auto-detected into `state.selected`; clicking a string only selects it for the reference tone.
- The illustration is inline SVG in `index.html`, rotated via `rotate(180)`; labels sit outside the rotated group to stay upright. `renderStrings()` syncs highlighting and note names via `data-index` and `.sub`.

## Conventions

- Commits: Conventional Commits, enforced by hook and CI; commit inside `nix develop` so hooks are installed.
- `flake.nix` `version` is hard-coded (a date, `20261226`).
- `main` is protected (linear history, no force push, rebase merges only); a force push needs the protection relaxed temporarily and restored afterwards.
