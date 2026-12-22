# In-engine model checks

These checks cover one model inside the app. For profiling the whole scene use web-3d-perf-budget if available.

- Record the project revision, exact asset, loader, runtime and device. Check how meters, forward axis, attachment names and collision groups are interpreted. Preserve the rest transform of skinned meshes when cloning them.
- For a handheld prop, compute the model transform as desired hand transform multiplied by the inverse grip transform relative to the model. Convert to parent space once. Test left and right grip, release, re-grab, two distances, contact normal and the working tip. Avoid negative scale on animated hierarchies.
- For a modular piece, snap two copies end to end. Test both directions, repeated turns, silhouettes, seam lighting, collider seams and ground contact. For characters, cycle all clips and check bind pose, hands, eyes and material changes.
- Test the closest expected view, then the largest number of copies the scene will show at once.
- When one model costs too much, find which part of it does. Merge compatible static material groups for draw calls. Reduce redundant geometry or add simpler distant levels for vertex cost. Reduce cutout overlap or texture size for pixel or memory pressure. Rerun the same check and inspect the image before accepting a tradeoff.
