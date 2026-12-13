import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { SuggestQueryDto } from './dto/suggest-query';
import { SearchSuggestResponse } from './search-response';
import { SearchService } from './search.service';

@ApiTags('search')
@Public()
@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get('suggest')
  @ApiOperation({
    summary: 'Autocomplete: up to 5 products and 3 categories, typos allowed',
  })
  @ApiOkResponse({ type: SearchSuggestResponse })
  suggest(@Query() query: SuggestQueryDto): Promise<SearchSuggestResponse> {
    return this.searchService.suggest(query.q);
  }
}