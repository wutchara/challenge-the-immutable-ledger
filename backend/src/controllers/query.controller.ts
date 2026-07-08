import { Controller, Get, Param, Req, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AccountInfo } from '../entities/account-info.entity';
import { AccountBalance } from '../entities/account-balance.entity';
import { AccountEvent } from '../entities/account-event.entity';

@Controller('account')
export class QueryController {
  constructor(
    @InjectRepository(AccountInfo)
    private infoRepo: Repository<AccountInfo>,
    @InjectRepository(AccountBalance)
    private balanceRepo: Repository<AccountBalance>,
    @InjectRepository(AccountEvent)
    private eventRepo: Repository<AccountEvent>,
  ) {}

  @Get()
  async getAccounts(@Req() req: any) {
    const accounts = await this.infoRepo.find({
      select: ['accountId'],
      order: { accountId: 'ASC' },
    });
    return {
      accounts: accounts.map(a => a.accountId),
      requestId: req.requestId,
    };
  }

  @Get(':id')
  async getAccount(@Param('id') id: string, @Req() req: any) {
    const info = await this.infoRepo.findOne({ where: { accountId: id } });
    const balance = await this.balanceRepo.findOne({ where: { accountId: id } });
    if (!info) {
      throw new NotFoundException('Account not found');
    }
    return {
      info,
      balance,
      requestId: req.requestId,
    };
  }

  @Get(':id/events')
  async getEvents(@Param('id') id: string, @Req() req: any) {
    const events = await this.eventRepo.find({
      where: { accountId: id },
      order: { version: 'ASC' },
    });
    return { events, requestId: req.requestId };
  }
}
