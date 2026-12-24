/** Runs a page query and its count together and returns one consistent shape for every list. */
export async function paginate(model, filter, { page, limit, sort, populate = [] }) {
  const [items, total] = await Promise.all([
    model.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).populate(populate),
    model.countDocuments(filter),
  ]);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / limit)) };
}
