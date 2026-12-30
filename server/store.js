import mongoose from 'mongoose'

const Campaign = mongoose.model('Campaign', new mongoose.Schema(
  { _id: String, brief: Object, options: [Object], assets: [Object], launched: Object },
  { timestamps: true, minimize: false }
))
const Audit = mongoose.model('Audit', new mongoose.Schema(
  { user: String, action: String, campaign: String, time: Date }
))

export async function mongoStore(uri) {
  await mongoose.connect(uri)
  return {
    get: id => Campaign.findById(id).lean(),
    latest: () => Campaign.findOne().sort({ createdAt: -1 }).lean(),
    save: c => Campaign.updateOne({ _id: c._id }, c, { upsert: true }),
    log: entry => Audit.create(entry),
    audit: () => Audit.find().sort({ time: -1, _id: -1 }).limit(50).lean()
  }
}

export function memoryStore() {
  const campaigns = new Map()
  const entries = []
  return {
    get: async id => structuredClone(campaigns.get(id)),
    latest: async () => structuredClone([...campaigns.values()].at(-1)),
    save: async c => campaigns.set(c._id, structuredClone(c)),
    log: async entry => entries.unshift(entry),
    audit: async () => entries.slice(0, 50)
  }
}
