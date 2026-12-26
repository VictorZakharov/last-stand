// Ways on the ground against ways on the screen, from above: the camera turned by `yaw` has screen-up go (-sin, -cos).

/** The way over the ground (x, z) of a move over the screen (px, right and down). */
export const onGround = (right: number, down: number, yaw: number): { x: number; z: number } => ({
  x: Math.cos(yaw) * right + Math.sin(yaw) * down, z: Math.cos(yaw) * down - Math.sin(yaw) * right,
});
/** ...and back: the way over the screen (right and down) of a way over the ground. */
export const onScreen = (x: number, z: number, yaw: number): { x: number; y: number } => ({
  x: Math.cos(yaw) * x - Math.sin(yaw) * z, y: Math.sin(yaw) * x + Math.cos(yaw) * z,
});
