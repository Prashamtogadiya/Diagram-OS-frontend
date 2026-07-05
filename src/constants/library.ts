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

const mk = (color: string) =>
  (key: string, label: string, badge: string): LibraryItem => ({ key, label, badge, color });

const generic = mk('#6366f1');
const client = mk('#0ea5e9');
const aws = mk('#f59e0b');
const gcp = mk('#4285f4');
const azure = mk('#0078d4');
const k8s = mk('#3b82f6');
const net = mk('#10b981');
const db = mk('#8b5cf6');
const queue = mk('#ef4444');
const auth = mk('#06b6d4');
const obs = mk('#eab308');
const devops = mk('#14b8a6');
const flow = mk('#64748b');

export const LIBRARY: LibraryCategory[] = [
  {
    id: 'compute',
    label: 'Compute',
    items: [
      generic('svc-client', 'Client', 'CLI'),
      generic('svc-server', 'Server', 'SRV'),
      generic('svc-microservice', 'Microservice', 'μSVC'),
      generic('svc-monolith', 'Monolith', 'MONO'),
      generic('svc-api', 'API Service', 'API'),
      generic('svc-api-gateway', 'API Gateway', 'GW'),
      generic('svc-web-server', 'Web Server', 'WEB'),
      generic('svc-app-server', 'App Server', 'APP'),
      generic('svc-serverless', 'Serverless Fn', 'ƒ'),
      generic('svc-worker', 'Worker', 'WRK'),
      generic('svc-container', 'Container', 'CTR'),
      generic('svc-vm', 'Virtual Machine', 'VM'),
      generic('svc-load-balancer', 'Load Balancer', 'LB'),
      generic('svc-reverse-proxy', 'Reverse Proxy', 'RP'),
      generic('svc-cache', 'Cache', 'CACHE'),
      generic('svc-cdn', 'CDN', 'CDN'),
      generic('svc-object-store', 'Object Storage', 'OBJ'),
      generic('svc-file-store', 'File Storage', 'FS'),
      generic('svc-blob', 'Blob Storage', 'BLOB'),
      generic('svc-search', 'Search Engine', 'SRCH'),
      generic('svc-scheduler', 'Scheduler / Cron', 'CRON'),
      generic('svc-webhook', 'Webhook', 'HOOK'),
      generic('svc-rate-limiter', 'Rate Limiter', 'RL'),
      generic('svc-service-mesh', 'Service Mesh', 'MESH'),
      generic('svc-config', 'Config Service', 'CFG'),
      generic('svc-feature-flags', 'Feature Flags', 'FLAG'),
      generic('svc-ml-model', 'ML Model', 'ML'),
      generic('svc-analytics', 'Analytics', 'ANL'),
      generic('svc-data-warehouse', 'Data Warehouse', 'DWH'),
      generic('svc-etl', 'ETL Pipeline', 'ETL'),
      generic('svc-stream', 'Stream Processor', 'STRM'),
    ],
  },
  {
    id: 'clients',
    label: 'Clients',
    items: [
      client('cl-browser', 'Browser', 'WWW'),
      client('cl-web', 'Web App', 'WEB'),
      client('cl-mobile', 'Mobile App', 'MOB'),
      client('cl-ios', 'iOS App', 'iOS'),
      client('cl-android', 'Android App', 'DRD'),
      client('cl-desktop', 'Desktop App', 'DSK'),
      client('cl-cli', 'CLI', 'CLI'),
      client('cl-iot', 'IoT Device', 'IOT'),
      client('cl-third-party', 'Third-party', '3RD'),
    ],
  },
  {
    id: 'aws',
    label: 'AWS',
    items: [
      aws('aws-api-gateway', 'API Gateway', 'APIG'),
      aws('aws-lambda', 'Lambda', 'λ'),
      aws('aws-ec2', 'EC2', 'EC2'),
      aws('aws-fargate', 'Fargate', 'FAR'),
      aws('aws-s3', 'S3', 'S3'),
      aws('aws-efs', 'EFS', 'EFS'),
      aws('aws-cloudfront', 'CloudFront', 'CF'),
      aws('aws-route53', 'Route 53', 'R53'),
      aws('aws-elb', 'Elastic LB', 'ELB'),
      aws('aws-iam', 'IAM', 'IAM'),
      aws('aws-cognito', 'Cognito', 'COG'),
      aws('aws-secrets', 'Secrets Mgr', 'SEC'),
      aws('aws-rds', 'RDS', 'RDS'),
      aws('aws-aurora', 'Aurora', 'AUR'),
      aws('aws-dynamodb', 'DynamoDB', 'DDB'),
      aws('aws-redshift', 'Redshift', 'RSH'),
      aws('aws-elasticache', 'ElastiCache', 'ECACHE'),
      aws('aws-sns', 'SNS', 'SNS'),
      aws('aws-sqs', 'SQS', 'SQS'),
      aws('aws-kinesis', 'Kinesis', 'KIN'),
      aws('aws-eventbridge', 'EventBridge', 'EVB'),
      aws('aws-step', 'Step Functions', 'SFN'),
      aws('aws-cloudwatch', 'CloudWatch', 'CW'),
      aws('aws-vpc', 'VPC', 'VPC'),
      aws('aws-eks', 'EKS', 'EKS'),
      aws('aws-ecs', 'ECS', 'ECS'),
      aws('aws-ses', 'SES', 'SES'),
    ],
  },
  {
    id: 'gcp',
    label: 'GCP',
    items: [
      gcp('gcp-compute', 'Compute Engine', 'GCE'),
      gcp('gcp-functions', 'Cloud Functions', 'GCF'),
      gcp('gcp-run', 'Cloud Run', 'RUN'),
      gcp('gcp-gke', 'GKE', 'GKE'),
      gcp('gcp-storage', 'Cloud Storage', 'GCS'),
      gcp('gcp-bigquery', 'BigQuery', 'BQ'),
      gcp('gcp-sql', 'Cloud SQL', 'SQL'),
      gcp('gcp-firestore', 'Firestore', 'FS'),
      gcp('gcp-spanner', 'Spanner', 'SPN'),
      gcp('gcp-pubsub', 'Pub/Sub', 'PS'),
      gcp('gcp-cdn', 'Cloud CDN', 'CDN'),
      gcp('gcp-lb', 'Load Balancing', 'LB'),
    ],
  },
  {
    id: 'azure',
    label: 'Azure',
    items: [
      azure('az-vm', 'Virtual Machine', 'VM'),
      azure('az-functions', 'Functions', 'FN'),
      azure('az-aks', 'AKS', 'AKS'),
      azure('az-app-service', 'App Service', 'APP'),
      azure('az-blob', 'Blob Storage', 'BLOB'),
      azure('az-cosmos', 'Cosmos DB', 'COS'),
      azure('az-sql', 'SQL Database', 'SQL'),
      azure('az-service-bus', 'Service Bus', 'SB'),
      azure('az-event-hub', 'Event Hub', 'EH'),
      azure('az-cdn', 'CDN', 'CDN'),
    ],
  },
  {
    id: 'k8s',
    label: 'Kubernetes',
    items: [
      k8s('k8s-cluster', 'Cluster', 'K8S'),
      k8s('k8s-node', 'Node', 'NODE'),
      k8s('k8s-pod', 'Pod', 'POD'),
      k8s('k8s-deployment', 'Deployment', 'DEP'),
      k8s('k8s-replicaset', 'ReplicaSet', 'RS'),
      k8s('k8s-service', 'Service', 'SVC'),
      k8s('k8s-ingress', 'Ingress', 'ING'),
      k8s('k8s-statefulset', 'StatefulSet', 'STS'),
      k8s('k8s-daemonset', 'DaemonSet', 'DS'),
      k8s('k8s-job', 'Job / CronJob', 'JOB'),
      k8s('k8s-configmap', 'ConfigMap', 'CM'),
      k8s('k8s-secret', 'Secret', 'SEC'),
      k8s('k8s-pvc', 'PVC', 'PVC'),
      k8s('k8s-hpa', 'HPA', 'HPA'),
      k8s('k8s-namespace', 'Namespace', 'NS'),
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
      net('net-forward-proxy', 'Forward Proxy', 'FP'),
      net('net-vpn', 'VPN', 'VPN'),
      net('net-gateway', 'Gateway', 'GW'),
      net('net-load-balancer', 'Load Balancer', 'LB'),
      net('net-waf', 'WAF', 'WAF'),
      net('net-nat', 'NAT', 'NAT'),
      net('net-router', 'Router', 'RTR'),
      net('net-switch', 'Switch', 'SW'),
    ],
  },
  {
    id: 'db',
    label: 'Databases',
    items: [
      db('db-postgresql', 'PostgreSQL', 'PG'),
      db('db-mysql', 'MySQL', 'SQL'),
      db('db-mariadb', 'MariaDB', 'MDB'),
      db('db-sqlite', 'SQLite', 'LITE'),
      db('db-mongodb', 'MongoDB', 'MGO'),
      db('db-redis', 'Redis', 'RDS'),
      db('db-memcached', 'Memcached', 'MEM'),
      db('db-elasticsearch', 'ElasticSearch', 'ES'),
      db('db-cassandra', 'Cassandra', 'CAS'),
      db('db-cockroach', 'CockroachDB', 'CRDB'),
      db('db-neo4j', 'Neo4j', 'N4J'),
      db('db-influx', 'InfluxDB', 'IFX'),
      db('db-clickhouse', 'ClickHouse', 'CH'),
      db('db-snowflake', 'Snowflake', 'SNW'),
      db('db-bigquery', 'BigQuery', 'BQ'),
      db('db-dynamodb', 'DynamoDB', 'DDB'),
    ],
  },
  {
    id: 'queues',
    label: 'Messaging',
    items: [
      queue('q-kafka', 'Kafka', 'KFK'),
      queue('q-rabbitmq', 'RabbitMQ', 'RMQ'),
      queue('q-redis-streams', 'Redis Streams', 'RST'),
      queue('q-sqs', 'SQS', 'SQS'),
      queue('q-nats', 'NATS', 'NATS'),
      queue('q-pubsub', 'Pub/Sub', 'PS'),
      queue('q-activemq', 'ActiveMQ', 'AMQ'),
      queue('q-mqtt', 'MQTT Broker', 'MQTT'),
      queue('q-eventbus', 'Event Bus', 'BUS'),
    ],
  },
  {
    id: 'auth',
    label: 'Auth',
    items: [
      auth('auth-jwt', 'JWT', 'JWT'),
      auth('auth-oauth', 'OAuth 2.0', 'OA2'),
      auth('auth-oidc', 'OIDC', 'OIDC'),
      auth('auth-saml', 'SAML / SSO', 'SSO'),
      auth('auth-firebase', 'Firebase Auth', 'FB'),
      auth('auth-clerk', 'Clerk', 'CLK'),
      auth('auth-auth0', 'Auth0', 'A0'),
      auth('auth-keycloak', 'Keycloak', 'KC'),
      auth('auth-cognito', 'Cognito', 'COG'),
    ],
  },
  {
    id: 'observability',
    label: 'Observability',
    items: [
      obs('obs-prometheus', 'Prometheus', 'PROM'),
      obs('obs-grafana', 'Grafana', 'GRAF'),
      obs('obs-datadog', 'Datadog', 'DD'),
      obs('obs-sentry', 'Sentry', 'SEN'),
      obs('obs-elk', 'ELK Stack', 'ELK'),
      obs('obs-kibana', 'Kibana', 'KBN'),
      obs('obs-jaeger', 'Jaeger', 'JGR'),
      obs('obs-otel', 'OpenTelemetry', 'OTEL'),
      obs('obs-newrelic', 'New Relic', 'NR'),
      obs('obs-pagerduty', 'PagerDuty', 'PD'),
    ],
  },
  {
    id: 'devops',
    label: 'DevOps',
    items: [
      devops('do-docker', 'Docker', 'DKR'),
      devops('do-nginx', 'Nginx', 'NGX'),
      devops('do-haproxy', 'HAProxy', 'HAP'),
      devops('do-jenkins', 'Jenkins', 'JNK'),
      devops('do-github-actions', 'GitHub Actions', 'GHA'),
      devops('do-gitlab-ci', 'GitLab CI', 'GLC'),
      devops('do-terraform', 'Terraform', 'TF'),
      devops('do-ansible', 'Ansible', 'ANS'),
      devops('do-argocd', 'ArgoCD', 'ARG'),
      devops('do-helm', 'Helm', 'HELM'),
      devops('do-vault', 'Vault', 'VLT'),
      devops('do-consul', 'Consul', 'CSL'),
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
      flow('flow-database', 'Data Store', '⛁'),
      flow('flow-document', 'Document', '📄'),
    ],
  },
];

/** Flat, searchable list of every library item (with its category label). */
export const LIBRARY_ITEMS: (LibraryItem & { category: string })[] = LIBRARY.flatMap((c) =>
  c.items.map((item) => ({ ...item, category: c.label })),
);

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
