"""Turns your images into hero assets for the atlas.

    .gen3d/venv/Scripts/python.exe scripts/hero-assets/generate.py            every image in assets/heroes/sources
    .gen3d/venv/Scripts/python.exe scripts/hero-assets/generate.py gate       just assets/heroes/sources/gate.png

For each image: cut the subject out of its background, reconstruct it in 3D
with TripoSR, stand it upright on its base, scale it to one unit tall, cut it
down to a triangle budget the atlas can afford, and write a GLB next to the
manifest. Where it goes on the map is decided in assets/heroes/heroes.json,
not here (docs/hero-assets.md).

Needs the toolchain from scripts/hero-assets/setup.sh.
"""
import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TOOLS = ROOT / '.gen3d'
SOURCES = ROOT / 'assets' / 'heroes' / 'sources'
OUTPUT = ROOT / 'assets' / 'heroes'
IMAGE_TYPES = {'.png', '.jpg', '.jpeg', '.webp'}

sys.path.insert(0, str(TOOLS / 'TripoSR'))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('ids', nargs='*', help='image names without extension; default: all')
    parser.add_argument('--faces', type=int, default=6000, help='triangle budget per asset (default 6000)')
    parser.add_argument('--resolution', type=int, default=192, help='marching cubes grid (default 192)')
    parser.add_argument('--keep-background', action='store_true', help='the image is already cut out')
    parser.add_argument('--source', type=Path, default=SOURCES, help='folder of images')
    parser.add_argument('--out', type=Path, default=OUTPUT, help='folder for the GLB files')
    args = parser.parse_args()
    args.source, args.out = args.source.resolve(), args.out.resolve()

    images = sorted(p for p in args.source.glob('*') if p.suffix.lower() in IMAGE_TYPES)
    if args.ids:
        images = [p for p in images if p.stem in args.ids]
        missing = set(args.ids) - {p.stem for p in images}
        if missing:
            sys.exit(f"no image for: {', '.join(sorted(missing))} in {args.source}")
    if not images:
        sys.exit(f'no images in {args.source} — add a PNG or JPG per asset (docs/hero-assets.md)')

    # Imported late so --help works without the toolchain.
    import numpy as np
    import rembg
    import torch
    import trimesh
    from PIL import Image
    from tsr.system import TSR
    from tsr.utils import remove_background, resize_foreground

    device = 'cuda:0' if torch.cuda.is_available() else 'cpu'
    print(f'TripoSR on {torch.cuda.get_device_name(0) if device != "cpu" else "CPU (slow)"}')
    model = TSR.from_pretrained(str(TOOLS / 'weights'), config_name='config.yaml', weight_name='model.ckpt')
    # Small chunks keep the renderer inside 8 GB.
    model.renderer.set_chunk_size(4096)
    model.to(device)
    session = None if args.keep_background else rembg.new_session()
    args.out.mkdir(parents=True, exist_ok=True)

    for path in images:
        print(f'- {path.name}')
        image = Image.open(path)
        if session is None:
            image = image.convert('RGB')
        else:
            image = resize_foreground(remove_background(image, session), 0.85)
            rgba = np.asarray(image).astype(np.float32) / 255.0
            # Composite on the neutral grey TripoSR was trained against.
            rgb = rgba[:, :, :3] * rgba[:, :, 3:4] + (1 - rgba[:, :, 3:4]) * 0.5
            image = Image.fromarray((rgb * 255).astype(np.uint8))

        with torch.no_grad():
            codes = model([image], device=device)
        mesh = model.extract_mesh(codes, True, resolution=args.resolution)[0]

        mesh = upright(mesh, trimesh)
        before = len(mesh.faces)
        if before > args.faces:
            mesh = decimate(mesh, args.faces, trimesh)
        target = args.out / f'{path.stem}.glb'
        mesh.export(target)
        size = target.stat().st_size / 1024
        print(f'  {before} -> {len(mesh.faces)} triangles, {size:.0f} KB -> {target.relative_to(ROOT)}')


def upright(mesh, trimesh):
    """TripoSR answers in its own frame: z up, facing +x. The atlas is y up and
    places an asset by the centre of its base, so: rotate, sit it on y = 0,
    centre it, and scale it to one unit tall. The manifest sets the real size."""
    mesh.apply_transform(trimesh.transformations.rotation_matrix(-np.pi / 2, [1, 0, 0]))
    mesh.apply_transform(trimesh.transformations.rotation_matrix(np.pi / 2, [0, 1, 0]))
    (min_x, min_y, min_z), (max_x, max_y, max_z) = mesh.bounds
    mesh.apply_translation([-(min_x + max_x) / 2, -min_y, -(min_z + max_z) / 2])
    height = max_y - min_y
    if height > 0:
        mesh.apply_scale(1 / height)
    mesh.fix_normals()
    return mesh


def decimate(mesh, faces, trimesh):
    """Quadric decimation keeps the shape and drops the vertex colours, which
    are the only colours a TripoSR mesh has. Each kept vertex takes the colour
    of the nearest vertex of the full mesh."""
    colors = np.asarray(mesh.visual.vertex_colors)
    source = np.asarray(mesh.vertices, dtype=np.float32)
    reduced = mesh.simplify_quadric_decimation(face_count=faces)
    targets = np.asarray(reduced.vertices, dtype=np.float32)
    nearest = np.empty(len(targets), dtype=np.int64)
    for start in range(0, len(targets), 512):
        chunk = targets[start:start + 512]
        distances = ((chunk[:, None, :] - source[None, :, :]) ** 2).sum(axis=2)
        nearest[start:start + 512] = distances.argmin(axis=1)
    return trimesh.Trimesh(reduced.vertices, reduced.faces, vertex_colors=colors[nearest], process=False)


import numpy as np  # noqa: E402  (used by upright and decimate)

if __name__ == '__main__':
    main()
