const fs = require('node:fs');
const { TextDecoder } = require('node:util');
const { SaxesParser } = require('saxes');

const MAX_BYTES = 4 * 1024 * 1024;
const MAX_DEPTH = 64;
const MAX_ELEMENTS = 100000;

exports.get = (filename) => {
    const fd = fs.openSync(filename, fs.constants.O_RDONLY | (fs.constants.O_NONBLOCK || 0));
    let input;
    try {
        if (!fs.fstatSync(fd).isFile()) throw new Error('XML input must be a regular file');
        const buffer = Buffer.alloc(MAX_BYTES + 1);
        let length = 0;
        let count;
        while (length < buffer.length && (count = fs.readSync(fd, buffer, length, buffer.length - length, null)) > 0) {
            length += count;
        }
        if (length > MAX_BYTES) throw new Error('XML input exceeds size limit');
        input = new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, length));
    } finally {
        fs.closeSync(fd);
    }

    const parser = new SaxesParser();
    const stack = [];
    let root;
    let elements = 0;
    parser.on('doctype', () => { throw new Error('XML DTD is not allowed'); });
    parser.on('xmldecl', declaration => {
        if (declaration.encoding && !/^utf-8$/i.test(declaration.encoding)) {
            throw new Error('XML encoding must be UTF-8');
        }
    });
    parser.on('opentag', tag => {
        if (++elements > MAX_ELEMENTS) throw new Error('XML element limit exceeded');
        if (stack.length >= MAX_DEPTH) throw new Error('XML depth limit exceeded');
        const node = { name: tag.name, attrib: tag.attributes };
        if (stack.length) {
            const parent = stack[stack.length - 1];
            (parent.childs ||= []).push(node);
        } else {
            root = node;
        }
        stack.push(node);
    });
    parser.on('text', text => {
        if (stack.length && text) (stack[stack.length - 1].childs ||= []).push({});
    });
    parser.on('closetag', () => { stack.pop(); });
    parser.write(input).close();
    return root.childs || [];
};
