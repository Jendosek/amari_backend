import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';
import { Trim } from '../../common/query-transforms';

export class SuggestQueryDto {
  @ApiProperty({ description: 'What the user has typed so far', example: 'сук' })
  @Trim()
  @IsString()
  @Length(2, 100)
  q: string;
}