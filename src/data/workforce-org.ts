/** Canonical workforce organisation; legacy editable reporting groups remain intact. */
import type { Capability, Practitioner } from './types';

export interface OfferingPortfolio { id: string; name: string }
export interface WorkforceOffering { id: string; name: string; offeringPortfolioId: string }
export interface SubOffering { id: string; name: string; offeringId: string; capability: Capability; skills: string[] }

export const offeringPortfolios: OfferingPortfolio[] = [
  { id: 'op-tt', name: 'Technology & Transformation' },
  { id: 'op-hc', name: 'Human Capital' },
  { id: 'op-sr', name: 'Strategy & Risk' },
];
export const workforceOfferings: WorkforceOffering[] = [
  ['sap', 'SAP', 'op-tt'], ['finance', 'Finance Transformation', 'op-tt'],
  ['supply', 'Supply Chain', 'op-tt'], ['ai', 'AI & Data', 'op-tt'],
  ['cloud', 'Cloud', 'op-tt'], ['apps', 'Application Management Services', 'op-tt'],
  ['integration', 'Integration', 'op-tt'], ['platform', 'Platform Engineering', 'op-tt'],
  ['cyber', 'Cyber', 'op-tt'], ['workforce', 'Workforce Transformation', 'op-hc'],
  ['hr', 'HR Transformation', 'op-hc'], ['change', 'Organisation & Change', 'op-hc'],
  ['strategy', 'Strategy', 'op-sr'], ['risk', 'Risk', 'op-sr'],
].map(([id, name, offeringPortfolioId]) => ({ id: `off-${id}`, name: name ?? '', offeringPortfolioId: offeringPortfolioId ?? '' }));

export const subOfferings: SubOffering[] = [
  { id: 'sub-sap', name: 'SAP S/4HANA', offeringId: 'off-sap', capability: 'ERP', skills: ['SAP S/4HANA', 'SAP BTP', 'ERP Migration'] },
  { id: 'sub-finance', name: 'Finance Operations', offeringId: 'off-finance', capability: 'Finance Transformation', skills: ['Oracle Fusion', 'IFRS 17', 'Financial Modelling'] },
  { id: 'sub-supply', name: 'Supply Chain Planning', offeringId: 'off-supply', capability: 'ERP', skills: ['SAP IBP', 'Supply Chain Planning', 'SAP S/4HANA'] },
  { id: 'sub-ai', name: 'Data & AI Engineering', offeringId: 'off-ai', capability: 'AI & Data', skills: ['Python', 'Databricks', 'MLOps'] },
  { id: 'sub-cloud', name: 'Cloud Engineering', offeringId: 'off-cloud', capability: 'Cloud', skills: ['Azure', 'AWS', 'Terraform'] },
  { id: 'sub-apps', name: 'Application Operations', offeringId: 'off-apps', capability: 'Application Management Services', skills: ['ITIL 4', 'ServiceNow', 'SLA Management'] },
  { id: 'sub-integration', name: 'API & Integration', offeringId: 'off-integration', capability: 'Integration', skills: ['MuleSoft', 'Kafka', 'API Design'] },
  { id: 'sub-platform', name: 'Platform Reliability', offeringId: 'off-platform', capability: 'Platform Engineering', skills: ['Kubernetes', 'GitOps', 'Platform SRE'] },
  { id: 'sub-cyber', name: 'Cyber Defence', offeringId: 'off-cyber', capability: 'Cyber', skills: ['Zero Trust', 'IAM', 'SOC Operations'] },
  { id: 'sub-workforce', name: 'Workforce Strategy', offeringId: 'off-workforce', capability: 'Strategy', skills: ['Workforce Planning', 'Skills Strategy', 'Operating Model Design'] },
  { id: 'sub-hr', name: 'HR Technology', offeringId: 'off-hr', capability: 'ERP', skills: ['Workday', 'SAP SuccessFactors', 'HR Service Delivery'] },
  { id: 'sub-change', name: 'Organisation Design & Change', offeringId: 'off-change', capability: 'Strategy', skills: ['Change Management', 'Organisation Design', 'Culture Transformation'] },
  { id: 'sub-strategy', name: 'Business Strategy', offeringId: 'off-strategy', capability: 'Strategy', skills: ['Operating Model Design', 'Process Mining', 'Financial Modelling'] },
  { id:'sub-hc-owt',name:'Organisation & Workforce Transformation (HC OWT)',offeringId:'off-workforce',capability:'Strategy',skills:['Organisation Design','Workforce Planning','Change Management'] },
  { id: 'sub-risk', name: 'Regulatory Risk', offeringId: 'off-risk', capability: 'Risk', skills: ['Basel III', 'PDPA', 'Data Governance'] },
];

export function workforceOrgPath(p: Pick<Practitioner, 'capability'> & { subOfferingId?: string }) {
  const sub = subOfferings.find(s => s.id === p.subOfferingId) ?? subOfferings.find(s => s.capability === p.capability);
  const offering = workforceOfferings.find(o => o.id === sub?.offeringId);
  const portfolio = offeringPortfolios.find(o => o.id === offering?.offeringPortfolioId);
  if (!sub || !offering || !portfolio) throw new Error(`Missing workforce organisation for ${p.capability}`);
  return { subOfferingId: sub.id, subOffering: sub.name, offeringId: offering.id, offeringPortfolioId: portfolio.id, offeringPortfolio: portfolio.name };
}