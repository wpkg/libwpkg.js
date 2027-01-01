const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const wpkg = require('..');
const xml = require('../src/Drivers/XML');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'libwpkg-test-'));
after(() => fs.rmSync(dir, { recursive: true, force: true }));
function fixture(data) {
    const name = path.join(dir, 'input.xml');
    fs.writeFileSync(name, data);
    return name;
}
function clear() {
    for (const type of ['hosts', 'profiles', 'packages']) wpkg[type].get().length = 0;
}

test('public exports and example files', () => {
    clear();
    for (const type of ['hosts', 'profiles', 'packages']) {
        assert.equal(wpkg[type].import(path.join(__dirname, `../extra/${type}.xml`)), wpkg[type]);
        assert.ok(wpkg[type].get().length > 0);
        assert.deepEqual(wpkg[type].get('missing'), []);
    }
    assert.equal(wpkg.hosts.get('host2').name, 'host2');
    assert.deepEqual(wpkg.hosts.get('host2').profiles, ['profile2', 'profile3', 'profile1']);
    assert.deepEqual(wpkg.profiles.get('profile3').depends, ['profile1']);
    assert.deepEqual(wpkg.profiles.get('profile3').packages, ['Firefox', 'Chromium', 'Opera']);
    const pkg = wpkg.packages.get('wpkg');
    assert.equal(pkg.name, 'Windows Packager sample 1');
    assert.equal(pkg.revision, '1');
    assert.equal(pkg.priority, '0');
    assert.equal(pkg.reboot, 'false');
    assert.equal(pkg.checks.length, 3);
    assert.equal(pkg.checks[0].type, 'registry');
    assert.equal(pkg.checks[0].condition, 'exists');
    assert.equal(pkg.checks[0].path, 'HKLM\\Software\\wpkg\\full\\key\\not\\part\\of\\it');
    assert.equal(pkg.commands.length, 5);
    assert.equal(pkg.commands[0].type, 'install');
    assert.equal(pkg.commands[0].include, 'test');
    assert.match(pkg.commands[0].cmd, /msiexec/);
    assert.equal(pkg.commands[0].exits[1].cmd, '3010');
    assert.equal(pkg.commands[0].exits[1].reboot, 'true');
    assert.equal(pkg.commands[3].include, 'remove');
});

test('get and set retain duplicates, missing and reference semantics', () => {
    clear();
    for (const [type, key] of [['hosts', 'name'], ['profiles', 'id'], ['packages', 'id']]) {
        const api = wpkg[type];
        const a = { [key]: 'same' }, b = { [key]: 'same' };
        api.set(a);
        assert.equal(api.get('same'), a);
        api.set(b);
        assert.deepEqual(api.get('same'), [a, b]);
        assert.equal(api.get(), api.get(null));
        assert.deepEqual(api.get('other'), []);
    }
});

test('imports append and parse helpers preserve legacy shapes', () => {
    clear();
    const file = fixture('<root><host name="x" profile-id="a"><profile profile-id="b"/></host></root>');
    wpkg.hosts.import(file).import(file);
    assert.equal(wpkg.hosts.get('x').length, 2);
    assert.deepEqual(wpkg.hosts.get('x')[0].profiles, ['b', 'a']);
    assert.ok(Array.isArray(wpkg.hosts.get('x')[0]));
    assert.deepEqual(wpkg.hosts.parseChilds([{}, {name:'profile', attrib:{'profile-id':'p'}}]), ['p']);
    assert.deepEqual(wpkg.profiles.parseItems('package', [{name:'package', attrib:{'package-id':'p'}}, {name:'other', attrib:{}}]), ['p']);
    const commands = wpkg.packages.parseCommands([{name:'other'}, {name:'commands', childs:[{}, {name:'command', attrib:{type:'install', cmd:'run', include:'x'}, childs:[{}, {name:'exit', attrib:{code:'0', reboot:'yes'}}]}]}]);
    assert.equal(commands.length, 1);
    assert.equal(commands[0].cmd, 'run');
    assert.equal(commands[0].exits[0].cmd, '0');
    assert.equal(commands[0].exits[0].reboot, 'yes');
});

test('strict XML rejects DTD, malformed XML, invalid UTF-8 and limits', () => {
    for (const input of [
        '<!DOCTYPE root [<!ENTITY x "boom">]><root>&x;</root>',
        '<!DOCTYPE root SYSTEM "file:///etc/passwd"><root/>',
        '<root>&unknown;</root>', '<root><x></root>', '',
        '<?xml version="1.0" encoding="ISO-8859-1"?><root/>',
        '<a>'.repeat(65) + '</a>'.repeat(65),
        '<root>' + '<x/>'.repeat(100000) + '</root>',
        ' '.repeat(4 * 1024 * 1024 + 1), Buffer.from([0xff])
    ]) assert.throws(() => xml.get(fixture(input)));
    assert.throws(() => xml.get(path.join(dir, 'missing')));
    assert.throws(() => xml.get(dir), /regular file/);
    assert.deepEqual(xml.get(fixture('<root/>')), []);
    assert.equal(xml.get(fixture('<root><x a="&amp;"/></root>'))[0].attrib.a, '&');
});

test('failed import does not modify existing records', () => {
    clear();
    for (const type of ['hosts', 'profiles', 'packages']) {
        wpkg[type].set({ id: 'existing' });
        assert.throws(() => wpkg[type].import(fixture('<root><broken></root>')));
        assert.equal(wpkg[type].get().length, 1);
    }
});

test('empty root and empty commands are accepted', () => {
    clear();
    for (const type of ['hosts', 'profiles', 'packages']) {
        wpkg[type].import(fixture('<root/>'));
        assert.deepEqual(wpkg[type].get(), []);
    }
    wpkg.packages.import(fixture('<root><package id="empty"><commands/></package></root>'));
    assert.deepEqual(wpkg.packages.get('empty').commands, []);
    assert.deepEqual(wpkg.packages.parseCommands([{name: 'commands'}]), []);
});

test('checks and exits retain their legacy array-backed shape', () => {
    clear();
    wpkg.packages.import(fixture('<root><package id="p"><check type="file" condition="exists" path="x"/><commands><command type="install" cmd="run"><exit code="1" reboot="true"/></command></commands></package></root>'));
    const pkg = wpkg.packages.get('p');
    assert.ok(Array.isArray(pkg.checks[0]));
    assert.equal(pkg.checks[0].type, 'file');
    assert.equal(pkg.checks[0].condition, 'exists');
    assert.equal(pkg.checks[0].path, 'x');
    assert.ok(Array.isArray(pkg.commands[0].exits[0]));
    assert.equal(pkg.commands[0].exits[0].cmd, '1');
    assert.equal(pkg.commands[0].exits[0].reboot, 'true');
});
