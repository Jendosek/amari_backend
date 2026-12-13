import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { MergeWishlistDto } from './dto/merge-wishlist';
import { WishlistResponse } from './wishlist-response';
import { WishlistService } from './wishlist.service';

// Only for logged-in users; a guest's likes live in the frontend until login
@ApiTags('wishlist')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@Controller('wishlist')
export class WishlistController {
  constructor(private readonly wishlistService: WishlistService) {}

  @Get()
  @ApiOperation({ summary: 'My wishlist, last added first' })
  @ApiOkResponse({ type: WishlistResponse })
  findAll(@CurrentUser() user: AuthUser): Promise<WishlistResponse> {
    return this.wishlistService.findAll(user.id);
  }

  @Post('merge')
  @ApiOperation({ summary: 'Move guest likes to the account after login' })
  @ApiOkResponse({ type: WishlistResponse })
  @HttpCode(HttpStatus.OK)
  merge(
    @CurrentUser() user: AuthUser,
    @Body() dto: MergeWishlistDto,
  ): Promise<WishlistResponse> {
    return this.wishlistService.merge(user.id, dto.productIds);
  }

  @Put(':productId')
  @ApiOperation({ summary: 'Add a product (repeated adds are ignored)' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ description: 'Product not found or archived' })
  @ApiConflictResponse({ description: 'Wishlist is full' })
  @HttpCode(HttpStatus.NO_CONTENT)
  add(
    @CurrentUser() user: AuthUser,
    @Param('productId', ParseUUIDPipe) productId: string,
  ): Promise<void> {
    return this.wishlistService.add(user.id, productId);
  }

  @Delete(':productId')
  @ApiOperation({ summary: 'Remove a product (a missing one is ignored)' })
  @ApiNoContentResponse()
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('productId', ParseUUIDPipe) productId: string,
  ): Promise<void> {
    return this.wishlistService.remove(user.id, productId);
  }
}