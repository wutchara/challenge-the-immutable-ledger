import { Injectable, ConflictException, BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { AccountEvent, EventType } from '../entities/account-event.entity';
import { AccountBalance } from '../entities/account-balance.entity';
import { LoggerService } from './logger.service';

@Injectable()
export class TransferService {
  private readonly logger = new LoggerService();

  constructor(
    @InjectRepository(AccountEvent)
    private eventRepo: Repository<AccountEvent>,
    @InjectRepository(AccountBalance)
    private balanceRepo: Repository<AccountBalance>,
    private dataSource: DataSource,
  ) {}

  async transfer(accountId: string, amount: number, eventType: EventType): Promise<AccountEvent> {
    // Step 1: Read current state
    const { currentBalance, maxVersion } = await this.getCurrentState(accountId);
    this.logger.log(`Fetching account ${accountId}. Current balance: ${currentBalance}, Version: ${maxVersion}`, 'TransferService');
    
    // Step 2: Artificial delay
    const delay = parseInt(process.env.ARTIFICIAL_DELAY_MS || '0', 10);
    if (delay > 0) {
      await new Promise((resolve) => setTimeout(resolve, delay));
    }

    // Step 3: Validate business rules
    let newBalance = parseFloat(currentBalance.toString());
    const amt = parseFloat(amount.toString());
    if (eventType === EventType.DEBIT) {
      if (newBalance < amt) {
        this.logger.warn(`FAILED! Insufficient funds (Balance: ${newBalance}, Required: ${amt}).`, 'TransferService');
        throw new BadRequestException('Insufficient funds');
      }
      newBalance -= amt;
    } else {
      newBalance += amt;
    }

    // Step 4: INSERT new event
    const newVersion = maxVersion + 1;
    this.logger.log(`Appending ${eventType} event (${eventType === EventType.DEBIT ? '-' : '+'}${amt}) with Version: ${newVersion}...`, 'TransferService');

    const newEvent = this.eventRepo.create({
      accountId,
      version: newVersion,
      eventType,
      amount: amt,
    });

    try {
      const savedEvent = await this.eventRepo.save(newEvent);
      this.logger.log(`SUCCESS. New balance is ${newBalance}.`, 'TransferService');

      // Step 5: Update read model
      await this.balanceRepo.save({
        accountId,
        currentBalance: newBalance,
        lastVersion: newVersion,
      });
      this.logger.log(`Processed Version ${newVersion}. Updated Read Model balance to ${newBalance}.`, 'TransferService');

      return savedEvent;
    } catch (error: any) {
      // Step 6: On duplicate key error
      if (error.code === 'ER_DUP_ENTRY') {
        this.logger.warn(`FAILED! Version Conflict (Version ${newVersion} already exists).`, 'TransferService');
        throw new ConflictException({
          error: 'VERSION_CONFLICT',
          message: 'Concurrent update detected',
          conflictVersion: newVersion,
        });
      }
      this.logger.error(`Error saving event: ${error.message}`, error.stack, 'TransferService');
      throw new InternalServerErrorException('Database error');
    }
  }

  private async getCurrentState(accountId: string): Promise<{ currentBalance: number; maxVersion: number }> {
    const qb = this.eventRepo.createQueryBuilder('event');
    qb.select('MAX(event.version)', 'maxVersion')
      .where('event.accountId = :accountId', { accountId });
    
    const maxRes = await qb.getRawOne();
    const maxVersion = maxRes?.maxVersion ? parseInt(maxRes.maxVersion, 10) : 0;
    
    const balance = await this.balanceRepo.findOne({ where: { accountId } });
    const currentBalance = balance ? parseFloat(balance.currentBalance.toString()) : 0;
    
    return { currentBalance, maxVersion };
  }
}
