/* The switches of the interface that other files need to read.

   The interface flips them; the render loop shows the performance readout, and
   the Shinobi Center says which commands are on and how far the quest is. A
   holder, like `journeyState`: the readers need the current value. */
export const uiState = {
  // Place names over the map (L).
  labelsOn: true,
  // The synthetic ambience.
  soundOn: false,
  // The FPS readout behind the backtick key.
  perfVisible: false,
  // Numbers of the tailed beasts found, kept in localStorage.
  questFound: [],
};
