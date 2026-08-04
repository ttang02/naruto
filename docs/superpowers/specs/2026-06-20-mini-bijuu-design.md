# Mini Bijuu Design

## Goal

Replace the current chibi bijuu geometry with the nine compact silhouettes supplied by the user and reduce their rendered scale to `1.15`.

## Scope

- Add the shared sphere, cone and cylinder helpers from the supplied source.
- Implement one compact factory per bijuu: Kurama, Shukaku, Isobu, Matatabi, Son Goku, Kokuo, Saiken, Chomei and Gyuki.
- Select the factory by the existing bijuu index and retain the current `BIJUU` metadata.
- Set every bijuu group to scale `1.15`.
- Preserve aura, number badge, raycast targets, click handling, hover animation, transformation effects and route-independent scene behavior.

## Non-Goals

- No changes to bijuu placement, colors in the `BIJUU` data, UI copy, scenes or controls.
- No new asset files or dependencies.

## Verification

- Run JavaScript syntax checks on the modified runtime file.
- Confirm the bijuu creation loop still creates nine entries in `_bijuu`.
- Manually smoke-test one click on Kurama and one click on a non-fox bijuu when browser verification is available.
