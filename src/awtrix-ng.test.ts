import assert from 'node:assert/strict';

import { describe, it } from 'mocha';
import proxyquire from 'proxyquire';

import type * as AwtrixNgModule from './awtrix-ng';
import { AppType as AppTypeCustom } from './lib/app-type/user/custom';
import { AppType as AppTypeHistory } from './lib/app-type/user/history';

// adapter-core looks for js-controller when it is loaded - the tests do not need it
const { AwtrixNg: AwtrixNgClass } = proxyquire<typeof AwtrixNgModule>('./awtrix-ng', {
    '@iobroker/adapter-core': { Adapter: class {}, '@noCallThru': true },
});

/** An app of the given class with only a name, as createAppObjects would have created it */
function existingApp(appClass: typeof AppTypeCustom.Custom | typeof AppTypeHistory.History, name: string): object {
    return Object.assign(Object.create(appClass.prototype), { name });
}

/** The adapter without its constructor (no connection to js-controller), with `apps` and a log which records warnings */
function createAdapter(apps: object[]): { adapter: AwtrixNgModule.AwtrixNg; warnings: string[] } {
    const warnings: string[] = [];
    const adapter: AwtrixNgModule.AwtrixNg = Object.assign(Object.create(AwtrixNgClass.prototype), {
        apps,
        log: { warn: (text: string): number => warnings.push(text) },
    });
    return { adapter, warnings };
}

describe('keepOrAddUserApp (#35)', () => {
    it('creates an app which does not exist yet', () => {
        const { adapter, warnings } = createAdapter([]);
        assert.equal(adapter['keepOrAddUserApp']('a', AppTypeCustom.Custom, 'custom', new Set(), []), true);
        assert.deepEqual(warnings, []);
    });

    it('keeps the app of a previous run (resync) without warning', () => {
        const { adapter, warnings } = createAdapter([existingApp(AppTypeCustom.Custom, 'a')]);
        assert.equal(adapter['keepOrAddUserApp']('a', AppTypeCustom.Custom, 'custom', new Set(), []), false);
        assert.deepEqual(warnings, []);
    });

    it('still warns when a name is configured twice, also after a resync', () => {
        const { adapter, warnings } = createAdapter([existingApp(AppTypeCustom.Custom, 'a')]);
        const configuredNames = new Set<string>();
        adapter['keepOrAddUserApp']('a', AppTypeCustom.Custom, 'custom', configuredNames, []);
        assert.equal(adapter['keepOrAddUserApp']('a', AppTypeHistory.History, 'history', configuredNames, []), false);
        assert.deepEqual(warnings, ['App with name a already exists. Skipping history app!']);
    });

    it('warns when the name of an app of another type exists', () => {
        const { adapter, warnings } = createAdapter([existingApp(AppTypeCustom.Custom, 'a')]);
        assert.equal(adapter['keepOrAddUserApp']('a', AppTypeHistory.History, 'history', new Set(), []), false);
        assert.deepEqual(warnings, ['App with name a already exists. Skipping history app!']);
    });

    it('warns after a resync when the device reports a script app with the name meanwhile, the app is kept', () => {
        const { adapter, warnings } = createAdapter([existingApp(AppTypeCustom.Custom, 'a')]);
        assert.equal(adapter['keepOrAddUserApp']('a', AppTypeCustom.Custom, 'custom', new Set(), ['a']), false);
        assert.deepEqual(warnings, [
            'App with name a is also an app of the device (builtin or script). Keeping the custom app of this instance!',
        ]);
    });
});

/** An app of a previous run of createAppObjects, with the methods createAppObjects calls on it */
function resyncedApp(appClass: typeof AppTypeCustom.Custom | typeof AppTypeHistory.History, name: string): object {
    return Object.assign(Object.create(appClass.prototype), {
        getName: (): string => name,
        getNameClean: (): string => name,
        getDescription: (): string => 'test',
        getIconForObjectTree: (): undefined => undefined,
        createObjects: async (): Promise<void> => {},
        init: async (): Promise<void> => {},
        refresh: async (): Promise<void> => {},
    });
}

/** The adapter after a first run of createAppObjects: the device reports `deviceApps`, the configuration has `config` */
function createResyncAdapter(
    apps: object[],
    deviceApps: { name: string; origin: string }[],
    config: { customApps: { name: string }[]; historyApps: { name: string }[]; expertApps: { name: string }[] },
): { adapter: AwtrixNgModule.AwtrixNg; warnings: string[] } {
    const { adapter, warnings } = createAdapter(apps);
    Object.assign(adapter, {
        config,
        apiConnected: true,
        apiClient: { apps: { list: (): Promise<object[]> => Promise.resolve(deviceApps) } },
        appOrderLock: Promise.resolve(),
        getChannelsOfAsync: (): Promise<object[]> => Promise.resolve([]),
        extendObject: async (): Promise<void> => {},
        delObjectAsync: async (): Promise<void> => {},
        normalizeAppOrder: async (): Promise<void> => {},
        sendAppOrder: async (): Promise<void> => {},
    });
    Object.assign(adapter.log, { debug: (): void => {} });
    return { adapter, warnings };
}

describe('createAppObjects at a resync (#35)', () => {
    it('keeps the apps of the previous run without warning', async () => {
        const apps = [resyncedApp(AppTypeCustom.Custom, 'a'), resyncedApp(AppTypeHistory.History, 'h')];
        const { adapter, warnings } = createResyncAdapter(apps, [], {
            customApps: [{ name: 'a' }],
            historyApps: [{ name: 'h' }],
            expertApps: [],
        });
        assert.equal(await adapter['createAppObjects'](), 2);
        assert.equal(adapter['apps'].length, 2);
        assert.deepEqual(warnings, []);
    });

    it('warns about a name used twice, also by a custom and a history app', async () => {
        const { adapter, warnings } = createResyncAdapter([resyncedApp(AppTypeCustom.Custom, 'a')], [], {
            customApps: [{ name: 'a' }, { name: 'a' }],
            historyApps: [{ name: 'a' }],
            expertApps: [],
        });
        await adapter['createAppObjects']();
        assert.equal(adapter['apps'].length, 1);
        assert.deepEqual(warnings, [
            'App with name a already exists. Skipping custom app!',
            'App with name a already exists. Skipping history app!',
        ]);
    });

    it('warns about a script app of the device with the name of a custom app and keeps the custom app', async () => {
        const custom = resyncedApp(AppTypeCustom.Custom, 'a');
        const { adapter, warnings } = createResyncAdapter([custom], [{ name: 'a', origin: 'script' }], {
            customApps: [{ name: 'a' }],
            historyApps: [],
            expertApps: [],
        });
        await adapter['createAppObjects']();
        assert.deepEqual(adapter['apps'], [custom]);
        assert.deepEqual(warnings, [
            'App with name a is also an app of the device (builtin or script). Keeping the custom app of this instance!',
        ]);
    });
});
