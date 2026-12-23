# Patina Glass

**Purpose:** record the design decisions so new views stay in the system. **Audience:** designers, developers. **Source of truth:** `src/styles/patina.css`. **Status:** implemented.

## Idea
The building stays while its name and owner change. The two brand accents preserve the existing evidence distinction:

- **Rose is what the CRM has on file.**
- **Lemon yellow is what the website shows today.**
- The patina gradient, where one becomes the other, is a change being carried out.

## Relation to the parent system
Patina Glass is a sibling of Prism Glass, not a reskin.

| Part | Prism Glass | Patina Glass |
|---|---|---|
| Grounds | `#1F1F1F`, `#F3F5F9` | Same |
| Glass, grain, soft color behind the header | Yes | Same recipe |
| Ring: 3px turning outline, 3px gap, core | Rainbow | Same construction, patina gradient |
| Main color | `#ADD8E6` | Lemon yellow `#faf98d`, rose `#ba3e53` |
| Pastels | Yellow, peach, pink, violet, mint | Distinct colors for types of difference |
| Display type | Fraunces | Besley |
| Interface type | Funnel Sans, Funnel Display | Spline Sans |
| IDs | None | Spline Sans Mono |
| 3D icons | White on dark, black on light | Same rule, 17 new models and the shared hourglass |

## Color
| Token | Dark | Light | Job |
|---|---|---|---|
| `--bg` | `#1F1F1F` | `#F3F5F9` | Ground |
| `--accent-primary`, `--accent-secondary` | `#faf98d`, `#ba3e53` | same | Brand colors, primary controls, CRM evidence |
| `--mint-t`, `--copper-t` | `#faf98d`, `#f2a1ae` | `#66610d`, `#90283e` | Contrast-adjusted text and marks |
| `--patina` | Rose through gold to lemon yellow | same | Rings only |
| `--c-*` | One per type of difference | Deeper steps | Tiles, bars, tags. Always with a glyph or label |

The existing mint, copper and verdigris token names remain as compatibility aliases in the CSS, not visible labels. Primary filled controls use dark text on lemon yellow; light-mode text uses deeper shades so yellow is readable on white. Error and warning colors remain separate semantic tokens: labels and icons distinguish failures from normal differences.

## Rules
1. The turning ring marks the subject of a view and its main action. Do not put it on secondary items.
2. Agreement is one unbroken bar. Difference is a bar cut in two. This is the seam, and it appears only on proposals.
3. **A decision and an execution never share a shape.** A decision is a round stamp. An execution is a four-part track. Only a full track means the CRM changed.
4. A signal score always has its word (Strong, Moderate, Weak) and never a percent sign.
5. A missing number reads “Not available”. A failed run is a gap in a chart, never zero.
6. 3D icons loop when they are the subject. Elsewhere they move on hover or focus. With reduced motion set, nothing moves.
7. Sentence case. A control keeps its name through the whole flow.

## 3D icons
`tools/icons3d/icons3d.html` holds the models. To add one, write a maker function with a seamless `anim(p)`, add it to `makers`, then:
```
cd tools/icons3d && npm install three@0.170 && python3 render_icons.py ../../src/assets/icons3d name
```
Then add the name to `IconName` in `src/ui/Icon3D.tsx`.
