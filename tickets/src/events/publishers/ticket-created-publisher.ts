import { Publisher, Subjects, TicketCreatedEvent } from '@rizwanalibuilds/ticketing-common';

export class TicketCreatedPublisher extends Publisher<TicketCreatedEvent> {
  subject: Subjects.TicketCreated = Subjects.TicketCreated;
}
