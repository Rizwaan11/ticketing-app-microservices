import { Publisher, OrderCreatedEvent, Subjects } from '@rizwanalibuilds/ticketing-common';

export class OrderCreatedPublisher extends Publisher<OrderCreatedEvent> {
  subject: Subjects.OrderCreated = Subjects.OrderCreated;
}
