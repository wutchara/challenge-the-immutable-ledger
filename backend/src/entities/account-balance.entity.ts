import { Entity, PrimaryColumn, Column, UpdateDateColumn } from 'typeorm';

@Entity('account_balances')
export class AccountBalance {
  @PrimaryColumn({ name: 'account_id' })
  accountId: string;

  @Column({ type: 'decimal', precision: 10, scale: 2, name: 'current_balance' })
  currentBalance: number;

  @Column({ name: 'last_version' })
  lastVersion: number;

  @UpdateDateColumn({ name: 'last_updated_at' })
  lastUpdatedAt: Date;
}
