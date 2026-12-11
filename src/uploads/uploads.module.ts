import { Module } from '@nestjs/common';
import { CloudinaryService } from './cloudinary.service';
import { AdminUploadsController } from './admin-uploads.controller';

@Module({
    providers: [CloudinaryService],
    exports: [CloudinaryService],
    controllers: [AdminUploadsController],
})
export class UploadsModule { }