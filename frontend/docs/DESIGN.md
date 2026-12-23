# Interface design system

The workspace uses a glass-style interface, two accents and consistent status markings. The same building may have different names and ownership over time, so the evidence colors deliberately distinguish the two sources.

| Color | Purpose |
|---|---|
| Rose `#ba3e53` | CRM evidence and secondary brand accent |
| Lemon yellow `#faf98d` | Website evidence, primary actions and selected navigation |

[src/styles/patina.css](../src/styles/patina.css) is the shared source of truth. The exact tokens are `--accent-primary` and `--accent-secondary`. Older CSS names mint/copper/verdigris are internal compatibility aliases for the new palette. Light-mode text uses darker shades to stay readable; dark-mode rose text uses a lighter tint. Error and warning colors have separate tokens and status labels.

## Visual rules

- A turning gradient ring marks the subject and primary action; keep secondary items quieter.
- Agreement is an unbroken evidence bar, while differences use a split bar.
- A decision uses a round stamp; execution uses a separate progress track. Only a full verified track proves a CRM change.
- Score labels show Strong/Moderate/Weak, not a statistical probability. Missing information reads as unavailable; a failed run is not a zero value.
- Preserve visible keyboard focus and reduced-motion support. Do not distinguish results by color alone.
- Besley is used for headings, Spline Sans for interface text, Spline Sans Mono for IDs. The 3D icons use white on dark and black on light.

## Change the palette

Edit the two accent variables in patina.css. Review dark and light themes, contrast of text on fills, charts, comparison bars, rings, logo and selection states. Run the build and frontend tests. [app.css](../src/styles/app.css) holds layout rules rather than the central palette.

## Add an icon if needed

The [icon generator](../tools/icons3d/icons3d.html) holds the models. Write the maker and its seamless animation, register it in makers, then run from the frontend directory:

```sh
cd tools/icons3d
npm install three@0.170
python3 render_icons.py ../../src/assets/icons3d name
```

Add the new name to `IconName` in [Icon3D.tsx](../src/ui/Icon3D.tsx). This is a design-maintenance tool, not an application dependency. No new icons are needed for the current scope.
