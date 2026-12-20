import { INestApplication, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ContentController } from './content.controller';
import { ContentService } from './content.service';

describe('Public content HTTP contract', () => {
  let app: INestApplication;
  const content = { findPublished: jest.fn() };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [ContentController],
      providers: [{ provide: ContentService, useValue: content }],
    }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });
  beforeEach(() => {
    content.findPublished.mockReset();
  });

  it('serves the home page at the endpoint used by the frontend', async () => {
    const page = {
      slug: 'home',
      title: 'Home',
      seoDescription: null,
      blocks: [{ id: 'hero', type: 'heroSlider', data: { slides: [] } }],
    };
    content.findPublished.mockResolvedValue(page);
    await request(app.getHttpServer())
      .get('/api/v1/content/pages/home')
      .expect(200)
      .expect('Cache-Control', 'public, max-age=60')
      .expect(page);
    expect(content.findPublished).toHaveBeenCalledWith('home');
  });

  it('returns 404 for an unpublished or missing page', async () => {
    content.findPublished.mockRejectedValue(
      new NotFoundException('Page not found'),
    );
    await request(app.getHttpServer())
      .get('/api/v1/content/pages/home')
      .expect(404);
  });

  it('rejects malformed slugs before calling the service', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/content/pages/INVALID')
      .expect(400);
    expect(content.findPublished).not.toHaveBeenCalled();
  });
});
