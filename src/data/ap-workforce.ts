/** Lazy, fictional full-firm roster. The legacy story arrays are never expanded. */
import { enrichPractitioner } from './rm-fields';
import { practitioners } from './seed';
import { subOfferings, workforceOfferings, offeringPortfolios } from './workforce-org';
import { CONTRACTED_FTES, workforceHash } from './workforce-fields';
import { GRADES, INDUSTRIES, PRODUCTS, SKILL_SETS, type Practitioner, type PractitionerInput } from './types';
import { getActiveRegion } from '@/config/regions';
import { getSeaData } from './sea-seed';
import { hasRetiredReference } from './workforce-retirement';

export const AP_WORKFORCE_TARGET = 3500;
export const AP_WORKFORCE_COUNTRIES = ['Australia', 'New Zealand', 'Singapore', 'Malaysia', 'Indonesia', 'Thailand', 'Vietnam', 'Philippines', 'Japan', 'China', 'Hong Kong', 'Taiwan', 'Korea'] as const;

interface Market { code: string; target: number; city: string; timezone: string; language: string; given: string[]; family: string[]; familyFirst?: boolean }
const markets: Record<(typeof AP_WORKFORCE_COUNTRIES)[number], Market> = {
  Australia: { code: 'AU', target: 650, city: 'Melbourne', timezone: 'Australia/Melbourne', language: 'English', given: ['Amelia', 'Oliver', 'Charlotte', 'Noah', 'Matilda', 'Lachlan', 'Isla', 'Ethan'], family: ['Hartley', 'Wilson', 'Campbell', 'Reid', 'Nguyen', 'Patel', 'Chen', 'Murphy'] },
  'New Zealand': { code: 'NZ', target: 150, city: 'Auckland', timezone: 'Pacific/Auckland', language: 'English', given: ['Aroha', 'James', 'Maia', 'Wiremu', 'Sophie', 'Jack', 'Anika', 'Leo'], family: ['Williams', 'Thompson', 'Rangi', 'Walker', 'Taylor', 'Singh', 'Chen', 'Martin'] },
  Singapore: { code: 'SG', target: 350, city: 'Singapore', timezone: 'Asia/Singapore', language: 'English', given: ['Wei Ling', 'Jia Hui', 'Arjun', 'Priya', 'Nurul', 'Hafiz', 'Rachel', 'Daniel'], family: ['Tan', 'Lim', 'Menon', 'Nair', 'Rahman', 'Ismail', 'Lee', 'Wong'] },
  Malaysia: { code: 'MY', target: 300, city: 'Kuala Lumpur', timezone: 'Asia/Kuala_Lumpur', language: 'Malay', given: ['Aiman', 'Nurul', 'Wei Ling', 'Jun Wei', 'Kumar', 'Priya', 'Siti', 'Hafiz'], family: ['Ismail', 'Abdullah', 'Tan', 'Wong', 'Ramasamy', 'Krishnan', 'Hassan', 'Yusof'] },
  Indonesia: { code: 'ID', target: 240, city: 'Jakarta', timezone: 'Asia/Jakarta', language: 'Bahasa Indonesia', given: ['Budi', 'Dewi', 'Agus', 'Rina', 'Fajar', 'Indah', 'Hendra', 'Citra'], family: ['Santoso', 'Wijaya', 'Pratama', 'Saputra', 'Hidayat', 'Kusuma', 'Nugroho', 'Siregar'] },
  Thailand: { code: 'TH', target: 200, city: 'Bangkok', timezone: 'Asia/Bangkok', language: 'Thai', given: ['Somchai', 'Nattaya', 'Thanawat', 'Kanya', 'Pongsak', 'Ploy', 'Wichai', 'Siriporn'], family: ['Saetang', 'Wongsakul', 'Chaiyaporn', 'Boonmee', 'Sukjai', 'Rattanakul', 'Thongchai', 'Prasert'] },
  Vietnam: { code: 'VN', target: 180, city: 'Hanoi', timezone: 'Asia/Ho_Chi_Minh', language: 'Vietnamese', given: ['Minh Anh', 'Quoc Bao', 'Thi Hoa', 'Duc Khanh', 'Thuy Linh', 'Hoang Nam', 'Mai Phuong', 'Thanh Tuan'], family: ['Nguyen', 'Tran', 'Le', 'Pham', 'Hoang', 'Vu', 'Dang', 'Bui'], familyFirst: true },
  Philippines: { code: 'PH', target: 280, city: 'Manila', timezone: 'Asia/Manila', language: 'Filipino', given: ['Jose', 'Maria', 'Carlo', 'Angela', 'Miguel', 'Kristine', 'Paolo', 'Bianca'], family: ['Reyes', 'Cruz', 'Bautista', 'Garcia', 'Mendoza', 'Torres', 'Ramos', 'Aquino'] },
  Japan: { code: 'JP', target: 400, city: 'Tokyo', timezone: 'Asia/Tokyo', language: 'Japanese', given: ['Haruto', 'Yui', 'Ren', 'Aoi', 'Sota', 'Hina', 'Takumi', 'Mei'], family: ['Sato', 'Suzuki', 'Takahashi', 'Tanaka', 'Watanabe', 'Ito', 'Yamamoto', 'Nakamura'], familyFirst: true },
  China: { code: 'CN', target: 400, city: 'Shanghai', timezone: 'Asia/Shanghai', language: 'Mandarin', given: ['Wei', 'Fang', 'Ming', 'Jing', 'Lei', 'Yan', 'Hao', 'Lin'], family: ['Wang', 'Li', 'Zhang', 'Liu', 'Chen', 'Yang', 'Zhao', 'Huang'], familyFirst: true },
  'Hong Kong': { code: 'HK', target: 150, city: 'Hong Kong', timezone: 'Asia/Hong_Kong', language: 'Cantonese', given: ['Ka Yan', 'Chun Kit', 'Hoi Lam', 'Pak Hei', 'Wing Sze', 'Chi Ho', 'Tsz Ching', 'Siu Man'], family: ['Chan', 'Wong', 'Cheung', 'Leung', 'Lee', 'Ho', 'Lau', 'Ng'], familyFirst: true },
  Taiwan: { code: 'TW', target: 100, city: 'Taipei', timezone: 'Asia/Taipei', language: 'Mandarin', given: ['Yu Ting', 'Chih Wei', 'Yi Hsuan', 'Chia Hao', 'Pei Shan', 'Po Han', 'Hsin Yi', 'Wei Chen'], family: ['Chen', 'Lin', 'Huang', 'Chang', 'Lee', 'Wang', 'Wu', 'Liu'], familyFirst: true },
  Korea: { code: 'KR', target: 100, city: 'Seoul', timezone: 'Asia/Seoul', language: 'Korean', given: ['Min-jun', 'Seo-yeon', 'Ji-ho', 'Ha-eun', 'Do-yun', 'Ji-woo', 'Hyun-woo', 'Su-bin'], family: ['Kim', 'Lee', 'Park', 'Choi', 'Jung', 'Kang', 'Cho', 'Yoon'], familyFirst: true },
};

