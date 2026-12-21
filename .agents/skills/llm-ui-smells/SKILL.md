---
name: llm-ui-smells
description: Names the visual tells that make an interface look machine-made, with the fix for each one. Load when building or reviewing a screen, landing page, dashboard or component and the result risks looking like every other AI-generated page: monospace uppercase eyebrows, pulsing status dots, fake telemetry badges, indigo or purple gradients and aurora blobs, cards nested in cards, emoji in headings and buttons, copy that says "Supercharge" or "Elevate", or the over-corrected cream-and-serif look. Use it before shipping UI, or when someone says a screen "looks AI-generated", "looks like a template" or "feels busy".
license: public-domain
metadata:
  source: https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb
  author: birep
---

# LLM UI smells

A generative model left alone converges on the average of every generic landing page it ever read. The result is not ugly, it is unmotivated: gradients that signal nothing, badges for states that never change, labels that explain the build tool. This skill is the audit. It names the tell, and each name comes with the fix.

The full text, with the examples and the reasoning behind each smell, is in `references/smells.md`. Read it when you need to convince someone that a flourish is noise, or when the audit table is not enough.

## The one rule

Every visual decision has to orient the user, communicate a state, or reduce effort. If it only announces that whoever built it knew how to build it, cut it.

Ask of each element: does this help someone understand what the tool does, where they are, or what to do next? If not, it is decoration.

## The audit

Run the screen through this table before calling it done.

| Check | Passes when | Red flag |
| --- | --- | --- |
| Motivation | Each animation, gradient and border communicates state or hierarchy | "It looked too plain without it" |
| Eyebrows | Monospace tags only for real terminal output or serial numbers | `01 // OVERVIEW - ACTIVE` above an `h2` |
| Telemetry | Badges appear only for dynamic, critical or non-default states | Pulsing green dot on something always on |
| Leakage | Copy talks about the user's task, not the stack or the prompt | "Processed client-side in your browser" |
| Voice | Plain nouns and verbs | Elevate, unleash, supercharge, seamless, empower |
| Containers | Whitespace and type scale structure the page | Twelve identical rounded cards on a grid |
| Iconography | Monochrome, single-weight icons that add meaning | `✨ 🚀 🔥` in headings and buttons |

## The smells and their fixes

**Eyebrows and tactical furniture.** A tiny uppercase tracked monospace label over every header. Delete it: if `Project Settings` says what the section is, `// 02 — CONFIGURATION MODULE` adds nothing.

**Context leakage.** The interface explains its own architecture to the person using it: "Built with Hugo", "All files processed locally for privacy", "Real services, no mocks". Read every string through the user's eyes and drop what only matters to the developer.

**Pulsing badges and fake telemetry.** `LIVE`, `VERIFIED`, `SYSTEM READY` next to things that are always true. Badges belong to exceptional states: disconnected, error, syncing with a count. Never animate one unless a background process is actually running.

**The purple monoculture.** An unprovoked indigo `#6366f1` button, a 135° gradient, an aurora blob behind the hero. Ground the palette in the product's own colors and prefer one flat, confident accent over a gradient.

**Fingernail cards and card inception.** Notched tabs on card edges, or cards inside cards inside a `repeat(auto-fit, minmax(280px, 1fr))` grid. Separate with spacing, rules or type scale instead of wrapping everything in a border. Make the primary surface big and asymmetric.

**Emoji as iconography.** `🚀 Fast performance` on every heading and row. Ban emoji from controls and headings; if an icon earns its place, use one consistent icon set.

**Performative copy.** *Elevate, supercharge, unlock, streamline*, "It's not just a dashboard, it's your command center", seven slogans on a login screen. Write what the screen does: "Assign bugs, track progress, ship updates". A hint that repeats the button it sits next to is also this smell.

**The tasteful-AI over-correction.** Cream paper `#FBF9F5`, editorial serif with JetBrains Mono, terracotta accents, `//` on technical headings. The counter-trend became its own average. Match the design language to the domain, not to the reaction.

## How to run it

1. List every decorative element on the screen, including the ones you are proud of.
2. For each, write the state or hierarchy it communicates. If you cannot write one, cut it.
3. Read the strings aloud as the person who will use the screen. Remove anything about the stack, the queue or the model.
4. Check the states: does any badge or animation claim activity that does not exist?
5. Only then look at spacing and type, because those fix more slop than any flourish ever caused.

## What not to do

Do not replace one template with the opposite one. Removing the purple gradient and landing on cream-and-serif is the same mistake wearing a different coat. Do not add a new decorative element to "balance" a page you just cleaned; emptiness is the point.

The rule that survives all of it: if a design choice only exists to announce that the creator knew how to make it, delete it.
