import { HandoffRecord, VerticalId } from '../types';

const HANDOFF_TTL_MS = 30 * 60 * 1000; // 30 minutos

export class HandoffManager {
  private getHandoffs: () => Record<string, HandoffRecord>;
  private saveHandoffs: (records: Record<string, HandoffRecord>) => void;

  constructor(
    getHandoffs: () => Record<string, HandoffRecord>,
    saveHandoffs: (records: Record<string, HandoffRecord>) => void
  ) {
    this.getHandoffs = getHandoffs;
    this.saveHandoffs = saveHandoffs;
  }

  private buildKey(verticalId: VerticalId, phone: string): string {
    const cleanPhone = phone.replace(/\D/g, '');
    return `${verticalId}:${cleanPhone}`;
  }

  public isPaused(verticalId: VerticalId, phone: string): boolean {
    const cleanPhone = phone.replace(/\D/g, '');
    const key = this.buildKey(verticalId, cleanPhone);
    const records = this.getHandoffs();
    const record = records[key] || records[cleanPhone];

    if (!record || !record.active) {
      return false;
    }

    if (new Date(record.expiresAt).getTime() <= Date.now()) {
      delete records[key];
      delete records[cleanPhone];
      this.saveHandoffs(records);
      return false;
    }

    return true;
  }

  public activateHandoff(
    verticalId: VerticalId,
    phone: string,
    reason = 'Intervención manual del operador'
  ): HandoffRecord {
    const cleanPhone = phone.replace(/\D/g, '');
    const key = this.buildKey(verticalId, cleanPhone);
    const records = this.getHandoffs();
    const expiresAt = new Date(Date.now() + HANDOFF_TTL_MS).toISOString();

    const record: HandoffRecord = {
      verticalId,
      phone: cleanPhone,
      active: true,
      expiresAt,
      reason,
    };

    delete records[cleanPhone];
    records[key] = record;
    this.saveHandoffs(records);
    return record;
  }

  public releaseHandoff(verticalId: VerticalId, phone: string): void {
    const cleanPhone = phone.replace(/\D/g, '');
    const key = this.buildKey(verticalId, cleanPhone);
    const records = this.getHandoffs();

    if (records[key] || records[cleanPhone]) {
      delete records[key];
      delete records[cleanPhone];
      this.saveHandoffs(records);
    }
  }

  public getActiveHandoffs(verticalId?: VerticalId): HandoffRecord[] {
    const records = this.getHandoffs();
    const now = Date.now();
    const activeList: HandoffRecord[] = [];
    let mutated = false;

    for (const key of Object.keys(records)) {
      const rec = records[key];
      if (rec.active && new Date(rec.expiresAt).getTime() > now) {
        if (!verticalId || !rec.verticalId || rec.verticalId === verticalId) {
          activeList.push(rec);
        }
      } else {
        delete records[key];
        mutated = true;
      }
    }

    if (mutated) {
      this.saveHandoffs(records);
    }

    return activeList;
  }
}