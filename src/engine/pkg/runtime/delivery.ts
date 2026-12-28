export interface Delivered {
  serial: number;
  ms: number;
  worker: number;
  uploads: number;
  operation: string;
  longest: number;
  input?: number;
  bytes: number;
  temporal: boolean;
}
export const delivery = {
  webgl: false,
  active: false, sent: 0, shown: 0, replaced: 0, failed: '', rigJobs: 0, poses: 0, hierarchies: 0,
  observe: null as null | ((read: Delivered) => void),
  input: null as null | (() => void),
  drain: null as null | ((pictureOnly?: boolean) => Promise<void>),
};
