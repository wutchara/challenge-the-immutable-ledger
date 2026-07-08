import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Unique } from 'typeorm';

export enum EventType {
  CREDIT = 'CREDIT',
  DEBIT = 'DEBIT',
}

@Entity('account_events')
@Unique(['accountId', 'version'])
export class AccountEvent {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'account_id' })
  accountId: string;

  @Column()
  version: number;

  @Column({ type: 'enum', enum: EventType, name: 'event_type' })
  eventType: EventType;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
