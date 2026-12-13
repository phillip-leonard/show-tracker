const { withAppCheck } = require('./lib/appCheck');
const { withCors } = require('./lib/cors');
const { withProxyLimit } = require('./lib/proxyLimit');
const https = require('https');
const { setlistfmKey, missingSetlistfmKey } = require('./lib/setlistfmKey');
const { USER_AGENT } = require('./lib/userAgent');

exports.handler = async function(event, context) {
  const missingKey = missingSetlistfmKey();
  if (missingKey) return missingKey;

  // Only allow GET requests
  if (event.httpMethod !== 'GET') {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: 'Method not allowed' })
    };
  }

  const { artistName } = event.queryStringParameters || {};

  if (!artistName) {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: 'Artist name is required' })
    };
  }

  const params = new URLSearchParams({
    artistName,
    sort: 'relevance'
  });

  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'api.setlist.fm',
      path: `/rest/1.0/search/artists?${params.toString()}`,
      method: 'GET',
      headers: {
        'x-api-key': setlistfmKey(),
        'Accept': 'application/json',
        'User-Agent': USER_AGENT
      }
    };

    const req = https.request(options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          const parsedData = JSON.parse(data);
          resolve({
            statusCode: res.statusCode,
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(parsedData)
          });
        } catch (error) {
          resolve({
            statusCode: res.statusCode || 500,
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ error: 'Failed to parse response', details: error.message, raw: data })
          });
        }
      });
    });

    req.on('error', (error) => {
      resolve({
        statusCode: 500,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ error: 'Request failed', details: error.message })
      });
    });

    req.end();
  });
};

// CORS allowlist on every response (lib/cors.js) — no more `*` (5.59.6).
// Per-IP daily limit on the shared setlists quota (lib/proxyLimit.js, 5.59.8).
module.exports.handler = withCors(withAppCheck('search-artists', withProxyLimit('setlists', module.exports.handler)));
