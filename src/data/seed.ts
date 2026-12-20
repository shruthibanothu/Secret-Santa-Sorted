import type { ExchangeState } from '../types';

export const REVEAL_ENVELOPE_IMAGE = '/src/assets/images/reveal_envelope_1797759728602.jpg';
export const HOLIDAY_GIFTS_HERO_IMAGE = '/src/assets/images/holiday_gifts_hero_1797759728451.jpg';

export const STORAGE_KEY = 'secret-santa-sorted-state-v1';

export const INITIAL_STATE: ExchangeState = {
  event: {
    name: 'Maple Street Friends 2026',
    code: 'MAPLE-2026-84',
    exchangeDate: '2026-12-24',
    budgetMin: 25,
    budgetMax: 50,
    location: 'Clara & Theo’s Living Room, 418 Maple St',
    notes:
      'Wrap gifts without names — write a short two-line riddle on the tag instead. Mulled cider and mince pies start at 6:30 PM.',
  },
  participants: [
    {
      id: 'clara',
      name: 'Clara Vance',
      email: 'clara.vance@maplestreet.co',
      initials: 'CV',
      isHost: true,
      rsvpStatus: 'confirmed',
      wishlist: {
        preferences:
          'Clara loves quiet Sunday baking, beeswax taper candles, and linen kitchen goods. She gravitates toward warm cream, brass, and botanical olive tones.',
        items: [
          {
            id: 'clara-1',
            title: 'Pure Beeswax Taper Candles (Set of 4)',
            note: 'Honey or muted olive dipped',
            price: 28,
          },
          {
            id: 'clara-2',
            title: 'French Linen Kitchen Towel Set',
            note: 'Unbleached oat or soft sage stripe',
            price: 36,
          },
          {
            id: 'clara-3',
            title: 'Hardcover Bread & Pastry Almanac',
            note: 'Sourdough or Nordic baking focus',
            price: 42,
          },
        ],
        avoid: ['Scented paraffin candles', 'Novelty mugs', 'Milk chocolate'],
        updatedAt: '2026-12-15',
      },
    },
    {
      id: 'nora',
      name: 'Nora Lindqvist',
      email: 'nora.lindqvist@maplestreet.co',
      initials: 'NL',
      isHost: false,
      rsvpStatus: 'confirmed',
      wishlist: {
        preferences:
          'Nora enjoys analog photography, loose-leaf herbal teas, and minimalist stationery. She prefers warm neutrals, forest green, and natural wood or ceramic textures.',
        items: [
          {
            id: 'nora-1',
            title: 'Kodak Portra 400 35mm Film (2-Pack)',
            note: 'Available at local camera shops',
            price: 32,
          },
          {
            id: 'nora-2',
            title: 'Stoneware Matcha & Tea Bowl',
            note: 'Speckled cream or moss finish',
            price: 38,
          },
          {
            id: 'nora-3',
            title: 'Fountain Pen & Dotted Grid Notebook Set',
            note: 'Fine nib with forest green or sepia ink',
            price: 45,
          },
        ],
        avoid: ['Coffee beans', 'Perfume or skincare', 'Gift cards'],
        updatedAt: '2026-12-16',
      },
    },
    {
      id: 'theo',
      name: 'Theo Mercer',
      email: 'theo.mercer@maplestreet.co',
      initials: 'TM',
      isHost: false,
      rsvpStatus: 'confirmed',
      wishlist: {
        preferences:
          'Theo bikes everywhere, pours morning filter coffee, and collects small-press architecture zines. Matte black, walnut, and rust accents suit him best.',
        items: [
          {
            id: 'theo-1',
            title: 'Single-Origin Ethiopian Whole Bean Coffee',
            note: 'Light roast, washed process',
            price: 26,
          },
          {
            id: 'theo-2',
            title: 'Brass Pour-Over Coffee Scoop',
            note: 'Heavyweight hand-finished handle',
            price: 34,
          },
          {
            id: 'theo-3',
            title: 'Merino Wool Watch Cap',
            note: 'Charcoal or deep pine knit',
            price: 44,
          },
        ],
        avoid: ['Sweet syrups', 'Tech cables', 'Plastic water bottles'],
        updatedAt: '2026-12-14',
      },
    },
    {
      id: 'amara',
      name: 'Amara Osei',
      email: 'amara.osei@maplestreet.co',
      initials: 'AO',
      isHost: false,
      rsvpStatus: 'confirmed',
      wishlist: {
        preferences:
          'Amara is building a small balcony herb garden and spends winter evenings doing jigsaw puzzles and listening to vinyl records. Terracotta and deep burgundy are favorites.',
        items: [
          {
            id: 'amara-1',
            title: 'Brass Indoor Plant Mister',
            note: 'Fine-mist pump, vintage silhouette',
            price: 29,
          },
          {
            id: 'amara-2',
            title: 'Botanical 1000-Piece Jigsaw Puzzle',
            note: 'Heirloom matte-finish pieces',
            price: 34,
          },
          {
            id: 'amara-3',
            title: 'Hand-Poured Cedar & Vetiver Incense Cones',
            note: 'With small ceramic burner dish',
            price: 39,
          },
        ],
        avoid: ['Fresh cut flowers', 'Polyester throws', 'Very spicy snacks'],
        updatedAt: '2026-12-17',
      },
    },
    {
      id: 'jules',
      name: 'Jules Park',
      email: 'jules.park@maplestreet.co',
      initials: 'JP',
      isHost: false,
      rsvpStatus: 'confirmed',
      wishlist: {
        preferences:
          'Jules cooks Korean comfort dishes on weeknights and loves crisp wool socks, woodblock prints, and board games for two.',
        items: [
          {
            id: 'jules-1',
            title: 'Artisanal Chili Crisp & Sesame Oil Duo',
            note: 'Small-batch toasted sesame',
            price: 28,
          },
          {
            id: 'jules-2',
            title: 'Lambswool Crew Socks (2-Pack)',
            note: 'Size M/L in oatmeal or burgundy',
            price: 35,
          },
        ],
        avoid: ['Nuts', 'Wine or spirits', 'Heavy fragrances'],
        updatedAt: '2026-12-12',
      },
    },
    {
      id: 'mateo',
      name: 'Mateo Alvarez',
      email: 'mateo.alvarez@maplestreet.co',
      initials: 'MA',
      isHost: false,
      rsvpStatus: 'pending',
      wishlist: {
        preferences: '',
        items: [],
        avoid: [],
        updatedAt: '',
      },
    },
  ],
  exclusions: [
    {
      id: 'ex-1',
      personAId: 'clara',
      personBId: 'theo',
      reason: 'Partners',
    },
  ],
  assignments: {
    clara: 'nora',
    nora: 'amara',
    amara: 'mateo',
    mateo: 'jules',
    jules: 'theo',
    theo: 'clara',
  },
  drawCompletedAt: '2026-12-16',
  purchasedIdeaIds: {},
  activeUserId: 'clara',
};
