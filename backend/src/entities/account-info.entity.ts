import { Entity, PrimaryColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('account_info')
export class AccountInfo {
  @PrimaryColumn({ name: 'account_id' })
  accountId: string;

  @Column({ nullable: true })
  name: string;

  @Column({ nullable: true })
  address: string;

  @Column({ nullable: true })
  phone: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
