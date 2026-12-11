import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { PaginationQueryDto, toSkipTake } from './pagination-query.dto';

describe('PaginationQueryDto', () => {
  it('uses page 1 and limit 20 by default', () => {
    const query = plainToInstance(PaginationQueryDto, {});

    expect(query).toMatchObject({ page: 1, limit: 20 });
    expect(validateSync(query)).toEqual([]);
  });

  it('turns query strings into numbers', () => {
    const query = plainToInstance(PaginationQueryDto, {
      page: '3',
      limit: '10',
    });

    expect(toSkipTake(query)).toEqual({ skip: 20, take: 10 });
  });

  it.each([{ page: '0' }, { limit: '101' }, { page: 'abc' }])(
    'rejects %j',
    (raw) => {
      expect(
        validateSync(plainToInstance(PaginationQueryDto, raw)),
      ).not.toEqual([]);
    },
  );
});