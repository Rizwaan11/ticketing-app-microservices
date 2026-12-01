import { Subjects, Publisher, OrderCancelledEvent } from '@rizwanalibuilds/ticketing-common';

export class OrderCancelledPublisher extends Publisher<OrderCancelledEvent> {
  subject: Subjects.OrderCancelled = Subjects.OrderCancelled;
}
