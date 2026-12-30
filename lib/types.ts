export type Role='admin'|'semi_admin'|'manager'|'employee';export type LeadStatus='new'|'researched'|'draft_ready'|'assigned'|'approved'|'sent'|'replied'|'meeting'|'client'|'declined';
export interface Lead{id:string;company:string;website:string;country:string;service:string;score:number;status:LeadStatus;pain:string;contact:string;source:string;addedBy:string;reviewer?:string;draft?:string}
export const OWNER_CREDIT='Muhammad Mehboob - Project Manager';
