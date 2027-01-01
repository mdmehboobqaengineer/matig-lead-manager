export type Role='super_admin'|'admin'|'semi_admin'|'manager'|'employee';
export type LeadStatus='new'|'researched'|'draft_ready'|'assigned'|'approved'|'sent'|'replied'|'meeting'|'client'|'declined';
export interface Lead{id:string;company:string;website:string;country:string;service:string;score:number;status:LeadStatus;pain:string;contact:string;source:string;addedBy:string;reviewer?:string;draft?:string;draftSubject?:string;createdAt?:string;urgent?:string;deletedAt?:string;deleteRequestedBy?:string;decisionMaker?:string}
export interface Profile{id:string;email:string;full_name:string|null;role:Role;is_owner_secret:boolean;phone?:string|null;title?:string|null;bio?:string|null;avatar_url?:string|null;permissions?:any}
export const OWNER_CREDIT='Muhammad Mehboob - Project Manager';
