/**
 * Verified app links (deep-links AD-1, AD-2, AD-4): `/l/` on https for one host per build, from the
 * single source `config/appConfig.json`. Guards the native declarations against drifting from it.
 */
import appConfig from '../appConfig.json';
import { selectEnvironment } from '../environment';

const fs = jest.requireActual('fs') as { readFileSync(file: string, enc: 'utf8'): string };
const read = (rel: string): string => fs.readFileSync(rel, 'utf8');

describe('link hosts', () => {
  it('production and staging each have their own host', () => {
    expect(appConfig.linkHost).toBe('gameonsg.alsha.com.sg');
    expect(appConfig.environments.staging.linkHost).toBe('meetupstg.duckdns.org');
    expect(selectEnvironment('production').linkHost).toBe('gameonsg.alsha.com.sg');
    expect(selectEnvironment('staging').linkHost).toBe('meetupstg.duckdns.org');
  });
});

describe('Android', () => {
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  const gradle = read('android/app/build.gradle');

  it('declares one verified https link: the flavor host placeholder and path prefix /l/ only', () => {
    expect(manifest.match(/android:autoVerify="true"/g)).toHaveLength(1);
    expect(manifest.match(/android:pathPrefix=/g)).toHaveLength(1);
    expect(manifest).toContain(
      '<data android:scheme="https" android:host="${linkHost}" android:pathPrefix="/l/" />',
    );
    expect(manifest).toContain('android.intent.category.BROWSABLE');
  });

  it('adds no custom scheme and no host literal to the manifest', () => {
    expect(manifest.match(/android:scheme="([^"]+)"/g)).toEqual(['android:scheme="https"']);
    expect(manifest).not.toMatch(/android:host="(?!\$\{linkHost\})/);
  });

  it('feeds the placeholder per flavor from appConfig.json, not from a literal', () => {
    expect(gradle).toContain('manifestPlaceholders = [linkHost: appConfigJson.linkHost]');
    expect(gradle).toContain('manifestPlaceholders = [linkHost: stagingConfig.linkHost]');
    expect(gradle).not.toContain('duckdns.org"]');
  });
});

describe('iOS', () => {
  const entitlements = read('ios/MeetupMobile/MeetupMobile.entitlements');
  const pbx = read('ios/MeetupMobile.xcodeproj/project.pbxproj');

  it('Associated Domains reads the host from the build setting', () => {
    expect(entitlements).toContain('com.apple.developer.associated-domains');
    expect(entitlements.match(/applinks:/g)).toHaveLength(1);
    expect(entitlements).toContain('<string>applinks:$(APP_LINK_HOST)</string>');
  });

  it('production Debug and Release carry the production host; the staging script sets the staging host', () => {
    expect(pbx.split(`APP_LINK_HOST = ${appConfig.linkHost};`).length - 1).toBe(2);
    const script = read('scripts/ios-set-environment.rb');
    expect(script).toContain("staging['linkHost']");
    expect(script).toContain("build_settings['APP_LINK_HOST'] = link_host");
  });

  it('the scene delegate forwards universal links to React Native', () => {
    expect(read('ios/MeetupMobile/SceneDelegate.swift')).toContain('continue: userActivity');
  });
});

describe('production hosting (HOME-HOSTING HH-12, AD-8)', () => {
  const NEW_HOST = 'gameonsg.alsha.com.sg';
  const ios = appConfig.ios as { apiBaseUrl: string; avatarBucketBaseUrl: string };

  it('every production value is https on the new host, with no duckdns host left', () => {
    const production = [
      appConfig.privacyPolicyUrl,
      appConfig.termsOfUseUrl,
      ios.apiBaseUrl,
      ios.avatarBucketBaseUrl,
      `https://${appConfig.linkHost}`,
    ];
    for (const value of production) {
      expect(new URL(value).protocol).toBe('https:');
      expect(new URL(value).hostname).toBe(NEW_HOST);
    }
    expect(ios.avatarBucketBaseUrl).toBe(`https://${NEW_HOST}/media`);
    // Everything outside environments.staging.
    const { environments, ...productionOnly } = appConfig;
    expect(environments).toBeDefined();
    expect(JSON.stringify(productionOnly)).not.toContain('duckdns');
  });

  it('the Android code defaults equal the iOS .env values from appConfig', () => {
    const selected = selectEnvironment('production');
    expect(selected.apiBaseUrl).toBe(ios.apiBaseUrl);
    expect(selected.avatarBucketBaseUrl).toBe(ios.avatarBucketBaseUrl);
  });
});
