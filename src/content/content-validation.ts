import { BadRequestException } from '@nestjs/common';
import {
  ClassConstructor,
  instanceToPlain,
  plainToInstance,
} from 'class-transformer';
import { validateSync, ValidationError } from 'class-validator';
import { BLOCK_TYPES, BlockType } from './blocks/block-registry';
import { ContentBlockInput } from './dto/save-content-page';

export interface ValidBlock {
  type: BlockType;
  isVisible: boolean;
  data: Record<string, unknown>;
}

function joinPath(parent: string, property: string): string {
  if (/^\d+$/.test(property)) return `${parent}[${property}]`;
  return parent ? `${parent}.${property}` : property;
}

export function flattenErrors(
  errors: ValidationError[],
  parentPath: string,
): string[] {
  return errors.flatMap((error) => {
    const path = joinPath(parentPath, error.property);
    const own = Object.values(error.constraints ?? {}).map((message) =>
      message.startsWith(`${error.property} `)
        ? `${path}${message.slice(error.property.length)}`
        : `${path}: ${message}`,
    );
    return [...own, ...flattenErrors(error.children ?? [], path)];
  });
}

export function validateBlocks(blocks: ContentBlockInput[]): ValidBlock[] {
  const problems: string[] = [];
  const valid = blocks.map((block, index) => {
    const dataClass: ClassConstructor<object> = BLOCK_TYPES[block.type];
    const data = plainToInstance(dataClass, block.data);
    const errors = validateSync(data, {
      whitelist: true,
      forbidNonWhitelisted: true,
      stopAtFirstError: true,
    });
    problems.push(...flattenErrors(errors, `blocks[${index}].data`));
    return {
      type: block.type,
      isVisible: block.isVisible ?? true,
      data: instanceToPlain(data),
    };
  });

  if (problems.length > 0) {
    throw new BadRequestException({
      message: problems,
      error: 'Bad Request',
      statusCode: 400,
    });
  }
  return valid;
}