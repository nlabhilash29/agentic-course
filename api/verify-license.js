// Vercel serverless function: verifies a Gumroad license key against both
// product permalinks (Quiz Only + Full Course) and tells the client which
// tier, if any, it belongs to. Keeps the Gumroad product IDs server-side
// so nothing meaningful is exposed to the browser.
//
// Required environment variables (set these in the Vercel project settings):
//   GUMROAD_PRODUCT_ID_QUIZ  - the "Quiz Only" product's permalink or product_id
//   GUMROAD_PRODUCT_ID_FULL  - the "Full Course" product's permalink or product_id

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ valid: false, message: 'Method not allowed' });
    return;
  }

  const { license_key } = req.body || {};
  if (!license_key || typeof license_key !== 'string') {
    res.status(400).json({ valid: false, message: 'Missing license key.' });
    return;
  }

  const quizProductId = process.env.GUMROAD_PRODUCT_ID_QUIZ;
  const fullProductId = process.env.GUMROAD_PRODUCT_ID_FULL;

  if (!quizProductId || !fullProductId) {
    res.status(500).json({
      valid: false,
      message: 'Server is not configured yet (missing Gumroad product IDs).'
    });
    return;
  }

  async function checkProduct(productId) {
    try {
      const resp = await fetch('https://api.gumroad.com/v2/licenses/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          product_id: productId,
          license_key: license_key,
          increment_uses_count: 'false'
        })
      });
      const data = await resp.json();
      return !!data.success;
    } catch (e) {
      return false;
    }
  }

  // Check the higher tier first so a key valid for both (shouldn't normally
  // happen, since they're different products) resolves to the better one.
  const isFull = await checkProduct(fullProductId);
  if (isFull) {
    res.status(200).json({ valid: true, tier: 'full' });
    return;
  }

  const isQuiz = await checkProduct(quizProductId);
  if (isQuiz) {
    res.status(200).json({ valid: true, tier: 'quiz' });
    return;
  }

  res.status(200).json({
    valid: false,
    message: 'That license key did not verify against either product. Double-check it and try again.'
  });
}
