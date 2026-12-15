import { Controller, Get, Header, Param } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { ParseSlugPipe } from '../common/pipes/parse-slug.pipe';
import { ContentPageResponse } from './content-response';
import { ContentService } from './content.service';

@ApiTags('content')
@Public()
@Controller('content/pages')
export class ContentController {
  constructor(private readonly contentService: ContentService) {}

  @Get(':slug')
  @Header('Cache-Control', 'public, max-age=60')
  @ApiOperation({
    summary: 'A page of the store: "home", "global" (header and footer)...',
  })
  @ApiOkResponse({ type: ContentPageResponse })
  @ApiNotFoundResponse({ description: 'No such page or it is not published' })
  findOne(
    @Param('slug', ParseSlugPipe) slug: string,
  ): Promise<ContentPageResponse> {
    return this.contentService.findPublished(slug);
  }
}