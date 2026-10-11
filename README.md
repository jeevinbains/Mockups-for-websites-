# ImmersaCare Website Mockup

A modern static website concept for ImmersaCare, using the existing brand imagery
with a refreshed healthcare/coaching UX.

## Pages

- `index.html` - the full landing page preview.
- `mockup.html` - a presentation-style mockup with desktop/mobile frames and the
  brand color system.
- `photo-ranker.html` - an AI content editor concept that ranks uploaded listing
  photos and defaults to the best 3 choices.

## Photo ranking criteria

The listing photo ranker evaluates measurable image quality signals:

- exposure and clipping
- lighting balance and harsh shadows
- sharpness and visible detail
- high-frequency noise
- left/right symmetry
- angle stability and perspective balance
- composition and visual balance

The default result shows the top 3 photos ranked as 1st, 2nd, and 3rd choice.

## Local preview

```bash
npm run preview
```

Then open `http://localhost:4173`.

## Checks

```bash
npm run check
```