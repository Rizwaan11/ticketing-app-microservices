import {
  Subjects,
  Publisher,
  ExpirationCompleteEvent,
} from '@rizwanalibuilds/ticketing-common';

export class ExpirationCompletePublisher extends Publisher<ExpirationCompleteEvent> {
  subject: Subjects.ExpirationComplete = Subjects.ExpirationComplete;
}
