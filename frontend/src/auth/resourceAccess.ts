import { CUSTOMER_READ_ONLY, canWrite, isStaff } from './session';

/** May add, change or delete this resource's records. Customers may not
 *  write what the idea gives them only to read; the API refuses it too. */
export function canWriteResource(role: string | null | undefined, resource: string): boolean {
  if (!canWrite(role)) return false;
  if (isStaff(role)) return true;
  const res = String(resource || '').replace(/^\/?api\//, '').split(/[/?]/)[0].replace(/-/g, '_');
  return !CUSTOMER_READ_ONLY.includes(res);
}

