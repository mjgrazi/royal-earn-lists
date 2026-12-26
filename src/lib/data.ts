import { decodeOffers, type Manifest, type Offer, type Status } from './offers'

const DATA_URL = `${import.meta.env.BASE_URL}data`
const loadedLists = new Map<string, Promise<Offer[]>>()

async function fetchJson<T>(path: string, cache: RequestCache = 'default'): Promise<T> {
  const response = await fetch(`${DATA_URL}/${path}`, { cache })
  if (!response.ok) throw new Error(`${path} returned ${response.status}`)
  return response.json()
}

export const fetchManifest = () => fetchJson<Manifest>('manifest.json', 'no-cache')
export const fetchStatus = () => fetchJson<Status>('status.json', 'no-cache').catch(() => null)

/** Load a list once per data version, allowing a retry after a failure. */
export function fetchOffers(id: string, version: string): Promise<Offer[]> {
  const path = `${id}.json?v=${encodeURIComponent(version)}`
  let offers = loadedLists.get(path)
  if (!offers) {
    offers = fetchJson<Parameters<typeof decodeOffers>[0]>(path).then(decodeOffers)
    loadedLists.set(path, offers)
    offers.catch(() => loadedLists.delete(path))
  }
  return offers
}
