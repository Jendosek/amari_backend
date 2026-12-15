import {
  cloudinaryName,
  isImageFileRef,
  knownImages,
  resolveImageFiles,
} from './content-files';

describe('content files', () => {
  it('names a photo by its path and content', () => {
    const name = cloudinaryName('home/hero-1.png', Buffer.from('a'));
    const changed = cloudinaryName('home/hero-1.png', Buffer.from('b'));

    expect(name).toMatch(/^home\/hero-1-[0-9a-f]{8}$/);
    expect(cloudinaryName('home/hero-1.png', Buffer.from('a'))).toBe(name);
    expect(changed).not.toBe(name);
  });

  it('recognises only { file, alt } as a photo file', () => {
    expect(isImageFileRef({ file: 'a.jpg', alt: 'A' })).toBe(true);
    expect(isImageFileRef({ file: 'a.jpg', title: 'A' })).toBe(false);
    expect(isImageFileRef({ url: 'https://x.com/a.jpg' })).toBe(false);
  });

  it('replaces photo files at any depth and keeps the rest', async () => {
    const page = {
      title: 'Головна',
      blocks: [
        {
          type: 'heroSlider',
          data: {
            slides: [
              {
                title: 'За межами очевидного.',
                imageDesktop: { file: 'home/hero-1.png', alt: 'Пара' },
              },
            ],
          },
        },
      ],
    };

    const resolved = await resolveImageFiles(page, (file) =>
      Promise.resolve({
        url: `https://cdn.example.com/${file}`,
        publicId: `amari-dev/content/${file}`,
      }),
    );

    expect(resolved).toEqual({
      title: 'Головна',
      blocks: [
        {
          type: 'heroSlider',
          data: {
            slides: [
              {
                title: 'За межами очевидного.',
                imageDesktop: {
                  url: 'https://cdn.example.com/home/hero-1.png',
                  publicId: 'amari-dev/content/home/hero-1.png',
                  alt: 'Пара',
                },
              },
            ],
          },
        },
      ],
    });
  });

  it('remembers the photos already saved in the database', () => {
    const blocks = [
      {
        data: {
          image: { url: 'https://x.com/a.jpg', publicId: 'a', alt: 'A' },
        },
      },
      {
        data: {
          items: [{ image: { url: 'https://x.com/b.jpg', publicId: 'b' } }],
        },
      },
    ];

    expect([...knownImages(blocks)]).toEqual([
      ['a', 'https://x.com/a.jpg'],
      ['b', 'https://x.com/b.jpg'],
    ]);
  });
});