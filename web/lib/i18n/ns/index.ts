import type { Tree } from '../tree'
import ui from './ui'
import client from './client'
import req from './req'
import errors from './errors'
import pulizie from './pulizie'
import artigiani from './artigiani'
import babysitting from './babysitting'
import driver from './driver'
import provider from './provider'
import kyc from './kyc'

/** Namespace in formato compatto, registrati qui. */
export const NAMESPACES: Record<string, Tree> = {
  ui,
  client,
  req,
  errors,
  pulizie,
  artigiani,
  babysitting,
  driver,
  provider,
  kyc,
}
