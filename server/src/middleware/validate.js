/**
 * Parses the given parts of the request and puts the clean result on req.valid.
 * Handlers read only req.valid, so unknown fields and query operators such as
 * { "$ne": null } never reach MongoDB.
 */
export const validate = (schemas) => (req, _res, next) => {
  req.valid = { ...req.valid };
  for (const [part, schema] of Object.entries(schemas)) {
    req.valid[part] = schema.parse(req[part]);
  }
  next();
};
