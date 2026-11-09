/** Prototype policy only. No production authorization is inferred from persona state. */
import { createLocalList } from './local-store';
import { getPersonaId, getPersona, type DemoPersona } from './session';

export const ADMIN_ROLES = ['Practitioner','RM','Floating RM','RM Lead','EM','PM','Partner','Coach','Pursuit Lead','Admin','National RM Admin'] as const;
export type AdminRole = typeof ADMIN_ROLES[number];
export const PERMISSIONS = ['view people','edit bookings','approve','see rates','see revenue','see restricted fields','access Admin'] as const;
export type Permission = typeof PERMISSIONS[number];
export const RESTRICTED_FIELDS = ['leaving date','notice period','perf util %','compensation band','visa status','rates','revenue'] as const;
export type RestrictedField = typeof RESTRICTED_FIELDS[number];
export const permissionStore = createLocalList<{id:string; role:AdminRole; permission:Permission; allowed:boolean}>('atlas-admin-permissions');
export const fieldPolicyStore = createLocalList<{id:string;field:RestrictedField;roles:AdminRole[]}>('atlas-admin-fields');
let rmIdentity:()=>{role:string;name:string}=()=>({role:'rm',name:'Lisa'});
export function registerPolicyIdentity(resolve:typeof rmIdentity){rmIdentity=resolve;}
export function roleForPersona(persona:DemoPersona|null):AdminRole|null {
 return roleForId(persona?.id??null);
}
export function roleForId(id:string|null):AdminRole|null {
 const profile=getPersona()?.profileId;
 if(id==='resource-manager'&&profile)return profile==='sea-rm-lead'?'RM Lead':profile==='sea-admin'?'National RM Admin':'RM';
 if(id==='resource-manager'){const role=rmIdentity().role;return role==='rm-lead-director'?'RM Lead':role==='national-rm-admin'?'National RM Admin':role==='floating-rm'?'Floating RM':role==='pod-leader'?'Partner':'RM';}
 return id==='partner'?'Partner':id==='practitioner'?'Practitioner':id==='practice-manager'?'PM':id==='project-manager'?'PM':id==='regional-managing-partner'?'Partner':id==='engagement-manager'?'EM':id==='coach'?'Coach':id==='pursuit-lead'?'Pursuit Lead':null;
}
export const currentRole=()=>roleForId(getPersonaId());
export function defaultPermission(role:AdminRole,permission:Permission):boolean {
 if(permission==='access Admin')return role==='RM Lead'||role==='National RM Admin';
 if(permission==='view people')return true;
 if(permission==='edit bookings')return ['RM','Floating RM','RM Lead','National RM Admin'].includes(role);
 if(permission==='approve')return ['RM Lead','National RM Admin','PM','Partner'].includes(role);
 if(permission==='see rates'||permission==='see revenue')return ['RM Lead','National RM Admin','EM','PM','Partner'].includes(role);
 return ['RM Lead','National RM Admin','PM','Partner'].includes(role);
}
export function hasPermission(role:AdminRole|null,permission:Permission):boolean {
 if(!role)return false;
 // Admin eligibility is immutable: matrix cells cannot grant this to other roles.
 if(permission==='access Admin'&&role!=='RM Lead'&&role!=='National RM Admin')return false;
 return permissionStore.all().find(r=>r.role===role&&r.permission===permission)?.allowed??defaultPermission(role,permission);
}
export const canAccessAdmin=()=>hasPermission(currentRole(),'access Admin');
export function assertAdmin(){if(!canAccessAdmin())throw Error('Admin is restricted to RM Lead and National RM Admin.');}
export function fieldRoles(field:RestrictedField):AdminRole[]{const roles=fieldPolicyStore.all().find(r=>r.field===field)?.roles??(field==='rates'||field==='revenue'?['RM Lead','National RM Admin','EM','PM','Partner']:['RM Lead','National RM Admin','PM','Partner']);return roles.filter(role=>ADMIN_ROLES.includes(role));}
export function canSeeField(field:RestrictedField,role:AdminRole|null=currentRole()):boolean {
 return !!role&&fieldRoles(field).includes(role)&&hasPermission(role,field==='rates'?'see rates':field==='revenue'?'see revenue':'see restricted fields');
}
export function canSeeFieldLabel(label:string,role:AdminRole|null=currentRole()) {
 const fields:Record<string,RestrictedField>={'Leaving date':'leaving date','Notice period':'notice period','Performance rating':'perf util %','Perf util %':'perf util %','Compensation band':'compensation band','Visa status':'visa status','Rates':'rates','Revenue':'revenue'};
 const field=fields[label];return field?canSeeField(field,role):false;
}
export function usePolicyVersion(){const a=permissionStore.useVersion();const b=fieldPolicyStore.useVersion();return `${a}-${b}`;}