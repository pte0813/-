const A = require('./_auth');
module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ locked: A.locked(), authed: A.check(req), ai: !!process.env.ANTHROPIC_API_KEY });
};
