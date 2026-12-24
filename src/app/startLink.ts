import { readStartLink } from '../domain/account'

/** Lido uma vez, ao abrir. O código do convite sai do endereço para não ficar no histórico nem em prints. */
export const startLink = readStartLink(window.location.hash)
if (startLink.invite !== null || startLink.expired) window.history.replaceState(null, '', window.location.pathname + window.location.search)
