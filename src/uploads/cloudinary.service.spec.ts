import { BadGatewayException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';
import { CloudinaryService } from './cloudinary.service';

type UploadCallback = (error?: unknown, result?: unknown) => void;

describe('CloudinaryService', () => {
    let service: CloudinaryService;
    let uploadStream: jest.SpyInstance;
    let destroy: jest.SpyInstance;

    const mockUpload = (error: unknown, result?: unknown) =>
        uploadStream.mockImplementation(
            (_options: unknown, callback: UploadCallback) => ({
                end: () => callback(error, result),
            }),
        );

    beforeEach(() => {
        uploadStream = jest.spyOn(cloudinary.uploader, 'upload_stream');
        destroy = jest.spyOn(cloudinary.uploader, 'destroy');
        jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

        service = new CloudinaryService({
            getOrThrow: (key: string) =>
                key === 'CLOUDINARY_FOLDER' ? 'amari-dev' : 'test',
        } as unknown as ConfigService);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('uploads into the products folder and returns url and publicId', async () => {
        mockUpload(undefined, {
            secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/a.jpg',
            public_id: 'amari-dev/products/a',
            width: 800,
            height: 1200,
        });

        await expect(service.uploadImage(Buffer.from('img'))).resolves.toEqual({
            url: 'https://res.cloudinary.com/demo/image/upload/v1/a.jpg',
            publicId: 'amari-dev/products/a',
            width: 800,
            height: 1200,
        });
        expect(uploadStream.mock.calls[0][0]).toEqual({
            folder: 'amari-dev/products',
            resource_type: 'image',
        });
    });

    it('turns a Cloudinary error into 502', async () => {
        mockUpload(new Error('Invalid API key'));

        await expect(service.uploadImage(Buffer.from('img'))).rejects.toThrow(
            BadGatewayException,
        );
    });

    it('does not throw when deleting fails', async () => {
        destroy.mockRejectedValue(new Error('Network error'));

        await expect(
            service.deleteImage('amari-dev/products/a'),
        ).resolves.toBeUndefined();
    });
    it('uploads page photos into the content folder', async () => {
        mockUpload(undefined, {
            secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/b.jpg',
            public_id: 'amari-dev/content/b',
            width: 1600,
            height: 900,
        });

        await service.uploadImage(Buffer.from('img'), 'content');

        expect(uploadStream.mock.calls[0][0]).toEqual({
            folder: 'amari-dev/content',
            resource_type: 'image',
        });
    });
    it('uploads a named photo without overwriting an existing one', async () => {
        mockUpload(undefined, {
            secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/h.jpg',
            public_id: 'amari-dev/content/home/hero-1-3f9a1c2b',
            width: 1600,
            height: 900,
        });

        await expect(
            service.uploadNamedImage(
                Buffer.from('img'),
                'content',
                'home/hero-1-3f9a1c2b',
            ),
        ).resolves.toMatchObject({
            publicId: 'amari-dev/content/home/hero-1-3f9a1c2b',
        });
        expect(uploadStream.mock.calls[0][0]).toEqual({
            folder: 'amari-dev/content',
            resource_type: 'image',
            public_id: 'home/hero-1-3f9a1c2b',
            overwrite: false,
        });
    });
});