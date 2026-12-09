import { OverviewPagehelper } from '../e2e/ui/overview.po';

/**
 * PR demo (not part of the regular e2e suite): shows how the overview health
 * card reports OSDs as "up / total" and "in / total" ratios, and how the
 * numbers react when an OSD is marked out.
 *
 * Record with: skills/dashboard-pr/scripts/record-demo.sh
 *   --spec cypress/demo/overview-osd-status.demo.ts
 */
describe('Demo: overview OSD status', () => {
  const overview = new OverviewPagehelper();
  const osdId = 2;
  const pauseMs = Number(Cypress.env('DEMO_PAUSE') || 2500);
  const pause = () => cy.wait(pauseMs);
  const apiHeaders = { Accept: 'application/vnd.ceph.api.v1.0+json' };
  let token: string;

  const markOsd = (action: 'in' | 'out') =>
    cy.request({
      method: 'PUT',
      url: `api/osd/${osdId}/mark`,
      headers: { ...apiHeaders, Authorization: `Bearer ${token}` },
      body: { action }
    });

  // Assert the card against what the cluster reports right now.
  const expectCardMatchesCluster = () =>
    cy
      .request({
        url: 'api/health/snapshot',
        headers: { ...apiHeaders, Authorization: `Bearer ${token}` }
      })
      .then(({ body }) => {
        const { num_osds: total, up, in: osdIn } = body.osdmap;
        cy.get('[data-test-id="OSD-value"]').should('contain.text', `${up} / ${total} up`);
        cy.get('[data-test-id="OSD-state-value"]').should('contain.text', `${osdIn} / ${total} in`);
      });

  before(() => {
    cy.request({
      method: 'POST',
      url: 'api/auth',
      headers: apiHeaders,
      body: { username: Cypress.env('LOGIN_USER'), password: Cypress.env('LOGIN_PWD') }
    }).then((resp) => {
      token = resp.body.token;
    });
  });

  beforeEach(() => {
    cy.login();
  });

  after(() => {
    // Always leave the cluster as we found it.
    markOsd('in');
  });

  it('shows OSD up and in counts as ratios on the overview card', () => {
    markOsd('in');
    overview.navigateTo();
    overview.clickSystemsTab();
    pause();

    expectCardMatchesCluster();
    pause();

    // Mark an OSD out: the "in" ratio drops while the "up" ratio is unchanged.
    markOsd('out');
    cy.reload();
    overview.clickSystemsTab();
    pause();

    expectCardMatchesCluster();
    pause();

    // Bring it back in: the "in" ratio recovers.
    markOsd('in');
    cy.reload();
    overview.clickSystemsTab();
    expectCardMatchesCluster();
    pause();
  });
});
