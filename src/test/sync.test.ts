import { describe, expect, it } from 'vitest'
import { chooseNewer, forUpload } from '../lib/cloud/sync'
import { emptyData } from '../lib/store'

const at = (iso: string, name = '') => ({ ...emptyData(), updatedAt: iso, profile: { ...emptyData().profile, name } })

describe('cloud sync', () => {
  it('never uploads the person’s own API key', () => {
    const d = emptyData()
    d.settings.ownApiKey = 'sk-ant-secret'
    expect(forUpload(d).settings.ownApiKey).toBe('')
    expect(d.settings.ownApiKey).toBe('sk-ant-secret') // the phone's copy is untouched
  })

  it('uses the account copy on a new phone', () => {
    const remote = at('2026-12-19T10:00:00Z', 'Sam')
    expect(chooseNewer(null, remote)).toEqual({ data: remote, from: 'remote' })
  })

  it('keeps the phone copy when there is nothing in the account yet', () => {
    const local = at('2026-12-19T10:00:00Z')
    expect(chooseNewer(local, null).from).toBe('local')
    expect(chooseNewer(null, null).from).toBe('none')
  })

  it('newest change wins, and a downloaded copy keeps this phone’s API key', () => {
    const local = at('2026-12-19T09:00:00Z', 'old')
    local.settings.ownApiKey = 'sk-ant-mine'
    const remote = at('2026-12-19T10:00:00Z', 'new')
    const r = chooseNewer(local, remote)
    expect(r.from).toBe('remote')
    expect(r.data?.profile.name).toBe('new')
    expect(r.data?.settings.ownApiKey).toBe('sk-ant-mine')
    expect(chooseNewer(remote, local).from).toBe('local')
  })
})
