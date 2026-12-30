# Design

Bible Study Navigator is a reading desk for long Scripture studies. The frame is a quiet catalog rail; the column is a measured page.

## Overview

The redesign replaces the earlier GitHub-dark dashboard. Studies stay the product. Navigation, search, scripture lookup, and cross references serve the reading column.

Default theme is dark. A light theme is available from the toolbar and is remembered.

## Colors

Dark theme uses an ink-olive ground (`#141816`), a slightly lifted rail (`#1b211e`), and warm paper text (`#ece6d8`). The accent is verdigris (`#7eb8a8`).

Light theme uses limestone (`#e4e0d6`) and a paper reading field (`#f3efe6`), with ink text (`#1d2420`) and a deeper verdigris (`#1f6a5b`).

Focus rings use a brass tone so they stay visible on both grounds. Search matches use a muted highlight rather than a second accent.

## Typography

Reading text is Cardo, which covers Latin, Greek, and Hebrew in the studies. Interface labels, navigation, and tables use Source Sans 3. Both families are self-hosted as woff2 files under `fonts/`.

The reading measure is about 68 characters. Body size is 1.125rem on desktop and 1.05rem on a phone. The study title is the first heading on the page.

## Layout

Desktop keeps a catalog rail of about 21rem. Studies are grouped by series, then by passage. Each row shows the study focus and the date.

On desktop the scripture panel sits beside the reading column. Below 1680px the catalog rail collapses while the panel is open, and Studies reopens it. On a phone the rail and the scripture panel become full-height drawers.

On wide screens the contents list sits in a side rail so the study starts immediately under the title. Elsewhere it stays collapsed under the title.

Tables sit in a horizontally scrollable region so Greek comparison tables remain usable on a narrow screen.

## Components

- Series chips switch the catalog.
- Passage groups disclose compact study rows.
- Contents is a side rail on wide screens and a collapsed disclosure otherwise.
- Study lists use the passage plus the short focus label.
- Cross-references open on most-cited passages and a book grid grouped by testament.
- Previous and next move through the current series in reading order.
- Study and addendum URLs use `#/study/<id>` and `#/study/<id>/addenda/<addendum-id>`.
- Cross-reference rows open with a real button labeled “Read …”.
- Citing-study lists show the first few studies and fold the rest.
- OpenBible vote counts stay out of the reading panel; attribution remains.

## Motion

Panel drawers use a short transform. Reduced-motion settings turn off that movement and smooth scrolling.

## Do's and Don'ts

- Keep the study title above the contents list.
- Keep notes.json and its schema unchanged.
- Keep OpenBible.info attribution wherever those links appear.
- Do not restore the wide dashboard column or the bulky contents card.
