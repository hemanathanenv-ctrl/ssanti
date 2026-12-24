function notFound(req, res) { res.status(404).json({ error: 'Route not found' }); }
function errorHandler(err, req, res, next) { console.error(err.stack || err); res.status(err.status || 500).json({ error: err.status ? err.message : 'An internal server error occurred' }); }
module.exports = { notFound, errorHandler };
