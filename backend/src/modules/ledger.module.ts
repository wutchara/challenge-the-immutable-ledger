import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TransferController } from '../controllers/transfer.controller';
import { QueryController } from '../controllers/query.controller';
import { TransferService } from '../services/transfer.service';
import { AccountInfo } from '../entities/account-info.entity';
import { AccountEvent } from '../entities/account-event.entity';
import { AccountBalance } from '../entities/account-balance.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([AccountInfo, AccountEvent, AccountBalance]),
  ],
  controllers: [TransferController, QueryController],
  providers: [TransferService],
})
export class LedgerModule {}
