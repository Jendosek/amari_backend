export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

export const ALLOWED_IMAGE_TYPES = /^image\/(jpeg|png|webp)$/;

export const UPLOAD_FOLDERS = ['products', 'content'] as const;
export type UploadFolder = (typeof UPLOAD_FOLDERS)[number];