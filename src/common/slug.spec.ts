import { slugify } from './slug';

describe('slugify', () => {
  it.each([
    ['Жінки', 'zhinky'],
    ['Сукні та спідниці', 'sukni-ta-spidnytsi'],
    ['Футболки й топи', 'futbolky-i-topy'],
    ["Взуття для пам'яті", 'vzuttia-dlia-pamiati'],
    ['Щоденні речі', 'shchodenni-rechi'],
    ['Ґудзики', 'gudzyky'],
    ['T-shirts & Tops', 't-shirts-tops'],
    ['  Нова   колекція 2027!  ', 'nova-kolektsiia-2027'],
    ['Café', 'cafe'],
  ])('%s -> %s', (text, expected) => {
    expect(slugify(text)).toBe(expected);
  });

  it('returns an empty string when nothing is left', () => {
    expect(slugify('!!!')).toBe('');
  });
});