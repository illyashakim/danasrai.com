import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CAPACITY_FACTS,
  DEVELOPMENT_PHASES,
  FLOOR_BREAKDOWN,
  FOUNDATION_MILESTONES,
  INSTITUTION,
  LAND_FACTS,
  PROJECT_CONSULTANTS,
} from '../src/data/campaign.ts';

const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const MY_MOBILE_RE = /(?:\+?6?01\d)[-\s]?\d{3,4}[-\s]?\d{4}/;

describe('verified SRAI facts data model', () => {
  it('exposes verified institutional registration, vision, mission, and dual addresses', () => {
    assert.equal(INSTITUTION.jheaikReg, '04/2017');
    assert.equal(INSTITUTION.jheaikApprovalDate, '15 Februari 2017');
    assert.match(INSTITUTION.address, /No\. 131-132, Jalan Putra 8/);
    assert.match(INSTITUTION.siteAddress, /PT 5370/);
    assert.equal(INSTITUTION.vision, 'Pendidikan Holistik, Insan Rabbani, Negara Rahmah');
    assert.ok(INSTITUTION.mission.includes('generasi bertaqwa'));
  });

  it('matches official land title HSM 16643 / PT 5370 and SPA figures', () => {
    assert.equal(LAND_FACTS.titleNo, 'H.S.(M) 16643');
    assert.equal(LAND_FACTS.areaAcres, '3.818 ekar');
    assert.equal(LAND_FACTS.purchasePriceRm, 1662845.59);
    assert.equal(LAND_FACTS.totalAcquisitionRm, 1828154.52);
    assert.equal(LAND_FACTS.settledDateLabel, '18 Mac 2021');
  });

  it('defines 18 classrooms (0 + 2 + 8 + 8) for 720 students across 4 floors in Phase 1', () => {
    assert.equal(CAPACITY_FACTS.targetStudents, 720);
    assert.equal(CAPACITY_FACTS.targetClasses, 18);
    assert.equal(CAPACITY_FACTS.targetTeachers, 45);
    assert.equal(FLOOR_BREAKDOWN.length, 4);
    const totalClasses = FLOOR_BREAKDOWN.reduce((sum, f) => sum + f.classCount, 0);
    assert.equal(totalClasses, 18);
    assert.equal(DEVELOPMENT_PHASES.length, 2);
  });

  it('lists all 7 appointed project leadership & consultant roles without exposing personal emails or mobile numbers', () => {
    assert.equal(PROJECT_CONSULTANTS.length, 7);
    const proBonoFirms = PROJECT_CONSULTANTS.filter((c) => c.proBono).map((c) => c.firmName);
    assert.deepEqual(proBonoFirms, ['Perunding HB', 'Jurukur Hikmah']);
    const serialized = JSON.stringify(PROJECT_CONSULTANTS);
    assert.equal(MY_MOBILE_RE.test('019-474 4220'), true, 'Guard regex must detect space-grouped Malaysian mobiles');
    assert.equal(/@/.test(serialized), false, 'Must not expose consultant personal emails');
    assert.equal(MY_MOBILE_RE.test(serialized), false, 'Must not expose consultant personal mobile numbers');
    assert.equal(FOUNDATION_MILESTONES.length, 5);
  });
});

describe('built HTML fact alignment on /', () => {
  it('renders verified dual addresses, JSON-LD streetAddress, capacity (720 murid / 18 bilik darjah), and UPSRI on homepage', () => {
    const home = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
    assert.equal(home.includes('No. 131-132, Jalan Putra 8'), true, 'Expected No. 131-132 address on /');
    assert.equal(home.includes('No. 132, Jalan Putra 8'), false, 'Legacy No. 132 address must not remain in JSON-LD or HTML');
    assert.equal(home.includes('PT 5370'), true, 'Expected permanent site lot PT 5370 on /');
    assert.equal(home.includes('3.818 ekar'), true, 'Expected 3.818 ekar land area on /');
    assert.equal(home.includes('720 murid'), true, 'Expected 720 murid target capacity on /');
    assert.equal(home.includes('18 bilik darjah'), true, 'Expected 18 bilik darjah on /');
    assert.equal(home.includes('UPSRI'), true, 'Expected UPSRI exam achievement on /');
  });
});

describe('built HTML fact alignment on /projek', () => {
  it('renders Vision/Mission, HSM 16643 / PT 5370 land ownership, Phase 1 vs Phase 2 specs, 4-floor breakdown, 7 consultants, and dual maps without PII leakage', () => {
    const projek = fs.readFileSync(path.join(distDir, 'projek', 'index.html'), 'utf8');

    // Vision, registration date & academic achievement
    assert.equal(projek.includes('Pendidikan Holistik, Insan Rabbani, Negara Rahmah'), true);
    assert.equal(projek.includes('15 Februari 2017'), true);
    assert.equal(projek.includes('98% lulus'), true);
    assert.equal(projek.includes('UPSRI'), true);

    // Verified freehold land ownership (settled March 2021) + total acquisition cost
    assert.equal(projek.includes('H.S.(M) 16643'), true);
    assert.equal(projek.includes('PT 5370'), true);
    assert.equal(projek.includes('3.818 ekar'), true);
    assert.equal(projek.includes('1.545 hektar'), true);
    assert.equal(projek.includes('Pegangan Bebas'), true);
    assert.equal(projek.includes('18 Mac 2021'), true);
    assert.equal(projek.includes('RM1,828,154.52'), true, 'Expected total acquisition cost RM1,828,154.52 on /projek');

    // Phase 1 vs Phase 2 areas & capacity
    assert.equal(projek.includes('5,213.50 m²'), true);
    assert.equal(projek.includes('18 bilik darjah'), true);
    assert.equal(projek.includes('720 murid'), true);
    assert.equal(projek.includes('45 guru'), true);
    assert.equal(projek.includes('614.50 m²'), true);
    assert.equal(projek.includes('479.50 m²'), true);
    assert.equal(projek.includes('657.20 m²'), true);

    // All 7 appointed project leadership & consultant roles + Pro-Bono badges
    for (const name of [
      'Ir. Jamaludin bin Abdullah',
      'Azimin Architect',
      'Perunding HB',
      'RHA Consulting Engineers Sdn. Bhd.',
      'JAA Planning Consult',
      'NSA Cost Sdn. Bhd.',
      'Jurukur Hikmah',
      'Pro-Bono',
    ]) {
      assert.equal(projek.includes(name), true, `Expected /projek to include ${name}`);
    }

    // Dual Google Maps links (permanent site + current rented premises; HTML attributes encode & as &amp;)
    const encodedSiteMap = INSTITUTION.siteMapsUrl.replaceAll('&', '&amp;');
    const encodedPremisesMap = INSTITUTION.mapsUrl.replaceAll('&', '&amp;');
    assert.equal(projek.includes(encodedSiteMap), true, 'Expected permanent site Google Maps link');
    assert.equal(projek.includes(encodedPremisesMap), true, 'Expected current premises Google Maps link');

    // Privacy check: slice the rendered consultants governance section and ensure zero email or mobile PII
    const tableStart = projek.indexOf('id="consultants-table-heading"');
    const tableEnd = projek.indexOf('</table>', tableStart);
    assert.ok(tableStart !== -1 && tableEnd !== -1, 'Expected consultants table section in /projek');
    const consultantsSection = projek.slice(tableStart, tableEnd);
    assert.equal(/@/.test(consultantsSection), false, 'Consultants table HTML must not contain email addresses');
    assert.equal(MY_MOBILE_RE.test(consultantsSection), false, 'Consultants table HTML must not contain mobile numbers');
  });
});


