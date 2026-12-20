import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { validateBlocks } from './content-validation';
import { ContentBlockInput, SaveContentPageDto } from './dto/save-content-page';

const image = (name: string) => ({
  url: `https://res.cloudinary.com/demo/image/upload/amari-dev/content/${name}.jpg`,
  publicId: `amari-dev/content/${name}`,
  alt: 'Фото',
});

const block = (type: string, data: object) =>
  ({ type, data }) as ContentBlockInput;

function problems(blocks: ContentBlockInput[]): string[] {
  try {
    validateBlocks(blocks);
  } catch (error) {
    const response = (error as BadRequestException).getResponse() as {
      message: string[];
    };
    return response.message;
  }
  throw new Error('Expected validation to fail');
}

describe('validateBlocks', () => {
  it('accepts the blocks of the mockup and returns plain data', () => {
    const [hero, editorial] = validateBlocks([
      block('heroSlider', {
        slides: [
          {
            eyebrow: "Нова колекція SS'25",
            title: 'За межами очевидного.',
            buttonText: 'Переглянути колекцію',
            link: { type: 'category', slug: 'zhinky' },
            imageDesktop: image('home/hero-1'),
            theme: 'light',
          },
        ],
      }),
      block('editorial', {
        title: 'Журнал AMARI',
        text: '**Журнал AMARI** — це місце...',
        image: image('blog/journal'),
        layout: 'imageLeft',
        link: { type: 'catalog', query: { sale: true, sort: 'popular' } },
      }),
    ]);

    expect(hero).toMatchObject({ type: 'heroSlider', isVisible: true });
    expect(hero.data).toEqual({
      slides: [expect.objectContaining({ title: 'За межами очевидного.' })],
    });
    expect(Object.getPrototypeOf(editorial.data.image)).toBe(Object.prototype);
  });

  it.each([undefined, null, []])(
    'requires a single hero image object: %j',
    (imageDesktop) => {
      expect(() =>
        validateBlocks([
          block('heroSlider', {
            slides: [{ title: 'T', theme: 'light', imageDesktop }],
          }),
        ]),
      ).toThrow(BadRequestException);
    },
  );

  it('rejects nested arrays in lists of content objects', () => {
    expect(() =>
      validateBlocks([
        block('heroSlider', {
          slides: [[{ title: 'T', theme: 'light', imageDesktop: image('a') }]],
        }),
      ]),
    ).toThrow(BadRequestException);
  });

  it('requires product-row sources and category links', () => {
    expect(() =>
      validateBlocks([block('productRow', { title: 'T', limit: 8 })]),
    ).toThrow(BadRequestException);
    expect(() =>
      validateBlocks([block('categoryLinks', { items: [{ title: 'T' }] })]),
    ).toThrow(BadRequestException);
  });

  it('keeps optional fields and bare catalog links optional', () => {
    expect(() =>
      validateBlocks([
        block('heroSlider', {
          slides: [{ title: 'T', theme: 'light', imageDesktop: image('a') }],
        }),
        block('categoryLinks', {
          items: [{ title: 'T', link: { type: 'catalog' } }],
        }),
      ]),
    ).not.toThrow();
  });

  it('reports every problem with its full path', () => {
    const messages = problems([
      block('richText', { markdown: 'ok' }),
      block('heroSlider', {
        slides: [{ title: '   ', imageDesktop: image('a'), theme: 'pink' }],
      }),
    ]);

    expect(messages).toEqual(
      expect.arrayContaining([
        'blocks[1].data.slides[0].title must not be blank',
        expect.stringContaining(
          'blocks[1].data.slides[0].theme must be one of',
        ),
      ]),
    );
  });

  it('rejects unknown fields, so a typo is not saved silently', () => {
    expect(
      problems([block('richText', { markdown: 'ok', titel: 'x' })]),
    ).toEqual(['blocks[0].data.titel: property titel should not exist']);
  });

  it.each([
    [{ type: 'category' }, 'link.slug must be a slug'],
    [{ type: 'external', url: 'http://x.com' }, 'link.url must start with'],
    [
      { type: 'catalog', query: { sort: 'cheap' } },
      'link.query.sort must be one of',
    ],
    [{ type: 'blog' }, 'link.type must be one of'],
  ])('checks links: %j', (link, message) => {
    const messages = problems([
      block('editorial', {
        title: 'T',
        text: 'T',
        image: image('a'),
        layout: 'imageRight',
        link,
      }),
    ]);

    expect(messages.join('\n')).toContain(`blocks[0].data.${message}`);
  });

  it('accepts email links', () => {
    expect(() =>
      validateBlocks([
        block('serviceLinks', {
          items: [
            {
              title: 'Ми поруч',
              text: 'Напишіть нам: hello@amari.ua',
              link: { type: 'external', url: 'mailto:hello@amari.ua' },
            },
          ],
        }),
      ]),
    ).not.toThrow();
  });

  it('needs a category slug only for a category product row', () => {
    const row = (source: object) =>
      block('productRow', { title: 'Найчастіше обирають', source, limit: 8 });

    expect(() => validateBlocks([row({ kind: 'popular' })])).not.toThrow();
    expect(problems([row({ kind: 'category' })])).toEqual([
      'blocks[0].data.source.categorySlug must be a slug',
    ]);
  });

  it('requires alt text for images', () => {
    const { alt: _alt, ...noAlt } = image('a');
    void _alt;

    expect(
      problems([
        block('editorialGallery', { title: 'T', images: [image('b'), noAlt] }),
      ]),
    ).toContain('blocks[0].data.images[1].alt should not be empty');
  });
});

describe('SaveContentPageDto', () => {
  it('rejects an unknown block type', () => {
    const page = plainToInstance(SaveContentPageDto, {
      title: 'Головна',
      blocks: [{ type: 'carousel3d', data: {} }],
    });

    const [error] = validateSync(page);
    expect(JSON.stringify(error)).toContain('type must be one of');
  });
});
