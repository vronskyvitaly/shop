import { Global, Module } from '@nestjs/common';
import { StorageService } from './storage.service.js';

// Хранилище файлов (S3) — общее: сейчас фото товаров, дальше баннеры и аватарки
@Global()
@Module({
  providers: [StorageService],
  exports: [StorageService],
})
export class StorageModule {}
