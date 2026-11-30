import { Publisher, Subjects, TicketUpdatedEvent } from '@rizwanalibuilds/ticketing-common';

export class TicketUpdatedPublisher extends Publisher<TicketUpdatedEvent> {
  subject: Subjects.TicketUpdated = Subjects.TicketUpdated;
}
