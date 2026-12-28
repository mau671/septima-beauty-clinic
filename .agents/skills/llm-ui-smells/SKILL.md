---
name: llm-ui-smells
description: Audit a screen for the tells that make an interface look machine-made, and fix them. Load before shipping UI, when building or reviewing a landing page, dashboard or component, or when a screen looks generic, template-like or busy.
license: public-domain
metadata:
  source: https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb
---

# UI smells

## Test

An element stays only if it orients the user, communicates a state, or reduces effort. Otherwise delete it. If it exists to show the creator knew how to make it, it goes.

## Smells → fix

- Monospace uppercase tracked eyebrow over a heading. Delete; the heading already says what it is.
- Copy about the stack, the build, the queue or the implementation. Say the user's task in the user's words.
- Badge, pill or pulsing dot for a state that is always true (`LIVE`, `SYNCED`, `VERIFIED`). Show only exceptional state; animate only in-flight work, with a count.
- Swapping badges or pills for a chain of inline labels joined by middle dots (`saved · liked`, `guardado · me gusta`). That is the same clutter in quieter type. Keep only the state that changes a decision, give it a real slot (an icon, toggle, or table column), or delete it.
- Repeating context inside every card or row when the breadcrumb, heading, or active filter already shows it (for example `ia › skills › bases-de-datos` on every card under `Todo > ia › skills › bases-de-datos`). Show the path only in mixed views (like search or "All"), and only the part that differs.
- Indigo or purple accent, 135° gradient, aurora blob behind a hero. One flat accent from the product's palette. No gradient where a solid reads stronger.
- Every block inside a bordered rounded card, or cards nested in cards. Use spacing, hairlines and type scale. One dominant surface, secondary detail smaller.
- Emoji in headings, nav and buttons. Consistent single-weight icon set, or nothing.
- Copy that sells: elevate, supercharge, unlock, seamless, intuitive; taglines like "not just a dashboard, it's your command center"; hints that repeat the button next to them. Name the verb and the thing.
- Cream background, editorial serif with mono, terracotta accents, `//` on headings. That is the counter-trend, not restraint. Match the domain.

## Sweep

1. List every decorative element and write the state it signals. No state, no element.
2. Read each string as the person using the screen. Delete anything about how it was built.
3. Check claims: no badge or animation implying activity that is not happening.
4. Fix hierarchy with spacing and type before adding anything new.

## Never

Swap one template for the opposite one. Add a flourish to fill space you just cleared.

`references/smells.md` has the full catalogue with examples, for when the fix is not obvious.
