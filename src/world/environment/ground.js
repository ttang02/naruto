/* The height of the ground at a point of the world. The land builder fills it in
   once the relief is laid, and everything set down after it reads it here: a
   holder, like the day and night one, because the readers need the function that
   exists when they run. Until then every point is at the height of the shore. */
export const ground = { heightAt: () => 0.1, lite: false };
