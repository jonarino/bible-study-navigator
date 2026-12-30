# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Jonathan is the primary reader. He studies on desktop and phone. The studies are long personal notes written by two bots: a daily Ephesians series and a weekly 2 Corinthians series, with more series expected. He reads for sustained, in-depth study of Scripture, including Greek, Hebrew, word studies, tables, Old Testament cross references, and discussion questions.

Inferred from the redesign brief and repository, because the brief asked for autonomous work and no interview round was possible.

## Product Purpose

Bible Study Navigator is a personal reading and study app for navigating those notes. Success is being able to find a study, read it carefully, open the cited verses, compare pinned passages, and follow cross references without the interface competing with the text.

## Positioning

The product is a reader for bot-authored study notes with live scripture lookup, citation indexing, and OpenBible cross references. Neighboring Bible apps do not present these specific long-form study notes, addenda, and series.

## Operating Context

The site is static and published on GitHub Pages from `main`, with no required build step. Notes load from `notes.json`. Bots append new studies daily. Jonathan opens a study, reads it, clicks scripture references, pins verses for comparison, and uses Cross-Refs to see shared citations.

## Capabilities and Constraints

Preserve existing functionality: scripture links, KJV/NET, pin/compare, citing studies, OpenBible cross references with attribution, Cross-Refs view and filters, related studies, addenda, series switching, search, and the contents list.

Do not edit `notes.json` or change its schema. Keep regression tests passing. No required build step.

Open decisions: none recorded beyond the redesign brief.

## Brand Commitments

Product name: Bible Study Navigator. The reading feel should be calm, scholarly, and warm, without church clichés or a generic dashboard look. A dark theme exists and a light theme is required.

## Evidence on Hand

`notes.json` holds the real studies and addenda. OpenBible.info cross-reference files live in `data/openbible/` under CC BY. Do not invent studies, citations, or endorsements.

## Product Principles

1. The study text is the product; chrome stays quiet.
2. Wayfinding should make long series scannable without hiding the passage.
3. Scripture lookup, pins, and cross references stay available while reading.
4. New notes appended to `notes.json` appear without a rebuild.
5. Keyboard, contrast, and phone reading are part of the same study, not extras.

## Accessibility & Inclusion

Contrast, visible focus, and keyboard use are required. Motion stays subtle and respects `prefers-reduced-motion`. Greek and Hebrew in the notes must remain readable.
