import { resolveLink } from './links';

const route = (path: string) => ({ kind: 'route', path });

describe('resolveLink', () => {
  it('opens the web panel’s Home as Home', () => {
    expect(resolveLink('https://embarko.ai/app')).toEqual(route('/'));
    expect(resolveLink('https://embarko.ai/app/')).toEqual(route('/'));
  });

  it('opens an app, by either web address for it', () => {
    expect(resolveLink('https://embarko.ai/app/projects/p_123')).toEqual(route('/project/p_123'));
    expect(resolveLink('https://embarko.ai/app/projects/p_123/deployments')).toEqual(
      route('/project/p_123'),
    );
    expect(resolveLink('https://embarko.ai/app?open=p_123')).toEqual(route('/project/p_123'));
  });

  it('opens Members from /app/people and /app/members', () => {
    expect(resolveLink('https://embarko.ai/app/people')).toEqual(route('/members'));
    expect(resolveLink('https://www.embarko.ai/app/members')).toEqual(route('/members'));
  });

  it('opens Capabilities and Settings', () => {
    expect(resolveLink('https://embarko.ai/app/capabilities')).toEqual(route('/capabilities'));
    expect(resolveLink('/app/settings')).toEqual(route('/settings'));
  });

  it('opens Embarko keys from either address the web uses', () => {
    expect(resolveLink('https://embarko.ai/app/settings/developer')).toEqual(
      route('/settings/developer'),
    );
    expect(resolveLink('https://embarko.ai/app/tokens')).toEqual(route('/settings/developer'));
  });

  it('opens the read-only Billing screen', () => {
    expect(resolveLink('https://embarko.ai/app/billing')).toEqual(route('/billing'));
  });

  it('opens Connect your AI and Switch workspace', () => {
    expect(resolveLink('https://embarko.ai/app/connect')).toEqual(route('/connect'));
    expect(resolveLink('https://embarko.ai/app/switch-workspace')).toEqual(
      route('/workspace-menu'),
    );
  });

  it('sends a web address with no screen in the app to the browser', () => {
    expect(resolveLink('https://embarko.ai/app/something-new')).toEqual({
      kind: 'browser',
      url: 'https://embarko.ai/app/something-new',
    });
    expect(resolveLink('https://embarko.ai/join/abc?x=1')).toEqual({
      kind: 'browser',
      url: 'https://embarko.ai/join/abc?x=1',
    });
  });

  it('leaves the app’s own addresses alone', () => {
    expect(resolveLink('embarko://members')).toEqual(route('/members'));
    expect(resolveLink('embarko://project/p_1')).toEqual(route('/project/p_1'));
    expect(resolveLink('/project/p_1')).toEqual(route('/project/p_1'));
    expect(resolveLink('/')).toEqual(route('/'));
  });
});
