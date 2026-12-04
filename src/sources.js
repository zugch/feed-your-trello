const axios = require('axios');
const fs = require('fs');
const path = require('path');

const DEFAULT_SOURCE = path.join('data', 'items.json');

// Liefert die Sourcen aus den Programmparametern, sonst die Standard-Source
function resolveSources(args) {
  const sources = args.map(arg => arg.trim()).filter(arg => arg !== '');
  return sources.length > 0 ? sources : [DEFAULT_SOURCE];
}

function parseHttpUrl(source) {
  try {
    const url = new URL(source);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

// Wandelt Ansichts-Links von GitHub und Gist in Links auf den Rohinhalt um
function toRawUrl(url) {
  if (url.hostname === 'github.com') {
    // /<owner>/<repo>/blob/<ref>/<pfad>
    const match = /^\/([^/]+)\/([^/]+)\/blob\/(.+)$/.exec(url.pathname);
    if (match) {
      return `https://raw.githubusercontent.com/${match[1]}/${match[2]}/${match[3]}`;
    }
  }

  if (url.hostname === 'gist.github.com') {
    // /<user>/<id>
    const match = /^\/([^/]+)\/([0-9a-f]+)\/?$/i.exec(url.pathname);
    if (match) {
      return `https://gist.githubusercontent.com/${match[1]}/${match[2]}/raw`;
    }
  }

  return url.toString();
}

async function readSource(source) {
  const url = parseHttpUrl(source);

  if (url) {
    const rawUrl = toRawUrl(url);
    const response = await axios.get(rawUrl, {
      responseType: 'text',
      transformResponse: data => data,
      timeout: 10000
    });
    return response.data;
  }

  return fs.promises.readFile(path.resolve(process.cwd(), source), 'utf8');
}

// Liest alle Sourcen und führt sie zu einem Array von Zeitspannen zusammen
async function loadSources(sources) {
  const results = await Promise.all(sources.map(async source => {
    let content;
    try {
      content = await readSource(source);
    } catch (error) {
      throw new Error(`Source "${source}" could not be read: ${error.message}`);
    }

    let timespans;
    try {
      timespans = JSON.parse(content);
    } catch (error) {
      throw new Error(`Source "${source}" is not valid JSON: ${error.message}`);
    }

    if (!Array.isArray(timespans)) {
      throw new Error(`Source "${source}" must contain a JSON array of timespans`);
    }

    console.log(`📂 Loaded ${timespans.length} timespan(s) from ${source}`);
    return timespans;
  }));

  return results.flat();
}

module.exports = { resolveSources, loadSources };
