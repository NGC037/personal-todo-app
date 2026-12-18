/**
 * Return API health status.
 */
function getHealth(req, res) {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
}

module.exports = { getHealth };
