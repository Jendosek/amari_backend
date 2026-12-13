import { escapeLike, searchWords } from './search-sql';

describe('searchWords', () => {
  it('splits into lower-case words without punctuation and duplicates', () => {
    expect(searchWords('Сукня, ЧОРНА! сукня')).toEqual(['сукня', 'чорна']);
  });

  it('drops one-letter words', () => {
    expect(searchWords('сукня з льону')).toEqual(['сукня', 'льону']);
  });

  it('keeps at most 5 words', () => {
    expect(searchWords('aa bb cc dd ee ff gg')).toHaveLength(5);
  });

  it('returns nothing for a query of symbols only', () => {
    expect(searchWords('%% _ !')).toEqual([]);
  });
});

describe('escapeLike', () => {
  it('makes LIKE wildcards literal', () => {
    expect(escapeLike('100%_off\\')).toBe('100\\%\\_off\\\\');
  });
});