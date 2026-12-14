import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Put,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { ParseSlugPipe } from '../common/pipes/parse-slug.pipe';
import { Role } from '../generated/prisma/client';
import { AdminContentPage, AdminContentPageListItem } from './content-response';
import { ContentService } from './content.service';
import { SaveContentPageDto } from './dto/save-content-page';

@ApiTags('admin / content')
@ApiBearerAuth()
@ApiForbiddenResponse({ description: 'Admin role required' })
@Roles(Role.ADMIN)
@Controller('admin/content/pages')
export class AdminContentController {
  constructor(private readonly contentService: ContentService) {}

  @Get()
  @ApiOperation({ summary: 'All pages, published or not' })
  @ApiOkResponse({ type: [AdminContentPageListItem] })
  findAll(): Promise<AdminContentPageListItem[]> {
    return this.contentService.findAllForAdmin();
  }

  @Get(':slug')
  @ApiOperation({ summary: 'A page with all blocks, hidden ones included' })
  @ApiOkResponse({ type: AdminContentPage })
  @ApiNotFoundResponse({ description: 'Page not found' })
  findOne(
    @Param('slug', ParseSlugPipe) slug: string,
  ): Promise<AdminContentPage> {
    return this.contentService.findForAdmin(slug);
  }

  @Put(':slug')
  @ApiOperation({
    summary: 'Create a page or replace it with all its blocks',
  })
  @ApiOkResponse({ type: AdminContentPage })
  @ApiBadRequestResponse({
    description: 'A block is invalid; every problem comes with its path',
  })
  save(
    @Param('slug', ParseSlugPipe) slug: string,
    @Body() dto: SaveContentPageDto,
  ): Promise<AdminContentPage> {
    return this.contentService.save(slug, dto);
  }

  @Delete(':slug')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a page and its unused photos' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ description: 'Page not found' })
  @ApiConflictResponse({ description: '"home" and "global" can\'t be deleted' })
  remove(@Param('slug', ParseSlugPipe) slug: string): Promise<void> {
    return this.contentService.remove(slug);
  }
}