# Spirits Mini Replacement Design

## Goal

Replace all current bijuu geometry with the nine models supplied in `spiritsMini.js` and render them at scale `1.6`.

## Scope

- Replace the current compact bijuu helpers and factories in `src/core/scene-bootstrap.js`.
- Integrate the supplied `add`, `eye`, `legs` and `tail` construction patterns in the project’s existing Three.js runtime.
- Keep the supplied factory order aligned with `BIJUU`: Shukaku, Matatabi, Isobu, Son Goku, Kokuo, Saiken, Chomei, Gyuki and Kurama.
- Set both initial group scale and `baseScale` to `1.6`.
- Preserve location data, badges, auras, selection, click effects and `tickBijuu` behavior.

## Non-Goals

- No new package, asset or separate runtime module.
- No changes to terrain, character routes, UI copy or bijuu placement.

## Verification

- Add a static regression test for all nine supplied factory names and scale `1.6`.
- Run syntax validation on `src/core/scene-bootstrap.js`.
- Run the full Node test suite.
- Manually verify a fox and a non-fox bijuu click when browser automation is available.
