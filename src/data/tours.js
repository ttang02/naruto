/* The great villages, and the smaller places of the story. The second one
   walks the map without doubling back: the centre of the Fire Country first,
   then west to the far shores, along the south coast to the eastern islands,
   and north to the Iron and Snow countries. Every id is a place of the map
   (tests/tour-stops.test.mjs keeps the list whole). */
export const TOURS = {
  villages: {
    label: 'Tour guidé', ariaLabel: 'Tour guidé des villages', dwell: 5000,
    stops: ['konoha', 'suna', 'iwa', 'kumo', 'kiri', 'wave', 'valley-end'],
  },
  localities: {
    label: 'Tour des localités', ariaLabel: 'Tour des petites localités', dwell: 6000,
    stops: [
      'tanzaku', 'fire-temple', 'myoboku', 'taki', 'ame', 'kusa', 'tenchi', 'earth-boruto',
      'shikkotsu', 'ryuchi', 'wave', 'uzushio', 'turtle', 'yuga', 'oto', 'iron', 'snow-country',
    ],
  },
};
