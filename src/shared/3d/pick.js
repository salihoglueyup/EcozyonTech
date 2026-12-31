// The nearest marker the reader can actually see under the pointer. Raycasting
// ignores `visible` and passes through the globe, so hidden markers are dropped
// and the globe body stops the ray before the far side.
export function firstVisibleHit(raycaster, body, objects) {
  const shown = objects.filter((o) => o.visible);
  const hit = raycaster.intersectObjects([body, ...shown], false)[0];
  return hit && hit.object !== body ? hit.object : null;
}
