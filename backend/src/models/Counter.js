import mongoose from 'mongoose'

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, required: true, default: 0 },
})

export const Counter = mongoose.model('Counter', counterSchema)

/**
 * Atomically increments and returns a named counter. Used for human-friendly
 * references such as NS-GRV-1042 so two requests can never receive the same one.
 */
export async function nextSequence(name) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const doc = await Counter.findOneAndUpdate(
        { _id: name },
        { $inc: { seq: 1 } },
        { new: true, upsert: true },
      )
      return doc.seq
    } catch (error) {
      // Two first-ever requests can race on the upsert; the loser simply retries.
      if (error?.code !== 11000 || attempt === 2) throw error
    }
  }
  throw new Error('Could not allocate a reference number.')
}
