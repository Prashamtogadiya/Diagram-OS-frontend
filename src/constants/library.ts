/**
 * System-design component library. Each entry becomes a `node` element:
 * a rounded card with a colored glyph, short badge and label. Categories
 * feed the tabs in the library panel.
 */

export interface LibraryItem {
  key: string;
  label: string;
  /** Short glyph rendered inside the node (2–4 chars). */
  badge: string;
  /** Category accent color. */
  color: string;
}

export interface LibraryCategory {
  id: string;
  label: string;
  items: LibraryItem[];
}

const aws = (key: string, label: string, badge: string): LibraryItem => ({ key, label, badge, color: '#f59e0b' });
const k8s = (key: string, label: string, badge: string): LibraryItem => ({ key, label, badge, color: '#3b82f6' });
const net = (key: string, label: string, badge: string): LibraryItem => ({ key, label, badge, color: '#10b981' });
const db = (key: string, label: string, badge: string): LibraryItem => ({ key, label, badge, color: '#8b5cf6' });
const queue = (key: string, label: string, badge: string): LibraryItem => ({ key, label, badge, color: '#ef4444' });
const auth = (key: string, label: string, badge: string): LibraryItem => ({ key, label, badge, color: '#06b6d4' });
const flow = (key: string, label: string, badge: string): LibraryItem => ({ key, label, badge, color: '#64748b' });

export const LIBRARY: LibraryCategory[] = [
  {
    id: 'aws',
    label: 'AWS',
    items: [
      aws('aws-api-gateway', 'API Gateway', 'APIG'),
      aws('aws-lambda', 'Lambda', 'λ'),
      aws('aws-ec2', 'EC2', 'EC2'),
      aws('aws-s3', 'S3', 'S3'),
      aws('aws-cloudfront', 'CloudFront', 'CF'),
      aws('aws-route53', 'Route 53', 'R53'),
      aws('aws-iam', 'IAM', 'IAM'),
      aws('aws-rds', 'RDS', 'RDS'),
      aws('aws-dynamodb', 'DynamoDB', 'DDB'),
      aws('aws-elasticache', 'ElastiCache', 'EC'),
      aws('aws-sns', 'SNS', 'SNS'),
      aws('aws-sqs', 'SQS', 'SQS'),
      aws('aws-vpc', 'VPC', 'VPC'),
      aws('aws-eks', 'EKS', 'EKS'),
      aws('aws-ecs', 'ECS', 'ECS'),
    ],
  },
  {
    id: 'k8s',
    label: 'Kubernetes',
    items: [
      k8s('k8s-cluster', 'Cluster', 'K8S'),
      k8s('k8s-pod', 'Pod', 'POD'),
      k8s('k8s-deployment', 'Deployment', 'DEP'),
      k8s('k8s-service', 'Service', 'SVC'),
      k8s('k8s-ingress', 'Ingress', 'ING'),
      k8s('k8s-statefulset', 'StatefulSet', 'STS'),
      k8s('k8s-configmap', 'ConfigMap', 'CM'),
      k8s('k8s-secret', 'Secret', 'SEC'),
      k8s('k8s-pvc', 'PVC', 'PVC'),
    ],
  },
  {
    id: 'network',
    label: 'Network',
    items: [
      net('net-cdn', 'CDN', 'CDN'),
      net('net-dns', 'DNS', 'DNS'),
      net('net-firewall', 'Firewall', 'FW'),
      net('net-reverse-proxy', 'Reverse Proxy', 'RP'),
      net('net-vpn', 'VPN', 'VPN'),
      net('net-gateway', 'Gateway', 'GW'),
      net('net-load-balancer', 'Load Balancer', 'LB'),
    ],
  },
  {
    id: 'db',
    label: 'Databases',
    items: [
      db('db-mongodb', 'MongoDB', 'MGO'),
      db('db-postgresql', 'PostgreSQL', 'PG'),
      db('db-mysql', 'MySQL', 'SQL'),
      db('db-redis', 'Redis', 'RDS'),
      db('db-elasticsearch', 'ElasticSearch', 'ES'),
      db('db-cassandra', 'Cassandra', 'CAS'),
      db('db-neo4j', 'Neo4j', 'N4J'),
    ],
  },
  {
    id: 'queues',
    label: 'Queues',
    items: [
      queue('q-kafka', 'Kafka', 'KFK'),
      queue('q-rabbitmq', 'RabbitMQ', 'RMQ'),
      queue('q-redis-streams', 'Redis Streams', 'RST'),
      queue('q-sqs', 'SQS', 'SQS'),
      queue('q-nats', 'NATS', 'NATS'),
    ],
  },
  {
    id: 'auth',
    label: 'Auth',
    items: [
      auth('auth-jwt', 'JWT', 'JWT'),
      auth('auth-oauth', 'OAuth', 'OA2'),
      auth('auth-firebase', 'Firebase Auth', 'FB'),
      auth('auth-clerk', 'Clerk', 'CLK'),
      auth('auth-auth0', 'Auth0', 'A0'),
    ],
  },
  {
    id: 'flow',
    label: 'Flowchart',
    items: [
      flow('flow-start', 'Start / End', '◯'),
      flow('flow-process', 'Process', '▭'),
      flow('flow-decision', 'Decision', '◇'),
      flow('flow-io', 'Input / Output', '▱'),
      flow('flow-loop', 'Loop', '↻'),
      flow('flow-swimlane', 'Swimlane', '☰'),
    ],
  },
];

/** Lookup a library item by key (used by the node renderer). */
const byKey = new Map(LIBRARY.flatMap((c) => c.items).map((item) => [item.key, item]));
export const libraryItem = (key: string): LibraryItem | undefined => byKey.get(key);

/** Connector kinds with display labels + accent colors. */
export const CONNECTOR_KINDS: { kind: string; label: string; color: string }[] = [
  { kind: 'http', label: 'HTTP', color: '#64748b' },
  { kind: 'https', label: 'HTTPS', color: '#10b981' },
  { kind: 'websocket', label: 'WebSocket', color: '#8b5cf6' },
  { kind: 'tcp', label: 'TCP', color: '#3b82f6' },
  { kind: 'udp', label: 'UDP', color: '#06b6d4' },
  { kind: 'kafka', label: 'Kafka Topic', color: '#ef4444' },
  { kind: 'redis', label: 'Redis', color: '#dc2626' },
  { kind: 'cron', label: 'Cron', color: '#f59e0b' },
  { kind: 'graphql', label: 'GraphQL', color: '#ec4899' },
  { kind: 'grpc', label: 'gRPC', color: '#14b8a6' },
  { kind: 'queue', label: 'Queue', color: '#f97316' },
  { kind: 'db', label: 'DB Connection', color: '#6366f1' },
];
