import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';

// Расширение по типу файла: имя от пользователя не используем — в нём может быть что угодно
const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

// Хранилище изображений: S3-совместимое (Timeweb Cloud). Бакет открыт на чтение —
// картинка доступна по S3_PUBLIC_URL/<ключ>, загружает только сервер своими ключами.
// Локально — бакет *-dev, на проде — свой (см. .env.example)
@Injectable()
export class StorageService {
  private readonly client: S3Client | null;
  private readonly bucket: string | undefined;
  private readonly publicUrl: string | undefined;

  constructor(config: ConfigService) {
    const endpoint = config.get<string>('S3_ENDPOINT');
    const accessKeyId = config.get<string>('S3_ACCESS_KEY');
    const secretAccessKey = config.get<string>('S3_SECRET_KEY');
    this.bucket = config.get<string>('S3_BUCKET');
    this.publicUrl = config.get<string>('S3_PUBLIC_URL')?.replace(/\/+$/, '');
    // Без настроек сервер запускается, но загрузка отвечает 503 — магазин работает с иконками
    this.client =
      endpoint &&
      accessKeyId &&
      secretAccessKey &&
      this.bucket &&
      this.publicUrl
        ? new S3Client({
            endpoint,
            region: config.get<string>('S3_REGION') ?? 'ru-1',
            forcePathStyle: true,
            credentials: { accessKeyId, secretAccessKey },
          })
        : null;
  }

  // Ссылка из нашего бакета? Чужие адреса в товар не сохраняем
  isOwnUrl(url: string) {
    return Boolean(this.publicUrl) && url.startsWith(`${this.publicUrl}/`);
  }

  // Загружает фото товара и возвращает публичную ссылку на него
  async uploadProductImage(file: UploadedImage) {
    if (!this.client || !this.bucket || !this.publicUrl)
      throw new ServiceUnavailableException(
        'Хранилище изображений не настроено (S3_* в .env сервера)',
      );

    const key = `products/${randomUUID()}.${EXTENSIONS[file.mimetype] ?? 'bin'}`;
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype,
        // Имя файла уникальное — браузер может хранить картинку в кеше сколько угодно
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
    return { url: `${this.publicUrl}/${key}` };
  }
}

export const IMAGE_MIME_TYPES = Object.keys(EXTENSIONS);

// Что нужно от файла из FileInterceptor (multer, хранение в памяти)
export interface UploadedImage {
  buffer: Buffer;
  mimetype: string;
  size: number;
}
