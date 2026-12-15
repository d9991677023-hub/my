export type DisplayMode = 'standalone' | 'browser';

export type ServiceWorkerStatus = 'active' | 'inactive' | 'unsupported';

export type PersistenceStatus = 'persisted' | 'not-persisted' | 'unsupported' | 'checking';

export interface StorageDiagnostics {
  persistence: PersistenceStatus;
  usageBytes: number | null;
  quotaBytes: number | null;
  availableBytes: number | null;
}

export interface ServiceWorkerDiagnostics {
  status: ServiceWorkerStatus;
  detail: string;
}

export interface UpdateCheckState {
  checking: boolean;
  message: string | null;
}