/** Names are fictional combinations; no real directory or identifying information is used. */
function fictionalName(m: Market, index: number) {
  const given = m.given[index % m.given.length] ?? '';
  const family = m.family[Math.floor(index / m.given.length) % m.family.length] ?? '';
  return m.familyFirst ? `${family} ${given}` : `${given} ${family}`;
}

let cached: { source: Practitioner[]; generated: Practitioner[] } | undefined;

export function generateApWorkforce(source: readonly Practitioner[] = practitioners): Practitioner[] {
  const existing = source.filter(p => !hasRetiredReference(p) && (AP_WORKFORCE_COUNTRIES as readonly string[]).includes(p.country));
  const generated: Practitioner[] = [];
  // No new AI & Data records: preserve the entire established practice, not just its SG subset.
  const subs = subOfferings.filter(s => s.capability !== 'AI & Data'&&s.id!=='sub-hc-owt');
  for (const country of AP_WORKFORCE_COUNTRIES) {
    const m = markets[country];
    const count = Math.max(0, m.target - existing.filter(p => p.country === country).length);
    for (let i = 0; i < count; i++) {
      const id = `P-AP-${m.code}-${String(i + 1).padStart(4, '0')}`;
      const h = workforceHash(id);
      const sub = country==='Singapore'&&i<60?subOfferings.find(s=>s.id==='sub-hc-owt'):subs[i % subs.length];
      const grade = GRADES[h % GRADES.length];
      const industry = INDUSTRIES[h % INDUSTRIES.length];
      const skillSet = SKILL_SETS[h % SKILL_SETS.length];
      const product = PRODUCTS[h % PRODUCTS.length];
      const offering = workforceOfferings.find(o => o.id === sub?.offeringId);
      const portfolio = offeringPortfolios.find(o => o.id === offering?.offeringPortfolioId);
      const fte = CONTRACTED_FTES[h % 10 < 7 ? 0 : 1 + h % 3];
      if (!sub || !grade || !industry || !skillSet || !product || !offering || !portfolio || fte === undefined) throw new Error('Incomplete AP generator catalogue');
      const input: PractitionerInput = {
        id, name: fictionalName(m, i), country, grade, capability: sub.capability, industry,
        location: i % 4 === 0 ? 'Client site' : 'Singapore', skillSet, product,
        skills: [...sub.skills], clearance: 'None', onLeave: [], noticePeriod: false,
        careerCoach: `Coach ${m.code}-${i % 8 + 1}`, practiceManager: `${country} Offering Lead`, resourceManager: '',
        travelPreference: 'Open to travel', workPreference: 'Hybrid', industryPreference: industry,
        businessUnit: portfolio.name, portfolio: portfolio.name, offering: offering.name,
        subOfferingId: sub.id, certs: [], languageSkills: [...new Set(['English', m.language])], pod: null,
        // Keep legacy capacity distinct until a later scheduling step opts into the full-firm pool.
        baseFTE: fte === 0.4 ? 1 : fte, contractedFte: fte,
        performanceRating: 'Meets', homeCountry: country, city: m.city, timezone: m.timezone, willingToTravel: true,
      };
      if(sub.id==='sub-hc-owt'){input.grade=i%2===0?'Senior Consultant':'Manager';input.levelBand=input.grade;input.status='active';input.startDate='2020-01-01';if(i%3===0)input.skills.push('M&A');}
      generated.push(enrichPractitioner(input));
    }
  }
  return [...existing, ...generated];
}

/** Full AP data API for subsequent screens; existing selectors keep using their story roster. */
export function getApWorkforce(): Practitioner[] {
  if(getActiveRegion()==='SEA')return getSeaData().practitioners;
  const source = practitioners.filter(p => !hasRetiredReference(p) && (AP_WORKFORCE_COUNTRIES as readonly string[]).includes(p.country));
  if (!cached || cached.source.length !== source.length || cached.source.some((p, i) => p !== source[i])) {
    const full = generateApWorkforce(source);
    cached = { source, generated: full.slice(source.length) };
  }
  return [...source, ...cached.generated];
}

/** Future workforce calculations should use contractedFte, including 0.4 arrangements. */
export function contractedCapacity(p: Practitioner): number { return p.contractedFte; }

/** Safe projection for consumers that do not have permission to see notice-period data. */
export function maskWorkforceRestrictedFields(p: Practitioner, canSeeNoticePeriod: boolean) {
  const { leavingDate, noticePeriod, ...publicFields } = p;
  return { ...publicFields, noticePeriod: canSeeNoticePeriod ? noticePeriod : null, leavingDate: canSeeNoticePeriod ? leavingDate ?? null : null };
}