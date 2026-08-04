# Cinematic Three.js Design

## Goal

Improve scene impact and perceived quality while preserving responsive frame time.

## Changes

- Add an optional post-processing path with restrained bloom for chakra, active routes and emissive effects.
- Improve the existing day/night light balance and atmospheric depth without altering world data.
- Adapt renderer pixel ratio to viewport capability and use conservative defaults on smaller screens.
- Gate nonessential visual ticks when their corresponding feature is inactive or outside the current visual mode.
- Keep a direct-render fallback if post-processing cannot initialize.

## Constraints

- Preserve controls, click picking, CSS2D labels and reduced-motion behavior.
- Keep Three.js r160 and CDN imports.
- Do not add external runtime dependencies.

## Verification

- Syntax-check changed modules and run the Node test suite.
- Manually compare normal and cinematic render paths when browser automation is available.
- Check the existing performance HUD for draw calls and FPS.
