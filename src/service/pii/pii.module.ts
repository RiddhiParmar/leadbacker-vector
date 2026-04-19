import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PiiService } from './pii.service';

@Module({
  imports: [ConfigModule],
  providers: [PiiService],
  exports: [PiiService],
})
export class PiiModule {}
