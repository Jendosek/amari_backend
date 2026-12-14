import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CloudinaryService } from '../uploads/cloudinary.service';
import { ContentService } from './content.service';
import { SaveContentPageDto } from './dto/save-content-page';

const image = (name: string) => ({
  url: `https://res.cloudinary.com/demo/image/upload/${name}.jpg`,
  publicId: name,
  alt: 'Фото',
});

const editorial = (photo: string, link?: object) => ({
  type: 'editorial' as const,
  data: {
    title: 'Наша філософія',
    text: 'Текст',
    image: image(photo),
    layout: 'imageRight',
    ...(link && { link }),
  },
});

describe('ContentService', () => {
  let prisma: {
    $transaction: jest.Mock;
    contentPage: {
      findUnique: jest.Mock;
      upsert: jest.Mock;
      delete: jest.Mock;
    };
    contentBlock: {
      deleteMany: jest.Mock;
      createMany: jest.Mock;
      findMany: jest.Mock;
    };
    category: { findMany: jest.Mock };
    product: { findMany: jest.Mock };
  };
  let cloudinary: { rootFolder: string; deleteImage: jest.Mock };
  let service: ContentService;

  const page = (blocks: object[]): SaveContentPageDto =>
    ({ title: 'Про нас', blocks }) as SaveContentPageDto;

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
        callback(prisma),
      ),
      contentPage: {
        findUnique: jest.fn(),
        upsert: jest.fn().mockResolvedValue({ id: 'page-1' }),
        delete: jest.fn(),
      },
      contentBlock: {
        deleteMany: jest.fn(),
        createMany: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      category: { findMany: jest.fn().mockResolvedValue([]) },
      product: { findMany: jest.fn().mockResolvedValue([]) },
    };
    cloudinary = { rootFolder: 'amari-dev', deleteImage: jest.fn() };
    service = new ContentService(
      prisma as unknown as PrismaService,
      cloudinary as unknown as CloudinaryService,
    );
  });

  describe('save', () => {
    beforeEach(() => {
      prisma.contentPage.findUnique
        .mockResolvedValueOnce({
          blocks: [{ data: editorial('amari-dev/content/old').data }],
        })
        .mockResolvedValueOnce({ slug: 'about', blocks: [] });
    });

    it('replaces the blocks in the order of the request', async () => {
      await service.save(
        'about',
        page([
          editorial('amari-dev/content/a'),
          { ...editorial('amari-dev/content/b'), isVisible: false },
        ]),
      );

      expect(prisma.contentBlock.deleteMany).toHaveBeenCalledWith({
        where: { pageId: 'page-1' },
      });
      const [{ data }] = prisma.contentBlock.createMany.mock.calls[0] as [
        { data: { sortOrder: number; isVisible: boolean }[] },
      ];
      expect(data.map((b) => [b.sortOrder, b.isVisible])).toEqual([
        [0, true],
        [1, false],
      ]);
    });

    it('deletes photos the page stopped using, after saving', async () => {
      await service.save('about', page([editorial('amari-dev/content/new')]));

      expect(cloudinary.deleteImage).toHaveBeenCalledWith(
        'amari-dev/content/old',
      );
    });

    it('keeps a photo that another page still uses', async () => {
      prisma.contentBlock.findMany.mockResolvedValue([
        { data: editorial('amari-dev/content/old').data },
      ]);

      await service.save('about', page([editorial('amari-dev/content/new')]));

      expect(cloudinary.deleteImage).not.toHaveBeenCalled();
    });

    it('rejects photos from outside the content folder and missing categories', async () => {
      const save = service.save(
        'about',
        page([
          editorial('amari-dev/products/shirt', {
            type: 'category',
            slug: 'nope',
          }),
        ]),
      );

      await expect(save).rejects.toThrow(BadRequestException);
      await save.catch((error: BadRequestException) => {
        expect(error.getResponse()).toMatchObject({
          message: [
            'blocks[0].data.image.publicId must be a photo uploaded to the content folder',
            'blocks[0].data.link.slug: category "nope" does not exist',
          ],
        });
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('refuses to delete the home page', async () => {
      await expect(service.remove('home')).rejects.toThrow(ConflictException);
    });

    it('returns 404 for an unknown page', async () => {
      prisma.contentPage.findUnique.mockResolvedValue(null);
      await expect(service.remove('nope')).rejects.toThrow(NotFoundException);
    });
  });
});