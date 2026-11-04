import type { AuditEvent } from './types';
let resolve: ((event: AuditEvent) => AuditEvent) | undefined;
export function registerRmAuditContext(fn: (event: AuditEvent) => AuditEvent) { resolve = fn; }
export function withRmAuditContext(event: AuditEvent): AuditEvent { return resolve?.(event) ?? event; }