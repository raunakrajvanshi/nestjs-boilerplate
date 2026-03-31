import { Global, Module } from '@nestjs/common';
import { AppConfigService } from './app-config.service';

/**
 * Exports AppConfigService globally so every module can inject it
 * without having to re-import this module.
 *
 * ConfigModule itself must be imported (globally) in AppModule first.
 */
@Global()
@Module({
  providers: [AppConfigService],
  exports: [AppConfigService],
})
export class AppConfigModule {}
