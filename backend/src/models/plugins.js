/** Shapes API output: `_id` becomes `id` (what the frontend types expect) and `__v` is hidden. */
export function applyJsonTransform(schema) {
  schema.set('toJSON', {
    versionKey: false,
    transform(_doc, ret) {
      if (ret._id !== undefined) {
        ret.id = String(ret._id)
        delete ret._id
      }
      return ret
    },
  })
}
