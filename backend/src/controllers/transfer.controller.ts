import { Controller, Post, Body, Req } from '@nestjs/common';
import { TransferService } from '../services/transfer.service';
import { EventType } from '../entities/account-event.entity';

@Controller('transfer')
export class TransferController {
  constructor(private readonly transferService: TransferService) {}

  @Post()
  async transfer(@Body() body: { account_id: string; amount: number; event_type: EventType }, @Req() req: any) {
    try {
      const event = await this.transferService.transfer(body.account_id, body.amount, body.event_type);
      return {
        ...event,
        requestId: req.requestId,
      };
    } catch (e: any) {
      if (e.response && e.status === 409) {
         e.response.requestId = req.requestId;
      }
      throw e;
    }
  }
}
