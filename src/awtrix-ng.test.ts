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

    it('warns after a resync when the device reports a script app with the name meanwhile', () => {
        const { adapter, warnings } = createAdapter([existingApp(AppTypeCustom.Custom, 'a')]);
        assert.equal(adapter['keepOrAddUserApp']('a', AppTypeCustom.Custom, 'custom', new Set(), ['a']), false);
        assert.deepEqual(warnings, ['App with name a already exists. Skipping custom app!']);
    });
});
