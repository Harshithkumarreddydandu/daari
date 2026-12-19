import {managedCloudConfig} from './managed-cloud.mjs';
const clean=(value,max=240)=>typeof value==='string'?value.trim().slice(0,max):'';
export function publicConfiguration(env={}){
 const managed=managedCloudConfig(env);
 const operatorName=clean(env.DAARI_OPERATOR_NAME,120),support=clean(env.DAARI_SUPPORT_EMAIL,254);
 const supportEmail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(support)&&!/[\r\n]/.test(support)?support:null;
 const phone=clean(env.DAARI_SUPPORT_PHONE,40);
 const supportPhone=/^\+[1-9]\d{7,14}$/.test(phone)?phone:null;
 const date=clean(env.DAARI_POLICY_EFFECTIVE_DATE,10);
 const effectiveDate=/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date?date:null;
 const retention=clean(env.DAARI_BACKUP_RETENTION_NOTICE,1000);
 return {operatorName:operatorName||null,supportEmail,supportPhone,effectiveDate,retentionNotice:retention||null,policyConfigured:!!(operatorName&&supportEmail&&effectiveDate&&retention),accountDeletion:{enabled:!!managed,phoneEnabled:!!managed&&env.DAARI_PHONE_AUTH_ENABLED==='true',authOrigin:managed?.origin||null,publishableKey:managed?.key||null},paths:{privacy:'/privacy',support:'/support',accountDeletion:'/delete-account'}};
}
