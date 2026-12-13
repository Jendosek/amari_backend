import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { RECENTLY_VIEWED_LIMIT } from '../recently-viewed.constants';

export class RecentlyViewedQueryDto {
  @ApiPropertyOptional({
    default: 12,
    minimum: 1,
    maximum: RECENTLY_VIEWED_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(RECENTLY_VIEWED_LIMIT)
  limit: number = 12;
}