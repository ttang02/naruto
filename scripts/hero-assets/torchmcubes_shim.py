"""Stand-in for torchmcubes, whose C++/CUDA extension needs a compiler.

PyMCubes ships wheels. torchmcubes returns vertices in (last, middle, first)
axis order, which TripoSR reverses right after the call, so this returns the
same order."""
import mcubes
import numpy as np
import torch


def marching_cubes(volume, threshold):
    field = volume.detach().float().cpu().numpy()
    verts, faces = mcubes.marching_cubes(field, threshold)
    verts = np.ascontiguousarray(verts[:, ::-1]).astype(np.float32)
    faces = np.ascontiguousarray(faces[:, ::-1]).astype(np.int64)
    return torch.from_numpy(verts).to(volume.device), torch.from_numpy(faces).to(volume.device)
