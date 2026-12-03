# ticketing-app-microservices

A ticket marketplace built as a set of small services. Users sign up, list
tickets for sale, reserve a ticket as an order, and pay for it with Stripe.
An unpaid order expires after 15 minutes and the ticket is released again.

## Architecture

```mermaid
flowchart LR
    Browser --> Ingress["ingress-nginx<br/>ticketing.dev"]

    Ingress -->|"/api/users"| Auth
    Ingress -->|"/api/tickets"| Tickets
    Ingress -->|"/api/orders"| Orders
    Ingress -->|"/api/payments"| Payments
    Ingress -->|"everything else"| Client

    Auth --- AuthDB[("MongoDB")]
    Tickets --- TicketsDB[("MongoDB")]
    Orders --- OrdersDB[("MongoDB")]
    Payments --- PaymentsDB[("MongoDB")]
    Expiration --- Redis[("Redis")]

    Tickets <-.-> NATS{{"NATS Streaming"}}
    Orders <-.-> NATS
    Payments <-.-> NATS
    Expiration <-.-> NATS

    Payments --> Stripe["Stripe API"]
```

| Folder | What it does | Built with |
|---|---|---|
| `auth` | Sign up, sign in, sign out, current user | Express, MongoDB, JWT in a cookie |
| `tickets` | Create, read and update tickets | Express, MongoDB, NATS |
| `orders` | Reserve tickets and track order status | Express, MongoDB, NATS |
| `payments` | Charge orders through Stripe | Express, MongoDB, NATS, Stripe |
| `expiration` | Expire unpaid orders after a delay | Bull, Redis, NATS |
| `client` | Server-rendered web interface | Next.js, React |
| `common` | Shared errors, middlewares and event types | npm package |
| `nats-test` | Small publisher and listener for trying out NATS by hand | Node, TypeScript |
| `infra/k8s` | Kubernetes manifests for everything above | YAML |

Each service that stores data has its own MongoDB. Traffic enters through an
ingress-nginx gateway, which sends `/api/users` to auth, `/api/tickets` to
tickets, `/api/orders` to orders, `/api/payments` to payments and everything
else to the client.

## How the services talk to each other

Services never call each other directly. They publish events to NATS Streaming
and listen for the ones they care about. This is what happens when someone
places an order:

```mermaid
sequenceDiagram
    actor User
    participant Orders
    participant NATS
    participant Tickets
    participant Payments
    participant Expiration

    User->>Orders: POST /api/orders
    Orders->>NATS: order:created
    NATS-->>Tickets: lock the ticket (set orderId)
    Tickets->>NATS: ticket:updated
    NATS-->>Orders: refresh its copy of the ticket
    NATS-->>Payments: store a copy of the order
    NATS-->>Expiration: start a 15 minute timer

    alt the user pays in time
        User->>Payments: POST /api/payments
        Payments->>Payments: charge the card with Stripe
        Payments->>NATS: payment:created
        NATS-->>Orders: mark the order complete
    else the timer runs out first
        Expiration->>NATS: expiration:complete
        NATS-->>Orders: cancel the order
        Orders->>NATS: order:cancelled
        NATS-->>Tickets: unlock the ticket
    end
```

| Event | Published by | Handled by |
|---|---|---|
| `ticket:created`, `ticket:updated` | tickets | orders keeps its own copy of each ticket |
| `order:created` | orders | tickets locks the ticket, payments copies the order, expiration starts a timer |
| `order:cancelled` | orders | tickets unlocks the ticket, payments marks its copy cancelled |
| `expiration:complete` | expiration | orders cancels the order if it is still unpaid |
| `payment:created` | payments | orders marks the order complete |

An order moves through three states:

```mermaid
stateDiagram-v2
    [*] --> Created
    Created --> Cancelled: user cancels or the timer expires
    Created --> Complete: payment succeeds
    Cancelled --> [*]
    Complete --> [*]
```

Every event carries a version number, so a listener only applies an update when
it is the next one in sequence. A message that arrives early is not
acknowledged and NATS delivers it again later.

```mermaid
sequenceDiagram
    participant Tickets
    participant NATS
    participant Orders

    Note over Orders: holds ticket at version 0
    Tickets->>NATS: ticket:updated, version 1
    Tickets->>NATS: ticket:updated, version 2
    NATS-->>Orders: version 2 arrives first
    Note over Orders: expects version 1, so it throws and does not ack
    NATS-->>Orders: version 1
    Note over Orders: applies it and acks
    NATS-->>Orders: version 2 again, after the ack wait
    Note over Orders: applies it and acks
```

## Shared package

`common` is published to npm as `@rizwanalibuilds/ticketing-common` and holds
the error classes, the auth middlewares, the event interfaces and the base
`Publisher` and `Listener` classes. The backend services install it like any
other dependency. To change it, edit `common/`, bump the version in
`common/package.json`, run `npm run build` and `npm publish`, then update the
version in the services that use it.

## Run it locally

You need Docker Desktop with Kubernetes turned on, Skaffold, and the
ingress-nginx controller installed in the cluster:

```bash
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/controller-v1.11.2/deploy/static/provider/cloud/deploy.yaml
```

1. Add `127.0.0.1 ticketing.dev` to your hosts file.
2. Create the secrets the services read:

```bash
kubectl create secret generic jwt-secret --from-literal=JWT_KEY=<any value>
kubectl create secret generic stripe-secret --from-literal=STRIPE_KEY=<your Stripe test secret key>
```

The Stripe secret key is only needed for payments. A test key from a free
Stripe account works. Do not commit real keys. The client ships with a Stripe
publishable test key, which is safe to publish. To use your own, create a
`stripe-publishable` secret with the key `STRIPE_PUBLISHABLE_KEY`.

3. Start everything:

```bash
skaffold dev
```

4. Open https://ticketing.dev. The local certificate is self-signed, so the
browser will warn you once. Sign up, create a ticket, order it, and pay with the
Stripe test card `4242 4242 4242 4242` (any future date, any CVC).

## Tests

The auth, tickets, orders and payments services have Jest tests that run
against an in-memory MongoDB. NATS and Stripe are mocked, so no external
account is needed.

```bash
cd auth
npm ci
npm run test:ci
```

The first run downloads a MongoDB binary, which takes a minute.

## CI/CD

- `tests.yml` runs the tests of the four services in parallel on every push and
  pull request, and caches the MongoDB binary between runs.
- `build-push.yml` builds the six images and pushes them to Docker Hub as
  `rizwan181/<service>`, tagged `latest` and with the commit SHA, when `main`
  changes. It needs two repository secrets: `DOCKER_USERNAME` and
  `DOCKER_PASSWORD` (a Docker Hub access token).
