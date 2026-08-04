# Shonen Cinematic UI Design

## Goal

Transform the map interface into an energetic shonen-cinematic HUD while retaining clear navigation and map-first hierarchy.

## Visual Direction

- Dark indigo scene overlay with a restrained warm-orange chakra accent and electric-cyan secondary accent.
- HUD surfaces use translucent midnight glass, thin luminous edges and soft depth rather than opaque cards.
- Active controls show a concise chakra glow; hover and press states use transform and light, not layout shifts.
- Typography becomes more theatrical for headings while keeping Geist for metadata and controls.
- Route progress, selected locations and map pins receive stronger orange/cyan contrast.

## UX and Accessibility

- Preserve all current controls, keyboard shortcuts, responsive behavior and reduced-motion overrides.
- Keep text contrast at readable levels on all HUD surfaces.
- Do not obscure the 3D map with additional permanent panels.
- Keep interaction targets at least as large as today.

## Scope

- Restyle the token layer, top HUD, dossier, journey panel, controls, map labels, markers, route progress, minimap and command palette in `styles.css`.
- Add only decorative pseudo-elements or CSS-only effects; no new asset files or external dependencies.
- Preserve current HTML and Three.js behavior.

## Verification

- Run CSS structure checks for the new token and reduced-motion rules.
- Run the existing Node test suite to confirm the visual-only change does not affect the runtime bootstrap or bijuu factories.
- Manually review desktop and mobile layouts when browser automation is available.
